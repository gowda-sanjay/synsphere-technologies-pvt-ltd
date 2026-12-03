create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  application_reference text not null unique,
  job_vacancy_id uuid not null references public.job_vacancies(id) on delete restrict,
  applicant_name text not null check (length(btrim(applicant_name)) between 2 and 160),
  email text not null check (length(email) <= 254),
  mobile text not null check (length(btrim(mobile)) between 7 and 30),
  location text not null check (length(btrim(location)) between 1 and 160),
  experience text not null check (length(btrim(experience)) between 1 and 120),
  qualification text not null check (length(btrim(qualification)) between 1 and 160),
  skills text not null check (length(btrim(skills)) between 1 and 3000),
  cover_letter text check (cover_letter is null or length(cover_letter) <= 8000),
  resume_path text not null unique,
  application_status text not null default 'Submitted'
    check (application_status in ('Submitted', 'Under Review', 'Shortlisted', 'Interview Scheduled', 'Rejected', 'Hired')),
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  interview_date date,
  admin_notes text check (admin_notes is null or length(admin_notes) <= 5000),
  constraint job_applications_email_format check (email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$')
);

create index if not exists job_applications_vacancy_applied_idx
  on public.job_applications (job_vacancy_id, applied_at desc);
create index if not exists job_applications_status_applied_idx
  on public.job_applications (application_status, applied_at desc);

alter table public.job_applications enable row level security;

drop policy if exists "Authorized admin manages job applications" on public.job_applications;
create policy "Authorized admin manages job applications" on public.job_applications
for all to authenticated
using (lower(auth.email()) = 'sanjaygowdaca5@gmail.com')
with check (lower(auth.email()) = 'sanjaygowdaca5@gmail.com');

revoke all on public.job_applications from public, anon, authenticated;
grant select, update, delete on public.job_applications to authenticated;
grant select on public.job_applications to service_role;

drop trigger if exists job_applications_updated_at on public.job_applications;
create trigger job_applications_updated_at before update on public.job_applications
for each row execute function public.set_updated_at();

create table if not exists public.job_application_submission_limits (
  request_key text primary key check (request_key ~ '^[0-9a-f]{64}$'),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count > 0),
  last_seen_at timestamptz not null default now()
);

alter table public.job_application_submission_limits enable row level security;
revoke all on public.job_application_submission_limits from public, anon, authenticated;

