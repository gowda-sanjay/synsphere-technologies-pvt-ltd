import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.112.3'

type JobApplicationDatabase = {
  public: {
    Tables: Record<string, never>
    Views: Record<string, never>
    Functions: {
      consume_job_application_rate_limit: {
        Args: {
          p_request_key: string
          p_window_seconds: number
          p_max_requests: number
        }
        Returns: boolean
      }
      submit_job_application: {
        Args: {
          p_job_vacancy_id: string
          p_applicant_name: string
          p_email: string
          p_mobile: string
          p_location: string
          p_experience: string
          p_qualification: string
          p_skills: string
          p_cover_letter: string | null
          p_resume_path: string
        }
        Returns: {
          application_id: string
          application_reference: string
        }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

type ApplicationClient = SupabaseClient<JobApplicationDatabase, 'public'>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getAdminApiKey() {
  const secretKeysJson = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (secretKeysJson) {
    try {
      const secretKeys: unknown = JSON.parse(secretKeysJson)
      if (isRecord(secretKeys) && typeof secretKeys.default === 'string' && secretKeys.default.trim()) {
        return secretKeys.default.trim()
      }
      console.error('SUPABASE_SECRET_KEYS must contain a non-empty default secret key.')
    } catch {
      console.error('SUPABASE_SECRET_KEYS is not valid JSON.')
    }
  }

  const legacyServiceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
  if (legacyServiceRoleKey) {
    if (secretKeysJson) {
      console.error('Using the legacy Supabase service-role key because the secret-key configuration was invalid.')
    }
    return legacyServiceRoleKey
  }

  return null
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const bucket = 'job-resumes'
const maxResumeBytes = 5 * 1024 * 1024
const maxRequestBytes = 6 * 1024 * 1024
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const resumePathPattern = /^incoming\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/
const emailPattern = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i

function respond(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function requiredText(form: FormData, key: string, maximum: number) {
  const value = form.get(key)
  if (typeof value !== 'string') throw new Error(`Missing ${key}.`)
  const normalized = value.trim()
  if (!normalized || normalized.length > maximum) throw new Error(`Invalid ${key}.`)
  return normalized
}

function optionalText(form: FormData, key: string, maximum: number) {
  const value = form.get(key)
  if (value === null) return null
  if (typeof value !== 'string' || value.length > maximum) throw new Error(`Invalid ${key}.`)
  return value.trim() || null
}

function clientIp(request: Request) {
  const cloudflareIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cloudflareIp && cloudflareIp.length <= 100 && !cloudflareIp.includes(',')) return cloudflareIp

  const forwarded = request.headers.get('x-forwarded-for')
  const chain = forwarded?.split(',').map((address) => address.trim()).filter(Boolean) || []
  // Supabase's gateway appends the observed client address after any supplied X-Forwarded-For values.
  const ip = chain[chain.length - 1]
  if (!ip || ip.length > 100) throw new Error('Client network address is unavailable.')
  return ip
}

async function hmacHex(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value)))
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function consumeLimit(client: ApplicationClient, requestKey: string, seconds: number, maximum: number) {
  const { data, error } = await client.rpc('consume_job_application_rate_limit', {
    p_request_key: requestKey,
    p_window_seconds: seconds,
    p_max_requests: maximum,
  })
  if (error) throw error
  return data === true
}

async function verifyTurnstile(
  token: string,
  ip: string,
  secret: string,
  allowedHostnames: Set<string>,
) {
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  body.append('remoteip', ip)

  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
    signal: AbortSignal.timeout(8000),
  })
  if (!response.ok) throw new Error('Turnstile verification service is unavailable.')

  const result = await response.json()
  return result.success === true
    && result.action === 'job_application'
    && typeof result.hostname === 'string'
    && allowedHostnames.has(result.hostname.toLowerCase())
}

async function readLimitedForm(request: Request) {
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().startsWith('multipart/form-data;')) {
    throw new Error('Application form data must use multipart form encoding.')
  }
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > maxRequestBytes) throw new Error('The application request is too large.')
  if (!request.body) throw new Error('Application form data is missing.')

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxRequestBytes) {
      await reader.cancel()
      throw new Error('The application request is too large.')
    }
    chunks.push(value)
  }

  const body = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new Response(body, { headers: { 'Content-Type': contentType } }).formData()
}

