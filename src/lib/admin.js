import { removeFiles } from './profile'
import { supabase } from './supabase'

export const REMOVE_REASONS = [
  'Not a gaming clip',
  'Hate speech or harassment',
  'Sexual content',
  'Real violence',
  'Spam or repeated content',
  'Not your own clip',
]

// The database checks again that the caller is an admin.
export async function removeClip(clipId, reason) {
  const { data, error } = await supabase.rpc('admin_remove_clip', { p_clip: clipId, p_reason: reason })
  if (error) return error
  await removeFiles(data)
  return null
}
