create extension if not exists pgcrypto with schema extensions;

-- Owner PIN gate.
-- Supabase Auth + owner role identifies the owner. A separate server-verified
-- PIN creates a short-lived unlock session. The browser/app keeps the unlock
-- token only in memory; refresh/restart/customer-side return requires PIN again.
-- Owner RLS policies require both owner role and a valid unlock-token header.

create table if not exists public.owner_security (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  pin_set_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.owner_unlock_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_activity_at timestamptz not null default now(),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists owner_unlock_user_idx
  on public.owner_unlock_sessions(user_id, expires_at desc);

alter table public.owner_security enable row level security;
alter table public.owner_unlock_sessions enable row level security;
-- Intentionally no anon/authenticated policies: Edge Functions/service role only.

drop trigger if exists set_updated_at on public.owner_security;
create trigger set_updated_at
before update on public.owner_security
for each row execute function public.set_updated_at();

create or replace function public.owner_unlock_token_hash()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when coalesce(current_setting('request.headers', true)::jsonb ->> 'x-owner-unlock-token', '') = ''
      then null
    else encode(
      extensions.digest(current_setting('request.headers', true)::jsonb ->> 'x-owner-unlock-token', 'sha256'),
      'hex'
    )
  end;
$$;

create or replace function public.is_owner_unlocked()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_owner()
    and exists (
      select 1
      from public.owner_unlock_sessions s
      where s.user_id = auth.uid()
        and s.token_hash = public.owner_unlock_token_hash()
        and s.locked_at is null
        and s.expires_at > now()
    );
$$;

revoke all on function public.owner_unlock_token_hash() from public;
revoke all on function public.is_owner_unlocked() from public;
grant execute on function public.is_owner_unlocked() to authenticated;

create or replace function public.owner_pin_status(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_security public.owner_security%rowtype;
begin
  select * into v_security from public.owner_security where user_id = p_user_id;
  if not found then
    return jsonb_build_object('pinSet', false, 'lockedUntil', null);
  end if;
  return jsonb_build_object(
    'pinSet', true,
    'lockedUntil', case when v_security.locked_until > now() then v_security.locked_until else null end
  );
end;
$$;

create or replace function public.set_owner_pin(
  p_user_id uuid,
  p_new_pin text,
  p_current_pin text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_security public.owner_security%rowtype;
begin
  if p_new_pin !~ '^[0-9]{4,8}$' then
    raise exception 'PIN must be 4 to 8 digits';
  end if;
  if p_new_pin in ('0000','1111','1234','4321','123456','654321') then
    raise exception 'Choose a less predictable PIN';
  end if;

  select * into v_security from public.owner_security where user_id = p_user_id for update;
  if found then
    if v_security.locked_until > now() then
      return jsonb_build_object('ok', false, 'error', 'PIN is temporarily locked', 'lockedUntil', v_security.locked_until);
    end if;
    if p_current_pin is null or v_security.pin_hash <> extensions.crypt(p_current_pin, v_security.pin_hash) then
      update public.owner_security
      set failed_attempts = failed_attempts + 1,
          locked_until = case when failed_attempts + 1 >= 5 then now() + interval '15 minutes' else locked_until end
      where user_id = p_user_id;
      return jsonb_build_object('ok', false, 'error', 'Current PIN is incorrect');
    end if;
    update public.owner_security
    set pin_hash = extensions.crypt(p_new_pin, extensions.gen_salt('bf', 12)),
        failed_attempts = 0,
        locked_until = null,
        pin_set_at = now()
    where user_id = p_user_id;
  else
    insert into public.owner_security(user_id, pin_hash)
    values (p_user_id, extensions.crypt(p_new_pin, extensions.gen_salt('bf', 12)));
  end if;

  update public.owner_unlock_sessions
  set locked_at = now()
  where user_id = p_user_id and locked_at is null;

  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (p_user_id, 'owner.pin_set', 'profile', p_user_id::text);

  return jsonb_build_object('ok', true, 'pinSet', true);
end;
$$;

create or replace function public.verify_owner_pin(
  p_user_id uuid,
  p_pin text,
  p_token_hash text,
  p_expires_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_security public.owner_security%rowtype;
  v_attempts integer;
begin
  select * into v_security from public.owner_security where user_id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'pinSet', false, 'error', 'PIN is not set');
  end if;
  if v_security.locked_until > now() then
    return jsonb_build_object('ok', false, 'pinSet', true, 'error', 'Too many wrong PIN attempts. Try again later.', 'lockedUntil', v_security.locked_until);
  end if;

  if v_security.pin_hash <> extensions.crypt(p_pin, v_security.pin_hash) then
    v_attempts := v_security.failed_attempts + 1;
    update public.owner_security
    set failed_attempts = case when v_attempts >= 5 then 0 else v_attempts end,
        locked_until = case when v_attempts >= 5 then now() + interval '15 minutes' else null end
    where user_id = p_user_id;
    insert into public.audit_logs(actor_id, action, entity_type, entity_id, metadata)
    values (p_user_id, 'owner.pin_failed', 'profile', p_user_id::text,
            jsonb_build_object('attempts', v_attempts));
    return jsonb_build_object(
      'ok', false,
      'pinSet', true,
      'error', case when v_attempts >= 5 then 'Too many wrong PIN attempts. Try again in 15 minutes.' else 'Incorrect PIN' end,
      'attemptsRemaining', greatest(0, 5 - v_attempts)
    );
  end if;

  update public.owner_security
  set failed_attempts = 0, locked_until = null
  where user_id = p_user_id;

  insert into public.owner_unlock_sessions(user_id, token_hash, expires_at)
  values (p_user_id, p_token_hash, p_expires_at);

  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (p_user_id, 'owner.pin_unlocked', 'profile', p_user_id::text);

  return jsonb_build_object('ok', true, 'pinSet', true, 'expiresAt', p_expires_at);
end;
$$;

create or replace function public.extend_owner_unlock(
  p_user_id uuid,
  p_token_hash text,
  p_expires_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.owner_unlock_sessions
  set expires_at = p_expires_at, last_activity_at = now()
  where user_id = p_user_id
    and token_hash = p_token_hash
    and locked_at is null
    and expires_at > now();
  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

create or replace function public.lock_owner_unlock(
  p_user_id uuid,
  p_token_hash text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.owner_unlock_sessions
  set locked_at = now()
  where user_id = p_user_id
    and locked_at is null
    and (p_token_hash is null or token_hash = p_token_hash);
  get diagnostics v_updated = row_count;
  insert into public.audit_logs(actor_id, action, entity_type, entity_id)
  values (p_user_id, 'owner.locked', 'profile', p_user_id::text);
  return v_updated > 0;
end;
$$;

revoke all on function public.owner_pin_status(uuid) from public, anon, authenticated;
revoke all on function public.set_owner_pin(uuid, text, text) from public, anon, authenticated;
revoke all on function public.verify_owner_pin(uuid, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.extend_owner_unlock(uuid, text, timestamptz) from public, anon, authenticated;
revoke all on function public.lock_owner_unlock(uuid, text) from public, anon, authenticated;
grant execute on function public.owner_pin_status(uuid) to service_role;
grant execute on function public.set_owner_pin(uuid, text, text) to service_role;
grant execute on function public.verify_owner_pin(uuid, text, text, timestamptz) to service_role;
grant execute on function public.extend_owner_unlock(uuid, text, timestamptz) to service_role;
grant execute on function public.lock_owner_unlock(uuid, text) to service_role;

-- Replace owner-data policies: Auth session alone is no longer enough.
drop policy if exists "profiles read own or owner" on public.profiles;
create policy "profiles read own or unlocked owner" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_owner_unlocked());

drop policy if exists "owner manages profiles" on public.profiles;
create policy "unlocked owner manages profiles" on public.profiles
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner updates business settings" on public.business_settings;
create policy "unlocked owner updates business settings" on public.business_settings
for update to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "public reads active products" on public.products;
create policy "public reads active products" on public.products
for select to anon, authenticated using (is_active = true or public.is_owner_unlocked());

drop policy if exists "owner manages products" on public.products;
create policy "unlocked owner manages products" on public.products
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner manages customers" on public.customers;
create policy "unlocked owner manages customers" on public.customers
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner manages orders" on public.orders;
create policy "unlocked owner manages orders" on public.orders
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner manages order items" on public.order_items;
create policy "unlocked owner manages order items" on public.order_items
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner reads order history" on public.order_status_history;
create policy "unlocked owner reads order history" on public.order_status_history
for select to authenticated using (public.is_owner_unlocked());

drop policy if exists "owner manages notification settings" on public.owner_notification_settings;
create policy "unlocked owner manages notification settings" on public.owner_notification_settings
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner manages own push devices" on public.push_devices;
create policy "unlocked owner manages own push devices" on public.push_devices
for all to authenticated
using (owner_id = auth.uid() and public.is_owner_unlocked())
with check (owner_id = auth.uid() and public.is_owner_unlocked());

drop policy if exists "owner reads notification outbox" on public.notification_outbox;
create policy "unlocked owner reads notification outbox" on public.notification_outbox
for select to authenticated using (public.is_owner_unlocked());

drop policy if exists "owner manages deletion requests" on public.data_deletion_requests;
create policy "unlocked owner manages deletion requests" on public.data_deletion_requests
for all to authenticated using (public.is_owner_unlocked()) with check (public.is_owner_unlocked());

drop policy if exists "owner reads audit logs" on public.audit_logs;
create policy "unlocked owner reads audit logs" on public.audit_logs
for select to authenticated using (public.is_owner_unlocked());
