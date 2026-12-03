import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type, x-job-resume-cleanup-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const bucket = 'job-resumes'
const cleanupAgeMilliseconds = 24 * 60 * 60 * 1000
const pathPattern = /^incoming\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.pdf$/

function respond(body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405)

  const cleanupSecret = Deno.env.get('JOB_RESUME_CLEANUP_SECRET')
  const suppliedSecret = request.headers.get('x-job-resume-cleanup-secret')
  if (!cleanupSecret || !suppliedSecret || suppliedSecret !== cleanupSecret) {
    return respond({ error: 'Unauthorized.' }, 401)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Resume cleanup is missing Supabase server configuration.')
    return respond({ error: 'Resume cleanup is not configured.' }, 503)
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const cutoff = Date.now() - cleanupAgeMilliseconds
  let scanned = 0
  let removed = 0
  let offset = 0
  const pageSize = 500
  const maxPagesPerRun = 10
  const stalePaths: string[] = []

  try {
    for (let page = 0; page < maxPagesPerRun; page += 1) {
      const { data: objects, error: listError } = await admin.storage
        .from(bucket)
        .list('incoming', { limit: pageSize, offset, sortBy: { column: 'created_at', order: 'asc' } })
      if (listError) throw listError
      if (!objects?.length) break
      scanned += objects.length

      const candidatePaths = objects
        .filter((object) => pathPattern.test(`incoming/${object.name}`)
          && object.created_at
          && new Date(object.created_at).getTime() < cutoff)
        .map((object) => `incoming/${object.name}`)
      stalePaths.push(...candidatePaths)

      if (objects.length < pageSize) break
      offset += objects.length
    }

    for (let index = 0; index < stalePaths.length; index += 100) {
      const batch = stalePaths.slice(index, index + 100)
      const { data: linkedApplications, error: lookupError } = await admin
        .from('job_applications')
        .select('resume_path')
        .in('resume_path', batch)
      if (lookupError) throw lookupError
      const linkedPaths = new Set((linkedApplications || []).map((application) => application.resume_path))
      const abandonedPaths = batch.filter((path) => !linkedPaths.has(path))
      if (!abandonedPaths.length) continue

      const { error: removeError } = await admin.storage.from(bucket).remove(abandonedPaths)
      if (removeError) throw removeError
      removed += abandonedPaths.length
    }

    const { error: pruneError } = await admin.rpc('prune_job_application_submission_limits')
    if (pruneError) throw pruneError
    return respond({ scanned, removed }, 200)
  } catch (error) {
    console.error('Abandoned resume cleanup failed:', error)
    return respond({ error: 'Cleanup failed. No further files were processed.' }, 500)
  }
})