create or replace function public.consume_job_application_rate_limit(
  p_request_key text,
  p_window_seconds integer,
  p_max_requests integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_request_count integer;
begin
  if p_request_key is null or p_request_key !~ '^[0-9a-f]{64}$'
    or p_window_seconds not between 1 and 86400
    or p_max_requests not between 1 and 100 then
    raise exception 'Invalid rate-limit parameters.';
  end if;

  insert into public.job_application_submission_limits as limits (
    request_key,
    window_started_at,
    request_count,
    last_seen_at
  ) values (p_request_key, now(), 1, now())
  on conflict (request_key) do update
  set window_started_at = case
        when limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then now()
        else limits.window_started_at
      end,
      request_count = case
        when limits.window_started_at <= now() - make_interval(secs => p_window_seconds) then 1
        else limits.request_count + 1
      end,
      last_seen_at = now()
  returning request_count into v_request_count;

  return v_request_count <= p_max_requests;
end;
$$;

revoke all on function public.consume_job_application_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_job_application_rate_limit(text, integer, integer) to service_role;

create or replace function public.prune_job_application_submission_limits()
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_deleted integer;
begin
  delete from public.job_application_submission_limits
  where last_seen_at < now() - interval '2 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.prune_job_application_submission_limits() from public, anon, authenticated;
grant execute on function public.prune_job_application_submission_limits() to service_role;

create or replace function public.submit_job_application(
  p_job_vacancy_id uuid,
  p_applicant_name text,
  p_email text,
  p_mobile text,
  p_location text,
  p_experience text,
  p_qualification text,
  p_skills text,
  p_cover_letter text,
  p_resume_path text
)
returns table (application_id uuid, application_reference text)
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  v_status text;
  v_deadline date;
  v_resume_metadata jsonb;
  v_resume_size bigint;
  v_application_id uuid := gen_random_uuid();
  v_application_reference text := 'SYN-' || to_char(current_date, 'YYYY') || '-' || upper(replace(v_application_id::text, '-', ''));
begin
  if p_applicant_name is null or length(btrim(p_applicant_name)) not between 2 and 160 then
    raise exception 'Enter a valid full name.';
  end if;
  if p_email is null or length(p_email) > 254 or p_email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' then
    raise exception 'Enter a valid email address.';
  end if;
  if p_mobile is null or length(btrim(p_mobile)) not between 7 and 30
    or length(regexp_replace(p_mobile, '[^0-9]', '', 'g')) not between 7 and 15 then
    raise exception 'Enter a valid mobile number.';
  end if;
  if p_location is null or length(btrim(p_location)) not between 1 and 160
    or p_experience is null or length(btrim(p_experience)) not between 1 and 120
    or p_qualification is null or length(btrim(p_qualification)) not between 1 and 160
    or p_skills is null or length(btrim(p_skills)) not between 1 and 3000
    or (p_cover_letter is not null and length(p_cover_letter) > 8000) then
    raise exception 'One or more application fields are invalid.';
  end if;
  if p_resume_path is null or p_resume_path !~ '^incoming/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$' then
    raise exception 'The uploaded resume is invalid.';
  end if;

  select objects.metadata into v_resume_metadata
  from storage.objects as objects
  where objects.bucket_id = 'job-resumes'
    and objects.name = p_resume_path;

  if not found or lower(coalesce(v_resume_metadata ->> 'mimetype', '')) <> 'application/pdf'
    or coalesce(v_resume_metadata ->> 'size', '') !~ '^[0-9]+$' then
    raise exception 'Upload a PDF resume no larger than 5 MB.';
  end if;
  v_resume_size := (v_resume_metadata ->> 'size')::bigint;
  if v_resume_size not between 1 and 5242880 then
    raise exception 'Upload a PDF resume no larger than 5 MB.';
  end if;

  select vacancies.status, vacancies.application_deadline
  into v_status, v_deadline
  from public.job_vacancies as vacancies
  where vacancies.id = p_job_vacancy_id
  for share;

  if not found or v_status <> 'Published' or (v_deadline is not null and v_deadline < current_date) then
    raise exception 'This vacancy is not accepting applications.';
  end if;

  insert into public.job_applications (
    id,
    application_reference,
    job_vacancy_id,
    applicant_name,
    email,
    mobile,
    location,
    experience,
    qualification,
    skills,
    cover_letter,
    resume_path,
    application_status
  ) values (
    v_application_id,
    v_application_reference,
    p_job_vacancy_id,
    btrim(p_applicant_name),
    lower(btrim(p_email)),
    btrim(p_mobile),
    btrim(p_location),
    btrim(p_experience),
    btrim(p_qualification),
    btrim(p_skills),
    nullif(btrim(coalesce(p_cover_letter, '')), ''),
    p_resume_path,
    'Submitted'
  );

  return query select v_application_id, v_application_reference;
end;
$$;

revoke all on function public.submit_job_application(uuid, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_job_application(uuid, text, text, text, text, text, text, text, text, text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('job-resumes', 'job-resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Applicants can upload private resumes" on storage.objects;
drop policy if exists "Authorized admin can read private resumes" on storage.objects;
create policy "Authorized admin can read private resumes" on storage.objects
for select to authenticated
using (
  bucket_id = 'job-resumes'
  and lower(auth.email()) = 'sanjaygowdaca5@gmail.com'
);

drop policy if exists "Authorized admin can delete private resumes" on storage.objects;
create policy "Authorized admin can delete private resumes" on storage.objects
for delete to authenticated
using (
  bucket_id = 'job-resumes'
  and lower(auth.email()) = 'sanjaygowdaca5@gmail.com'
);
