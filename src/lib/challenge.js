import { supabase } from './supabase'

// { current, past }. current is null in a week without a challenge.
export async function loadChallenge() {
  const { data, error } = await supabase.rpc('get_challenge')
  if (error) throw error
  return data
}

export function timeLeft(endsAt) {
  const minutes = Math.floor((new Date(endsAt).getTime() - Date.now()) / 60000)
  if (minutes < 1) return 'Ends now'
  if (minutes < 60) return `${minutes} min left`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} left`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} left`
}

// "28 Dec to 3 Jan" for the Monday "2026-12-28"
export function weekLabel(monday) {
  const day = (offset) => {
    const date = new Date(`${monday}T00:00:00Z`)
    date.setUTCDate(date.getUTCDate() + offset)
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  }
  return `${day(0)} to ${day(6)}`
}

export function addWeeks(monday, weeks) {
  const date = new Date(`${monday}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + weeks * 7)
  return date.toISOString().slice(0, 10)
}
