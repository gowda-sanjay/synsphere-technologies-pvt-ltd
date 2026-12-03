import { supabase } from './supabase'

export const PARTNER_LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const PARTNER_LOGO_MAX_BYTES = 3 * 1024 * 1024

const PARTNER_LOGO_BUCKET = 'partner-logos'

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Partner information is unavailable.')
  }

  return supabase
}

function throwOnError(error, action) {
  if (error) {
    throw new Error(`${action}: ${error.message || 'Supabase request failed.'}`)
  }
}

export async function fetchPublishedPartners() {
  const client = requireSupabase()
  const { data, error } = await client
    .from('partners')
    .select('id, company_name, logo_path, website_url, category, description, partnership_date')
    .eq('published', true)
    .order('partnership_date', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })

  throwOnError(error, 'Unable to load published partners')
  return data
}

export async function fetchPartnersForAdmin() {
  const client = requireSupabase()
  const { data, error } = await client
    .from('partners')
    .select('*')
    .order('created_at', { ascending: false })

  throwOnError(error, 'Unable to load partner management')
  return data
}

export function getPartnerLogoUrl(logoPath) {
  if (!supabase || !logoPath) return ''
  return supabase.storage.from(PARTNER_LOGO_BUCKET).getPublicUrl(logoPath).data.publicUrl
}

export async function uploadPartnerLogo(file) {
  const client = requireSupabase()

  if (!PARTNER_LOGO_MIME_TYPES.includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP logo.')
  }

  if (file.size === 0 || file.size > PARTNER_LOGO_MAX_BYTES) {
    throw new Error('The logo must be larger than 0 bytes and no larger than 3 MiB.')
  }

  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${crypto.randomUUID()}.${extension}`
  const { data, error } = await client.storage
    .from(PARTNER_LOGO_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type })

  throwOnError(error, 'Unable to upload partner logo')
  return data.path
}

export async function createPartnerRecord(payload) {
  const client = requireSupabase()
  const { data, error } = await client.from('partners').insert(payload).select().single()

  throwOnError(error, 'Unable to create partner')
  return data
}

export async function updatePartnerRecord(id, payload) {
  const client = requireSupabase()
  const { data, error } = await client.from('partners').update(payload).eq('id', id).select().single()

  throwOnError(error, 'Unable to update partner')
  return data
}

export async function deletePartnerRecord(id) {
  const client = requireSupabase()
  const { error } = await client.from('partners').delete().eq('id', id)

  throwOnError(error, 'Unable to delete partner')
}

export async function deletePartnerLogo(logoPath) {
  if (!logoPath) return

  const client = requireSupabase()
  const { error } = await client.storage.from(PARTNER_LOGO_BUCKET).remove([logoPath])

  throwOnError(error, 'Unable to delete partner logo')
}
