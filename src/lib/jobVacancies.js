import { supabase } from './supabase'

const JOB_VACANCY_COLUMNS = 'id, title, department, employment_type, work_location, work_mode, salary_range, openings, job_description, required_qualifications, required_skills, experience_required, application_deadline, application_instructions, status, created_at, updated_at'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Job vacancies are unavailable.')
  }

  return supabase
}

function throwOnError(error, action) {
  if (error) {
    throw new Error(`${action}: ${error.message || 'Supabase request failed.'}`)
  }
}

function getLocalDate() {
  const date = new Date()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export async function fetchPublishedJobVacancies() {
  const client = requireSupabase()
  const today = getLocalDate()
  const { data, error } = await client
    .from('job_vacancies')
    .select(JOB_VACANCY_COLUMNS)
    .eq('status', 'Published')
    .or(`application_deadline.is.null,application_deadline.gte.${today}`)
    .order('created_at', { ascending: false })

  throwOnError(error, 'Unable to load current job vacancies')
  return data || []
}

export async function fetchAllJobVacancies() {
  const client = requireSupabase()
  const { data, error } = await client
    .from('job_vacancies')
    .select(JOB_VACANCY_COLUMNS)
    .order('created_at', { ascending: false })

  throwOnError(error, 'Unable to load job vacancy management')
  return data || []
}

export async function saveJobVacancy(id, payload) {
  const client = requireSupabase()
  const query = id
    ? client.from('job_vacancies').update(payload).eq('id', id)
    : client.from('job_vacancies').insert(payload)
  const { data, error } = await query.select(JOB_VACANCY_COLUMNS).single()

  throwOnError(error, 'Unable to save job vacancy')
  return data
}

export async function updateJobVacancyStatus(id, status) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('job_vacancies')
    .update({ status })
    .eq('id', id)
    .select(JOB_VACANCY_COLUMNS)
    .single()

  throwOnError(error, 'Unable to update job vacancy status')
  return data
}

export async function deleteJobVacancy(id) {
  const client = requireSupabase()
  const { error } = await client.from('job_vacancies').delete().eq('id', id)

  throwOnError(error, 'Unable to delete job vacancy')
}
