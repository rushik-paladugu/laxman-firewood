-- Run AFTER creating the owner user in Supabase Auth.
-- Replace the email below with the owner's real login email, then run this in
-- Supabase SQL Editor. Never share the owner's password in SQL or chat.
insert into public.profiles(id, role, display_name)
select id, 'owner', 'Laxman Firewood Owner'
from auth.users
where email = 'OWNER_EMAIL_TO_REPLACE@example.com'
on conflict (id) do update
set role = 'owner', display_name = excluded.display_name;

-- Verify exactly one row is returned:
select p.role, u.email
from public.profiles p
join auth.users u on u.id = p.id
where u.email = 'OWNER_EMAIL_TO_REPLACE@example.com';
