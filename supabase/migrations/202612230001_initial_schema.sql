-- Laxman Firewood production schema
-- One Supabase project is the common backend for Vercel website, PWA,
-- Android and iOS. Public clients use the anon/publishable key + RLS.
-- Guest order placement/tracking goes through Edge Functions using the
-- service-role key server-side only.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'staff')),
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.business_settings (
  id integer primary key check (id = 1),
  business_name text not null default 'Laxman Firewood',
  headline text not null default 'Dry firewood for your kitchen, delivered across Hyderabad',
  service_area text not null default 'Hyderabad',
  call_numbers text[] not null default array['8919349920', '9398061959'],
  whatsapp_number text not null default '9398061959',
  support_email text,
  business_address text,
  legal_name text,
  order_note text not null default 'Prices are negotiable. We will confirm the final agreed amount with you.',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('neem', 'babool', 'mango')),
  name text not null,
  description text not null default '',
  price_per_kg numeric(12,2) check (price_per_kg is null or price_per_kg >= 0),
  price_note text not null default 'Price negotiable',
  is_active boolean not null default true,
  sort_order integer not null default 99,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quantity_ranges (
  label text primary key,
  min_kg integer not null check (min_kg > 0),
  max_kg integer not null check (max_kg > min_kg),
  sort_order integer not null unique
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_name text not null,
  mobile text not null unique check (mobile ~ '^[6-9][0-9]{9}$'),
  delivery_address text not null default '',
  owner_notes text not null default '',
  repeat_order text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_code_seq start with 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique default ('FW-' || nextval('public.order_code_seq')::text),
  customer_id uuid references public.customers(id) on delete set null,
  shop_name text not null,
  mobile text not null check (mobile ~ '^[6-9][0-9]{9}$'),
  delivery_address text not null,
  delivery_date date not null,
  delivery_time text not null,
  status text not null default 'new' check (status in ('new','accepted','preparing','out_for_delivery','delivered','cancelled')),
  payment_status text not null default 'pending' check (payment_status in ('pending','partial','paid','not_applicable')),
  payment_method text check (payment_method is null or payment_method in ('cash','upi','bank_transfer','credit','other')),
  final_amount numeric(14,2) check (final_amount is null or final_amount >= 0),
  amount_received numeric(14,2) not null default 0 check (amount_received >= 0),
  actual_weight_kg numeric(12,2) check (actual_weight_kg is null or actual_weight_kg > 0),
  customer_notes text not null default '',
  owner_notes text not null default '',
  preferred_payment text not null default '',
  repeat_order text not null default '',
  source text not null default 'web' check (source in ('web','android','ios','pwa')),
  idempotency_key text not null unique,
  accepted_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_slug text not null check (product_slug in ('neem','babool','mango')),
  product_name text not null,
  quantity_range_label text not null references public.quantity_ranges(label),
  min_kg integer not null,
  max_kg integer not null,
  created_at timestamptz not null default now(),
  unique (order_id, product_slug)
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.owner_notification_settings (
  id integer primary key check (id = 1),
  website_alerts boolean not null default true,
  sound_enabled boolean not null default false,
  browser_notifications_enabled boolean not null default false,
  push_alerts_enabled boolean not null default false,
  sms_alerts_enabled boolean not null default false,
  whatsapp_alerts_enabled boolean not null default false,
  alert_mobile_numbers text[] not null default array['8919349920', '9398061959'],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.push_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('android','ios','web')),
  token text not null unique,
  app_version text,
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete cascade,
  channel text not null check (channel in ('push','sms','whatsapp')),
  recipient text,
  dedupe_key text not null unique,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'setup_pending'
    check (status in ('pending','setup_pending','sending','sent','failed','skipped')),
  attempts integer not null default 0,
  provider_message_id text,
  error text,
  scheduled_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.data_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text,
  email text,
  details text not null default '',
  status text not null default 'new' check (status in ('new','verifying','completed','rejected')),
  owner_notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rate_limit_events (
  id bigint generated always as identity primary key,
  bucket text not null,
  key_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders(created_at desc);
create index if not exists orders_delivery_date_idx on public.orders(delivery_date, status);
create index if not exists orders_mobile_idx on public.orders(mobile);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists order_items_order_idx on public.order_items(order_id);
create index if not exists customers_mobile_idx on public.customers(mobile);
create index if not exists notification_outbox_status_idx on public.notification_outbox(status, scheduled_at);
create index if not exists rate_limit_bucket_key_time_idx on public.rate_limit_events(bucket, key_hash, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','business_settings','products','customers','orders',
    'owner_notification_settings','push_devices','notification_outbox','data_deletion_requests'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      table_name
    );
  end loop;
end $$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('owner','admin','staff')
  );
$$;

revoke all on function public.is_owner() from public;
grant execute on function public.is_owner() to authenticated;

create or replace function public.record_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history(order_id, old_status, new_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif old.status is distinct from new.status then
    insert into public.order_status_history(order_id, old_status, new_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
    if new.status = 'accepted' and new.accepted_at is null then new.accepted_at = now(); end if;
    if new.status = 'delivered' and new.delivered_at is null then new.delivered_at = now(); end if;
    if new.status = 'cancelled' and new.cancelled_at is null then new.cancelled_at = now(); end if;
  end if;
  return new;
end;
$$;

drop trigger if exists record_order_status_insert on public.orders;
create trigger record_order_status_insert
after insert on public.orders
for each row execute function public.record_order_status();

drop trigger if exists record_order_status_update on public.orders;
create trigger record_order_status_update
before update of status on public.orders
for each row execute function public.record_order_status();

-- Seed quantity ranges: 1-100, 100-200, ..., 7900-8000, 8000-8500.
insert into public.quantity_ranges(label, min_kg, max_kg, sort_order)
select
  case when n = 0 then '1-100 kg' else (n * 100)::text || '-' || ((n + 1) * 100)::text || ' kg' end,
  case when n = 0 then 1 else n * 100 end,
  (n + 1) * 100,
  n + 1
from generate_series(0, 79) as n
on conflict (label) do update
set min_kg = excluded.min_kg, max_kg = excluded.max_kg, sort_order = excluded.sort_order;

insert into public.quantity_ranges(label, min_kg, max_kg, sort_order)
values ('8000-8500 kg', 8000, 8500, 81)
on conflict (label) do update
set min_kg = excluded.min_kg, max_kg = excluded.max_kg, sort_order = excluded.sort_order;

insert into public.business_settings(id) values (1) on conflict (id) do nothing;
insert into public.owner_notification_settings(id) values (1) on conflict (id) do nothing;

insert into public.products(slug, name, description, price_per_kg, price_note, sort_order) values
  ('neem', 'Neem wood', 'Dry neem firewood for steady kitchen heat.', null, 'Price negotiable', 1),
  ('babool', 'Babool wood', 'Dry babool firewood for restaurants, bakeries and hostels.', null, 'Price negotiable', 2),
  ('mango', 'Mango wood', 'Dry mango firewood for everyday commercial cooking.', null, 'Price negotiable', 3)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    price_note = excluded.price_note,
    sort_order = excluded.sort_order;

-- Transactional guest order creation. Only the service role (Edge Function)
-- may execute this; anonymous browsers cannot call it directly.
create or replace function public.place_order_tx(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order public.orders%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_range public.quantity_ranges%rowtype;
  v_settings public.owner_notification_settings%rowtype;
  v_recipient text;
begin
  if coalesce(payload->>'idempotencyKey', '') = '' then
    raise exception 'Missing idempotency key';
  end if;

  select * into v_order from public.orders
  where idempotency_key = payload->>'idempotencyKey';
  if found then
    return jsonb_build_object('orderCode', v_order.order_code, 'status', v_order.status, 'duplicate', true);
  end if;

  if jsonb_typeof(payload->'items') <> 'array' or jsonb_array_length(payload->'items') = 0 then
    raise exception 'Select at least one wood type';
  end if;

  insert into public.customers(shop_name, mobile, delivery_address, repeat_order)
  values (
    payload->>'shopName',
    payload->>'mobile',
    payload->>'deliveryAddress',
    coalesce(payload->>'repeatOrder', '')
  )
  on conflict (mobile) do update
  set shop_name = excluded.shop_name,
      delivery_address = excluded.delivery_address,
      repeat_order = excluded.repeat_order
  returning id into v_customer_id;

  insert into public.orders(
    customer_id, shop_name, mobile, delivery_address, delivery_date, delivery_time,
    customer_notes, preferred_payment, repeat_order, source, idempotency_key
  ) values (
    v_customer_id,
    payload->>'shopName',
    payload->>'mobile',
    payload->>'deliveryAddress',
    (payload->>'deliveryDate')::date,
    payload->>'deliveryTime',
    coalesce(payload->>'notes', ''),
    coalesce(payload->>'preferredPayment', ''),
    coalesce(payload->>'repeatOrder', ''),
    coalesce(payload->>'source', 'web'),
    payload->>'idempotencyKey'
  ) returning * into v_order;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    select * into v_product from public.products
    where slug = v_item->>'productSlug' and is_active = true;
    if not found then raise exception 'Wood type is not available'; end if;

    select * into v_range from public.quantity_ranges
    where label = v_item->>'quantityRange';
    if not found then raise exception 'Invalid approximate quantity range'; end if;

    insert into public.order_items(
      order_id, product_id, product_slug, product_name,
      quantity_range_label, min_kg, max_kg
    ) values (
      v_order.id, v_product.id, v_product.slug, v_product.name,
      v_range.label, v_range.min_kg, v_range.max_kg
    );
  end loop;

  select * into v_settings from public.owner_notification_settings where id = 1;

  if coalesce(v_settings.push_alerts_enabled, false) then
    insert into public.notification_outbox(order_id, channel, dedupe_key, payload, status)
    values (
      v_order.id, 'push', 'push:' || v_order.id::text,
      jsonb_build_object('title', 'New order ' || v_order.order_code, 'orderCode', v_order.order_code),
      'setup_pending'
    ) on conflict (dedupe_key) do nothing;
  end if;

  if coalesce(v_settings.sms_alerts_enabled, false) then
    foreach v_recipient in array coalesce(v_settings.alert_mobile_numbers, array[]::text[]) loop
      insert into public.notification_outbox(order_id, channel, recipient, dedupe_key, payload, status)
      values (
        v_order.id, 'sms', v_recipient,
        'sms:' || v_order.id::text || ':' || v_recipient,
        jsonb_build_object('orderCode', v_order.order_code),
        'setup_pending'
      ) on conflict (dedupe_key) do nothing;
    end loop;
  end if;

  if coalesce(v_settings.whatsapp_alerts_enabled, false) then
    foreach v_recipient in array coalesce(v_settings.alert_mobile_numbers, array[]::text[]) loop
      insert into public.notification_outbox(order_id, channel, recipient, dedupe_key, payload, status)
      values (
        v_order.id, 'whatsapp', v_recipient,
        'whatsapp:' || v_order.id::text || ':' || v_recipient,
        jsonb_build_object('orderCode', v_order.order_code),
        'setup_pending'
      ) on conflict (dedupe_key) do nothing;
    end loop;
  end if;

  insert into public.audit_logs(action, entity_type, entity_id, metadata)
  values ('order.created', 'order', v_order.id::text,
          jsonb_build_object('orderCode', v_order.order_code, 'source', v_order.source));

  return jsonb_build_object('orderCode', v_order.order_code, 'status', v_order.status, 'duplicate', false);
end;
$$;

revoke all on function public.place_order_tx(jsonb) from public, anon, authenticated;
grant execute on function public.place_order_tx(jsonb) to service_role;

create or replace function public.track_order_tx(p_order_code text, p_mobile text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  select * into v_order from public.orders
  where upper(order_code) = upper(trim(p_order_code)) and mobile = p_mobile;
  if not found then return null; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'productSlug', product_slug,
    'productName', product_name,
    'quantityRange', quantity_range_label,
    'minKg', min_kg,
    'maxKg', max_kg
  ) order by created_at), '[]'::jsonb)
  into v_items
  from public.order_items where order_id = v_order.id;

  return jsonb_build_object(
    'orderCode', v_order.order_code,
    'shopName', v_order.shop_name,
    'status', v_order.status,
    'deliveryDate', v_order.delivery_date,
    'deliveryTime', v_order.delivery_time,
    'items', v_items,
    'finalAmount', v_order.final_amount,
    'amountReceived', v_order.amount_received,
    'paymentStatus', v_order.payment_status,
    'actualWeightKg', v_order.actual_weight_kg,
    'createdAt', v_order.created_at,
    'updatedAt', v_order.updated_at
  );
end;
$$;

revoke all on function public.track_order_tx(text, text) from public, anon, authenticated;
grant execute on function public.track_order_tx(text, text) to service_role;

-- Row Level Security
alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.products enable row level security;
alter table public.quantity_ranges enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.owner_notification_settings enable row level security;
alter table public.push_devices enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.data_deletion_requests enable row level security;
alter table public.rate_limit_events enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "profiles read own or owner" on public.profiles;
create policy "profiles read own or owner" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_owner());

drop policy if exists "owner manages profiles" on public.profiles;
create policy "owner manages profiles" on public.profiles
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public reads business settings" on public.business_settings;
create policy "public reads business settings" on public.business_settings
for select to anon, authenticated using (true);

drop policy if exists "owner updates business settings" on public.business_settings;
create policy "owner updates business settings" on public.business_settings
for update to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public reads active products" on public.products;
create policy "public reads active products" on public.products
for select to anon, authenticated using (is_active = true or public.is_owner());

drop policy if exists "owner manages products" on public.products;
create policy "owner manages products" on public.products
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "public reads quantity ranges" on public.quantity_ranges;
create policy "public reads quantity ranges" on public.quantity_ranges
for select to anon, authenticated using (true);

drop policy if exists "owner manages customers" on public.customers;
create policy "owner manages customers" on public.customers
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "owner manages orders" on public.orders;
create policy "owner manages orders" on public.orders
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "owner manages order items" on public.order_items;
create policy "owner manages order items" on public.order_items
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "owner reads order history" on public.order_status_history;
create policy "owner reads order history" on public.order_status_history
for select to authenticated using (public.is_owner());

drop policy if exists "owner manages notification settings" on public.owner_notification_settings;
create policy "owner manages notification settings" on public.owner_notification_settings
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "owner manages own push devices" on public.push_devices;
create policy "owner manages own push devices" on public.push_devices
for all to authenticated
using (owner_id = auth.uid() and public.is_owner())
with check (owner_id = auth.uid() and public.is_owner());

drop policy if exists "owner reads notification outbox" on public.notification_outbox;
create policy "owner reads notification outbox" on public.notification_outbox
for select to authenticated using (public.is_owner());

drop policy if exists "owner manages deletion requests" on public.data_deletion_requests;
create policy "owner manages deletion requests" on public.data_deletion_requests
for all to authenticated using (public.is_owner()) with check (public.is_owner());

drop policy if exists "owner reads audit logs" on public.audit_logs;
create policy "owner reads audit logs" on public.audit_logs
for select to authenticated using (public.is_owner());

-- No anon/authenticated policies for rate_limit_events: service role only.

-- Realtime for owner dashboard. RLS still controls who receives rows.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
