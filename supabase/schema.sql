-- Run this in Supabase Dashboard -> SQL Editor
-- Creates the orders table for BERRÉ NOIR by Sensori and locks it down with RLS + constraints.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  invoice_id text unique not null check (char_length(invoice_id) between 4 and 40),
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  razorpay_event_id text unique,
  status text not null default 'created'
    check (status in ('created', 'paid', 'crafting', 'dispatched', 'delivered', 'failed')),
  payment_method text not null default 'razorpay',
  customer_name text not null check (char_length(customer_name) between 2 and 120),
  customer_phone text not null check (char_length(customer_phone) between 8 and 30),
  customer_email text check (customer_email is null or char_length(customer_email) <= 120),
  delivery_address text not null check (char_length(delivery_address) between 6 and 300),
  pincode text not null check (pincode ~ '^\d{6}$'),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  amount_inr integer not null check (amount_inr > 0),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- Safe migration for existing tables created before webhook event auditing was added.
alter table public.orders
  add column if not exists razorpay_event_id text unique;

create index if not exists idx_orders_status_created
  on public.orders (status, created_at desc);

-- Defense-in-depth: revoke direct table privileges and enable RLS with zero public policies.
revoke all on public.orders from anon, authenticated;
alter table public.orders enable row level security;
