alter table public.madsi_service_orders
  drop constraint if exists madsi_service_orders_offer_key_check;
alter table public.madsi_service_orders
  add constraint madsi_service_orders_offer_key_check
  check (offer_key = any (array[
    'website_checkup_49'::text,
    'quick_start_99'::text,
    'business_growth_starter_299'::text,
    'founding_business_setup_99'::text,
    'business_assistance_monthly_29'::text
  ]));
alter table public.madsi_service_orders
  add column if not exists stripe_subscription_id text,
  add column if not exists subscription_status text,
  add column if not exists subscription_current_period_end timestamptz;
create index if not exists madsi_service_orders_subscription_id_idx
  on public.madsi_service_orders (stripe_subscription_id)
  where stripe_subscription_id is not null;
