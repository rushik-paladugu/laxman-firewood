-- Local development seed only. The migration already seeds production-safe
-- business settings, products and quantity ranges. Do not seed fake customer
-- orders into the production project.
insert into public.business_settings(id) values (1) on conflict (id) do nothing;
insert into public.owner_notification_settings(id) values (1) on conflict (id) do nothing;
