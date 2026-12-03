create table if not exists public.job_vacancies (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  department text not null check (length(btrim(department)) > 0),
  employment_type text not null check (employment_type in ('Full-time', 'Part-time', 'Internship', 'Contract')),
  work_location text not null check (length(btrim(work_location)) > 0),
  work_mode text not null check (work_mode in ('On-site', 'Remote', 'Hybrid')),
  salary_range text,
  openings integer not null default 1 check (openings > 0),
  job_description text not null check (length(btrim(job_description)) > 0),
  required_qualifications text not null check (length(btrim(required_qualifications)) > 0),
  required_skills text not null check (length(btrim(required_skills)) > 0),
  experience_required text not null check (length(btrim(experience_required)) > 0),
  application_deadline date,
  application_instructions text not null check (length(btrim(application_instructions)) > 0),
  status text not null default 'Draft' check (status in ('Draft', 'Published', 'Closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_vacancies_status_deadline_idx
  on public.job_vacancies (status, application_deadline);

alter table public.job_vacancies enable row level security;

drop policy if exists "Public can read active published job vacancies" on public.job_vacancies;
create policy "Public can read active published job vacancies" on public.job_vacancies
for select to anon, authenticated
using (
  status = 'Published'
  and (application_deadline is null or application_deadline >= current_date)
);

drop policy if exists "Authorized admin manages job vacancies" on public.job_vacancies;
create policy "Authorized admin manages job vacancies" on public.job_vacancies
for all to authenticated
using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com')
with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

grant select on public.job_vacancies to anon, authenticated;
grant insert, update, delete on public.job_vacancies to authenticated;

drop trigger if exists job_vacancies_updated_at on public.job_vacancies;
create trigger job_vacancies_updated_at before update on public.job_vacancies
for each row execute function public.set_updated_at();
