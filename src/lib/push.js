import { supabase } from './supabase'

// Remembers that the player turned alerts off here, although the browser still
// allows them.
const OFF = 'fragbeats-alerts-off'

const remember = (off) => {
  try {
    if (off) localStorage.setItem(OFF, '1')
    else localStorage.removeItem(OFF)
  } catch {
    // Private mode: nothing to remember.
  }
}

const isOff = () => {
  try {
    return localStorage.getItem(OFF) === '1'
  } catch {
    return false
  }
}

// 'ready', 'blocked', 'needs-install' (iPhone in the browser) or 'unsupported'
export function pushSupport() {
  if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window) {
    return Notification.permission === 'denied' ? 'blocked' : 'ready'
  }
  return /iPhone|iPad/.test(navigator.userAgent) ? 'needs-install' : 'unsupported'
}

export const isPushOn = () => pushSupport() === 'ready' && Notification.permission === 'granted' && !isOff()

const toBytes = (base64) =>
  Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0))

async function saveDevice() {
  const registration = await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()

  if (!subscription) {
    const { data: key, error } = await supabase.rpc('get_push_key')
    if (error || !key) throw error || new Error('No push key yet')
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toBytes(key),
    })
  }

  const { endpoint, keys } = subscription.toJSON()
  const { error } = await supabase.rpc('save_push_device', {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
  })
  if (error) throw error
}

// Must run inside a tap. Returns false when the player does not allow alerts.
export async function turnOnPush() {
  if ((await Notification.requestPermission()) !== 'granted') return false
  await saveDevice()
  remember(false)
  return true
}

async function dropDevice() {
  const registration = await navigator.serviceWorker?.getRegistration()
  const subscription = await registration?.pushManager?.getSubscription()
  if (!subscription) return
  await supabase.rpc('remove_push_device', { p_endpoint: subscription.endpoint })
  await subscription.unsubscribe()
}

export async function turnOffPush() {
  remember(true)
  await dropDevice()
}

// When the app opens: the address of a phone can change, and another player
// may have logged in on it.
export async function refreshPush() {
  if (isPushOn()) await saveDevice()
}

// Before logging out, so the next player does not get these alerts.
// Never keeps anyone waiting for long.
export const releasePush = () =>
  Promise.race([dropDevice().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 3000))])
