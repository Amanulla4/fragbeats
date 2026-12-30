import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const NotificationContext = createContext()

const TYPE_ICON = { like: '❤️', comment: '💬', follow: '👤', report: '🚩', removed: '🛡️', winner: '🏆' }

async function countUnread(userId) {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false)

  if (error) console.error('Unread count error:', error.message)
  return error ? null : count || 0
}

// Only when the player allowed it in Settings. Goes through the service
// worker, because Android does not allow "new Notification" on a page.
async function showOnDevice(notification) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return

  // Messages from FragBeats itself have no sender.
  const { data } = notification.from_user_id
    ? await supabase.from('profiles').select('username').eq('user_id', notification.from_user_id).maybeSingle()
    : { data: null }
  const sender = data ? `@${data.username} ` : notification.from_user_id ? 'Someone ' : ''

  const registration = await navigator.serviceWorker?.getRegistration()
  await registration?.showNotification(`FragBeats ${TYPE_ICON[notification.type] || '🔔'}`, {
    body: sender + notification.message,
    icon: '/icon-192.png',
    tag: `fragbeats-${notification.id}`,
    data: { url: notification.type === 'report' ? '/admin' : notification.clip_id ? `/clip/${notification.clip_id}` : '/notifications' },
  })
}

export function NotificationProvider({ children }) {
  const { user } = useAuth()
  const userId = user?.id
  const [unread, setUnread] = useState({ userId: null, count: 0 })

  const refresh = useCallback(async () => {
    if (!userId) return
    const count = await countUnread(userId)
    if (count !== null) setUnread({ userId, count })
  }, [userId])

  useEffect(() => {
    if (!userId) return undefined

    const filter = { schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', { ...filter, event: 'INSERT' }, (payload) => {
        refresh()
        showOnDevice(payload.new).catch(() => {})
      })
      .on('postgres_changes', { ...filter, event: 'UPDATE' }, refresh)
      .subscribe()

    // Phones cut the live connection in the background, so count again on return.
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sets state after the request
    refresh()

    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [userId, refresh])

  const clearUnread = useCallback(async () => {
    if (!userId) return
    setUnread({ userId, count: 0 })

    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', userId)
      .eq('read', false)

    if (error) refresh()
  }, [userId, refresh])

  const unreadCount = unread.userId === userId ? unread.count : 0

  return (
    <NotificationContext.Provider value={{ unreadCount, clearUnread }}>
      {children}
    </NotificationContext.Provider>
  )
}

export function useNotifications() {
  return useContext(NotificationContext)
}
