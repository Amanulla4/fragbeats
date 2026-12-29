import { supabase } from './supabase'

export const USERNAME_HELP = '3–20 characters: letters, numbers and _'

export const cleanUsername = (value) =>
  value.trim().toLowerCase().replace(/\s+/g, '_')

export const isValidUsername = (value) => /^[a-z0-9_]{3,20}$/.test(value)

export async function isUsernameTaken(username) {
  const { data, error } = await supabase
    .from('profiles')
    .select('username')
    .eq('username', username)
    .maybeSingle()

  if (error) throw error
  return Boolean(data)
}

// Returns an error text, or null when saved.
export async function updateProfile(userId, changes) {
  const { data, error } = await supabase
    .from('profiles')
    .update(changes)
    .eq('user_id', userId)
    .select('user_id')

  if (error?.code === '23505') return 'That username is already taken.'
  if (error || data.length === 0) return 'Could not save. Please try again.'
  return null
}

export const storagePath = (url) => {
  const path = url?.split('/object/public/clips/')[1]
  return path ? decodeURIComponent(path) : null
}

export async function removeFiles(urls) {
  const paths = urls.map(storagePath).filter(Boolean)
  if (paths.length > 0) await supabase.storage.from('clips').remove(paths)
}
