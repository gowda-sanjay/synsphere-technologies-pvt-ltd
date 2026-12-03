import { supabase } from './supabase'

const MAX_RESUME_BYTES = 5 * 1024 * 1024

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Job applications are unavailable.')
  }

  return supabase
}

function throwOnError(error, action) {
  if (error) {
    throw new Error(`${action}: ${error.message || 'Supabase request failed.'}`)
  }
}

async function throwOnFunctionError(error) {
  if (!error) return
  let message = error.message || 'Application submission failed.'
  if (error.context && typeof error.context.clone === 'function') {
    try {
      const body = await error.context.clone().json()
      if (typeof body.error === 'string') message = body.error
    } catch {
      // Keep the Functions client error when the response is not JSON.
    }
  }
  throw new Error(message)
}

export async function createJobApplication(application, resume) {
  const client = requireSupabase()
  if (!resume || !resume.name.toLowerCase().endsWith('.pdf') || resume.size === 0 || resume.size > MAX_RESUME_BYTES) {
    throw new Error('Choose a PDF resume no larger than 5 MB.')
  }
  const signature = new TextDecoder().decode(await resume.slice(0, 5).arrayBuffer())
  if (signature !== '%PDF-') {
    throw new Error('The selected file is not a valid PDF document.')
  }

  const formData = new FormData()
  Object.entries(application).forEach(([key, value]) => {
    if (value !== null && value !== undefined) formData.append(key, String(value))
  })
  formData.append('resume', resume, resume.name)
  const { data, error } = await client.functions.invoke('submit-job-application', { body: formData })
  await throwOnFunctionError(error)

  const result = Array.isArray(data) ? data[0] : data
  if (!result?.application_reference) {
    throw new Error('The application was submitted, but no reference number was returned.')
  }

  return result
}

export async function fetchJobApplications() {
  const client = requireSupabase()
  const { data, error } = await client
    .from('job_applications')
    .select('id, application_reference, job_vacancy_id, applicant_name, email, mobile, location, experience, qualification, skills, cover_letter, resume_path, application_status, applied_at, updated_at, interview_date, admin_notes, job_vacancies(title, department)')
    .order('applied_at', { ascending: false })

  throwOnError(error, 'Unable to load job applications')
  return data || []
}

export async function updateJobApplication(id, payload) {
  const client = requireSupabase()
  const { data, error } = await client
    .from('job_applications')
    .update(payload)
    .eq('id', id)
    .select('id, application_status, interview_date, admin_notes, updated_at')
    .single()

  throwOnError(error, 'Unable to update job application')
  return data
}

export async function deleteJobApplication(id) {
  const client = requireSupabase()
  const { error } = await client.from('job_applications').delete().eq('id', id)

  throwOnError(error, 'Unable to delete job application')
}

export async function createJobResumeDownloadUrl(resumePath) {
  const client = requireSupabase()
  const { data, error } = await client.storage
    .from('job-resumes')
    .createSignedUrl(resumePath, 60, { download: true })

  throwOnError(error, 'Unable to create secure resume download link')
  return data.signedUrl
}

export async function deleteJobResumeIfUnreferenced(resumePath) {
  const client = requireSupabase()
  const { data: references, error: referenceError } = await client
    .from('job_applications')
    .select('id')
    .eq('resume_path', resumePath)
    .limit(1)

  throwOnError(referenceError, 'Unable to verify resume references')
  if (references?.length) return false

  const { error } = await client.storage.from('job-resumes').remove([resumePath])
  throwOnError(error, 'Unable to delete resume')
  return true
}
