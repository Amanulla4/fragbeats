import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { refreshPush } from '../lib/push'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

const NotificationContext = createContext()

async function countUnread(userId) {
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false)

  if (error) console.error('Unread count error:', error.message)
  return error ? null : count || 0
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
      .on('postgres_changes', { ...filter, event: 'INSERT' }, refresh)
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

  useEffect(() => {
    if (userId) refreshPush().catch((error) => console.error('Push error:', error))
  }, [userId])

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