function isPdf(bytes: Uint8Array) {
  if (bytes.length < 16) return false
  const decoder = new TextDecoder()
  const header = decoder.decode(bytes.subarray(0, 8))
  const trailer = decoder.decode(bytes.subarray(Math.max(0, bytes.length - 1024)))
  return /^%PDF-(?:1\.[0-7]|2\.0)/.test(header) && trailer.includes('%%EOF')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const adminApiKey = getAdminApiKey()
  const rateLimitSecret = Deno.env.get('JOB_APPLICATION_RATE_LIMIT_SECRET')
  const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY')
  const allowedHostnames = new Set(
    (Deno.env.get('TURNSTILE_ALLOWED_HOSTNAMES') || '')
      .split(',')
      .map((hostname) => hostname.trim().toLowerCase())
      .filter(Boolean),
  )
  if (!supabaseUrl || !adminApiKey || !rateLimitSecret || rateLimitSecret.length < 32
    || !turnstileSecret || allowedHostnames.size === 0) {
    if (!adminApiKey) {
      console.error('No valid default Supabase secret key or legacy service-role key is configured.')
      return respond({ error: 'Server configuration error: a Supabase admin API key is required.' }, 503)
    }
    console.error('Job application submission is missing required server configuration.')
    return respond({ error: 'Application submission is temporarily unavailable.' }, 503)
  }

  const adminFetch: typeof fetch = (input, init) => {
    const headers = new Headers(init?.headers)
    headers.set('apikey', adminApiKey)
    if (headers.get('Authorization') === `Bearer ${adminApiKey}`) {
      headers.delete('Authorization')
    }
    return fetch(input, { ...init, headers })
  }

  const admin = createClient<JobApplicationDatabase, 'public'>(supabaseUrl, adminApiKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: adminFetch },
  })

  try {
    const ip = clientIp(request)
    const shortWindowKey = await hmacHex(rateLimitSecret, `15m:${ip}`)
    const dailyWindowKey = await hmacHex(rateLimitSecret, `24h:${ip}`)
    let withinRateLimit: boolean
    try {
      withinRateLimit = await consumeLimit(admin, shortWindowKey, 900, 5)
        && await consumeLimit(admin, dailyWindowKey, 86400, 20)
    } catch (rateLimitError) {
      console.error('Job application rate limiter failed:', rateLimitError)
      return respond({ error: 'Application submission is temporarily unavailable.' }, 503)
    }
    if (!withinRateLimit) {
      return respond({ error: 'Too many applications were submitted from this network. Please try again later.' }, 429)
    }

    let form: FormData
    try {
      form = await readLimitedForm(request)
    } catch (formError) {
      return respond({ error: formError instanceof Error ? formError.message : 'Invalid application form.' }, 400)
    }

    const vacancyId = requiredText(form, 'job_vacancy_id', 36)
    if (!uuidPattern.test(vacancyId)) throw new Error('Invalid vacancy.')
    const applicantName = requiredText(form, 'applicant_name', 160)
    const email = requiredText(form, 'email', 254).toLowerCase()
    const mobile = requiredText(form, 'mobile', 30)
    const location = requiredText(form, 'location', 160)
    const experience = requiredText(form, 'experience', 120)
    const qualification = requiredText(form, 'qualification', 160)
    const skills = requiredText(form, 'skills', 3000)
    const coverLetter = optionalText(form, 'cover_letter', 8000)
    const captchaToken = requiredText(form, 'captcha_token', 4096)
    const resume = form.get('resume')

    if (applicantName.length < 2 || !emailPattern.test(email)) throw new Error('Enter a valid name and email address.')
    const mobileDigits = mobile.replace(/\D/g, '')
    if (mobileDigits.length < 7 || mobileDigits.length > 15) throw new Error('Enter a valid mobile number.')

    let captchaValid: boolean
    try {
      captchaValid = await verifyTurnstile(captchaToken, ip, turnstileSecret, allowedHostnames)
    } catch (verificationError) {
      console.error('Turnstile verification request failed:', verificationError)
      return respond({ error: 'Verification is temporarily unavailable. Please try again.' }, 503)
    }
    if (!captchaValid) {
      return respond({ error: 'Verification failed or expired. Please complete the challenge again.' }, 400)
    }

    if (!(resume instanceof File) || !resume.name.toLowerCase().endsWith('.pdf')
      || resume.size < 16 || resume.size > maxResumeBytes) {
      throw new Error('Upload a PDF resume no larger than 5 MB.')
    }

    const resumeBytes = new Uint8Array(await resume.arrayBuffer())
    if (!isPdf(resumeBytes)) throw new Error('The uploaded resume is not a valid PDF document.')

    const resumePath = `incoming/${crypto.randomUUID().toLowerCase()}.pdf`
    if (!resumePathPattern.test(resumePath)) {
      return respond({ error: 'Could not generate a secure resume filename.' }, 500)
    }
    const { error: uploadError } = await admin.storage
      .from(bucket)
      .upload(resumePath, resume, { contentType: 'application/pdf', upsert: false })
    if (uploadError) {
      console.error('Private resume upload failed:', uploadError)
      return respond({ error: 'Resume upload failed. Please try again.' }, 500)
    }

    const { data, error: submissionError } = await admin.rpc('submit_job_application', {
      p_job_vacancy_id: vacancyId,
      p_applicant_name: applicantName,
      p_email: email,
      p_mobile: mobile,
      p_location: location,
      p_experience: experience,
      p_qualification: qualification,
      p_skills: skills,
      p_cover_letter: coverLetter,
      p_resume_path: resumePath,
    })

    if (submissionError) {
      const { error: cleanupError } = await admin.storage.from(bucket).remove([resumePath])
      if (cleanupError) console.error('Failed submission resume cleanup failed:', cleanupError)
      console.error('Job application RPC failed:', submissionError)
      const unavailable = submissionError.message.includes('not accepting applications')
      return respond({
        error: unavailable
          ? 'This vacancy is no longer accepting applications.'
          : 'Your application could not be submitted. Please check the form and try again.',
      }, unavailable ? 409 : 400)
    }

    const result = Array.isArray(data) ? data[0] : data
    if (!result?.application_reference) {
      const { error: cleanupError } = await admin.storage.from(bucket).remove([resumePath])
      if (cleanupError) console.error('Resume cleanup after incomplete submission failed:', cleanupError)
      console.error('Job application RPC returned no application reference.')
      return respond({ error: 'Your application could not be confirmed. Please try again.' }, 500)
    }

    return respond({
      application_id: result.application_id,
      application_reference: result.application_reference,
    }, 201)
  } catch (error) {
    if (error instanceof Error && error.message === 'Client network address is unavailable.') {
      console.error('Job application rate limiting could not identify the client network.')
      return respond({ error: 'Application submission is temporarily unavailable.' }, 503)
    }
    console.error('Job application request failed:', error)
    return respond({
      error: error instanceof Error ? error.message : 'Application submission failed.',
    }, 400)
  }
})
