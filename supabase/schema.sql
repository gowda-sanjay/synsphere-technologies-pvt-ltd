create extension if not exists "pgcrypto";

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(), name text not null, company_name text, email text not null,
  phone text, country text, service text not null, budget text, timeline text, project_description text not null,
  attachment_url text, source text, status text not null default 'New', created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(), title text not null, description text not null, category text,
  technologies text[] default '{}', image_url text, featured boolean not null default false, created_at timestamptz not null default now()
);
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(), name text not null, description text not null, icon text, created_at timestamptz not null default now()
);
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(), name text not null, email text not null, phone text, message text not null, created_at timestamptz not null default now()
);
create table if not exists public.website_statistics (
  id uuid primary key default gen_random_uuid(), stat_key text not null unique, stat_value text not null,
  stat_label text not null, display_order integer not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

insert into public.website_statistics (stat_key, stat_value, stat_label, display_order) values
  ('projects_shipped', '50+', 'PROJECTS SHIPPED', 1),
  ('business_partners', '20+', 'BUSINESS PARTNERS', 2),
  ('countries_reached', '10+', 'COUNTRIES REACHED', 3),
  ('client_satisfaction', '99%', 'CLIENT SATISFACTION', 4)
on conflict (stat_key) do nothing;

alter table public.enquiries enable row level security;
alter table public.projects enable row level security;
alter table public.services enable row level security;
alter table public.contacts enable row level security;
alter table public.website_statistics enable row level security;

drop policy if exists "Public can create enquiries" on public.enquiries;
create policy "Public can create enquiries" on public.enquiries for insert to anon, authenticated with check (status = 'New');
revoke insert on table public.enquiries from PUBLIC, anon, authenticated;
revoke insert (id, name, company_name, email, phone, country, service, budget, timeline, project_description, attachment_url, source, status, created_at, updated_at)
  on table public.enquiries from PUBLIC, anon, authenticated;
grant insert (name, company_name, email, phone, country, service, budget, timeline, project_description, attachment_url, source)
  on table public.enquiries to anon, authenticated;
drop policy if exists "Public can view projects" on public.projects;
create policy "Public can view projects" on public.projects for select to anon, authenticated using (true);
drop policy if exists "Public can view services" on public.services;
create policy "Public can view services" on public.services for select to anon, authenticated using (true);
drop policy if exists "Public can create contacts" on public.contacts;
create policy "Public can create contacts" on public.contacts for insert to anon, authenticated with check (true);
revoke insert on table public.contacts from PUBLIC, anon, authenticated;
revoke insert (id, name, email, phone, message, created_at)
  on table public.contacts from PUBLIC, anon, authenticated;
grant insert (name, email, phone, message)
  on table public.contacts to anon, authenticated;
drop policy if exists "Public can read website statistics" on public.website_statistics;
create policy "Public can read website statistics" on public.website_statistics for select to anon, authenticated using (true);

-- Admin policies should be tightened to an allow-listed admin role before production.
drop policy if exists "Admins manage enquiries" on public.enquiries;
create policy "Admins manage enquiries" on public.enquiries for all to authenticated using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com') with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');
drop policy if exists "Admins manage projects" on public.projects;
create policy "Admins manage projects" on public.projects for all to authenticated using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com') with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');
drop policy if exists "Admins view contacts" on public.contacts;
create policy "Admins view contacts" on public.contacts for select to authenticated using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services" on public.services for all to authenticated using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com') with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');
drop policy if exists "Admins manage website statistics" on public.website_statistics;
create policy "Admins manage website statistics" on public.website_statistics for all to authenticated using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com') with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
drop trigger if exists enquiries_updated_at on public.enquiries;
create trigger enquiries_updated_at before update on public.enquiries for each row execute procedure public.set_updated_at();
drop trigger if exists website_statistics_updated_at on public.website_statistics;
create trigger website_statistics_updated_at before update on public.website_statistics for each row execute procedure public.set_updated_at();

insert into storage.buckets (id, name, public) values ('enquiry-attachments', 'enquiry-attachments', true)
on conflict (id) do nothing;
update storage.buckets set public = false where id = 'enquiry-attachments';
drop policy if exists "Public can upload enquiry attachments" on storage.objects;
create policy "Public can upload enquiry attachments" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'enquiry-attachments');
drop policy if exists "Public can read enquiry attachments" on storage.objects;
drop policy if exists "Admins can read enquiry attachments" on storage.objects;
create policy "Admins can read enquiry attachments" on storage.objects for select to authenticated
using (bucket_id = 'enquiry-attachments' and lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  company_name text not null check (length(btrim(company_name)) > 0),
  logo_path text not null check (length(btrim(logo_path)) > 0),
  website_url text not null check (website_url ~* '^https?://[^[:space:]]+$'),
  category text not null check (length(btrim(category)) > 0),
  description text not null check (length(btrim(description)) > 0),
  partnership_date date,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists partners_published_date_idx
  on public.partners (published, partnership_date desc);

alter table public.partners enable row level security;

drop policy if exists "Public can read published partners" on public.partners;
create policy "Public can read published partners" on public.partners
for select to anon, authenticated
using (published or lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

drop policy if exists "Admins manage partners" on public.partners;
create policy "Admins manage partners" on public.partners
for all to authenticated
using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com')
with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

drop trigger if exists partners_updated_at on public.partners;
create trigger partners_updated_at before update on public.partners
for each row execute procedure public.set_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partner-logos', 'partner-logos', true, 3145728, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins manage partner logos" on storage.objects;
create policy "Admins manage partner logos" on storage.objects
for all to authenticated
using (bucket_id = 'partner-logos' and lower(auth.email()) = 'sanjaygowdaca5@gmail.com')
with check (bucket_id = 'partner-logos' and lower(auth.email()) = 'sanjaygowdaca5@gmail.com');
