-- PropFix v2 schema. Run in Supabase SQL Editor.
-- WARNING: uncomment the next line only if you want to delete the OLD tickets table and its data.
-- drop table if exists public.tickets;

create extension if not exists pgcrypto;

create table public.tickets (
  id            uuid primary key default gen_random_uuid(),
  tracking_code text unique not null,
  tenant_name   text not null check (char_length(tenant_name) between 1 and 100),
  tenant_email  text not null check (char_length(tenant_email) <= 200),
  unit_number   text not null check (char_length(unit_number) between 1 and 30),
  category      text not null check (category in ('Plumbing','Electrical','HVAC','Structural','General Maintenance')),
  urgency       text not null default 'Medium' check (urgency in ('Low','Medium','Urgent','Emergency')),
  description   text not null check (char_length(description) between 1 and 2000),
  image_url     text,
  status        text not null default 'Pending' check (status in ('Pending','In Progress','Completed')),
  manager_notes text check (char_length(manager_notes) <= 2000),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index tickets_created_idx on public.tickets (created_at desc);
create index tickets_status_idx on public.tickets (status);

-- RLS ON with no policies: only the backend's service_role key can touch this table.
alter table public.tickets enable row level security;

-- Public bucket for tenant photos (backend uploads with the service key).
insert into storage.buckets (id, name, public) values ('ticket-photos', 'ticket-photos', true)
on conflict (id) do nothing;
