begin;

drop policy if exists "Public can create enquiries" on public.enquiries;
create policy "Public can create enquiries" on public.enquiries
for insert to anon, authenticated
with check (status = 'New');

revoke insert on table public.enquiries from PUBLIC, anon, authenticated;
revoke insert (
  id,
  name,
  company_name,
  email,
  phone,
  country,
  service,
  budget,
  timeline,
  project_description,
  attachment_url,
  source,
  status,
  created_at,
  updated_at
) on table public.enquiries from PUBLIC, anon, authenticated;
grant insert (
  name,
  company_name,
  email,
  phone,
  country,
  service,
  budget,
  timeline,
  project_description,
  attachment_url,
  source
) on table public.enquiries to anon, authenticated;

commit;
