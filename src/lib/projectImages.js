import { supabase } from './supabase'

export const PROJECT_IMAGE_BUCKET = 'project-images'
export const PROJECT_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp']
export const PROJECT_IMAGE_MAX_BYTES = 5 * 1024 * 1024

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured. Project images cannot be uploaded.')
  }

  return supabase
}

export function validateProjectImage(file) {
  if (!file || !PROJECT_IMAGE_MIME_TYPES.includes(file.type)) {
    throw new Error('Choose a PNG, JPEG, or WebP image.')
  }

  if (file.size === 0 || file.size > PROJECT_IMAGE_MAX_BYTES) {
    throw new Error('The image must be larger than 0 bytes and no larger than 5 MB.')
  }
}

export async function uploadProjectImage(file) {
  const client = requireSupabase()
  validateProjectImage(file)

  const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
  const path = `${crypto.randomUUID()}.${extension}`
  const { data, error } = await client.storage
    .from(PROJECT_IMAGE_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type })

  if (error) {
    throw new Error(`Unable to upload project image: ${error.message || 'Storage request failed.'}`)
  }

  const publicUrl = client.storage.from(PROJECT_IMAGE_BUCKET).getPublicUrl(data.path).data.publicUrl
  if (!publicUrl) {
    throw new Error('The project image uploaded, but its public URL could not be generated.')
  }

  return { path: data.path, publicUrl }
}

export function getManagedProjectImagePath(publicUrl) {
  if (!publicUrl || !supabase) return null

  const marker = '__project_image_path__'
  let expectedUrl
  let candidateUrl
  try {
    expectedUrl = new URL(supabase.storage.from(PROJECT_IMAGE_BUCKET).getPublicUrl(marker).data.publicUrl)
    candidateUrl = new URL(publicUrl)
  } catch {
    return null
  }

  const expectedPathPrefix = expectedUrl.pathname.slice(0, -marker.length)
  if (candidateUrl.origin !== expectedUrl.origin || !candidateUrl.pathname.startsWith(expectedPathPrefix)) {
    return null
  }

  let path
  try {
    path = decodeURIComponent(candidateUrl.pathname.slice(expectedPathPrefix.length))
  } catch {
    return null
  }

  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$/i.test(path)
    ? path
    : null
}

export async function removeProjectImage(path) {
  if (!path) return

  const client = requireSupabase()
  const { error } = await client.storage.from(PROJECT_IMAGE_BUCKET).remove([path])

  if (error) {
    throw new Error(`Unable to clean up uploaded project image: ${error.message || 'Storage request failed.'}`)
  }
}
