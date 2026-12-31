import { supabase } from './supabase'

// Turns a like, bookmark or follow on or off. Already being in that state
// (a second tab, a double tap) counts as success.
async function setRow(table, row, on) {
  const { error } = on
    ? await supabase.from(table).insert(row)
    : await supabase.from(table).delete().match(row)

  return error && error.code !== '23505' ? error : null
}

export const setLike = (userId, clipId, on) =>
  setRow('clip_likes', { user_id: userId, clip_id: clipId }, on)

export const setBookmark = (userId, clipId, on) =>
  setRow('bookmarks', { user_id: userId, clip_id: clipId }, on)

export const setFollow = (userId, creatorId, on) =>
  setRow('follows', { follower_id: userId, following_id: creatorId }, on)

// One view per clip per visit.
const viewed = new Set()

export function countView(clipId) {
  if (viewed.has(clipId)) return false
  viewed.add(clipId)
  supabase.rpc('add_view', { p_clip: clipId }).then(({ error }) => {
    if (error) console.error('View count error:', error.message)
  })
  return true
}

export function commentError(error) {
  if (error?.code !== '42501') return 'Could not post comment. Try again.'
  // The name of the rule in the database says which one refused it.
  return error.message?.includes('blocked') ? 'You cannot comment here.' : 'This creator has turned comments off.'
}

// Names and pictures for a list of user ids: { [user_id]: profile }
export async function loadPeople(userIds) {
  const ids = [...new Set(userIds.filter(Boolean))]
  if (ids.length === 0) return {}

  const { data } = await supabase
    .from('profiles')
    .select('user_id, username, verified, avatar_url')
    .in('user_id', ids)

  return Object.fromEntries((data || []).map((row) => [row.user_id, row]))
}

export function shareOnWhatsApp(clip) {
  const text = `${clip.title}\n${window.location.origin}/clip/${clip.id}`
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
}
