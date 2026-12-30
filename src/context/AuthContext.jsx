// src/context/AuthContext.jsx
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { releasePush } from '../lib/push'
import { supabase } from '../lib/supabase'

const AuthContext = createContext()

const PROFILE_COLUMNS =
  'username, avatar_url, bio, verified, notify_likes, notify_comments, notify_follows, allow_comments'

export function AuthProvider({ children }) {
  // undefined = not known yet, null = signed out
  const [user, setUser] = useState(undefined)
  const [result, setResult] = useState(null)
  const [adminId, setAdminId] = useState(null)

  useEffect(() => {
    // Also fires once at the start with the saved session. No Supabase calls
    // in here: they would wait for this callback and hang.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user ?? null
      setUser((current) => (current && current.id === next?.id ? current : next))
    })

    return () => data.subscription.unsubscribe()
  }, [])

  const loadProfile = useCallback(async (userId) => {
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('user_id', userId)
      .maybeSingle()

    if (error) console.error('Profile error:', error.message)

    // Keep a profile we already have when a refresh fails.
    setResult((current) =>
      error && current?.userId === userId && current.profile
        ? current
        : { userId, profile: data || null, failed: Boolean(error) }
    )
  }, [])

  const userId = user?.id

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sets state after the request
    if (userId) loadProfile(userId)
  }, [userId, loadProfile])

  // Only decides what to show. The database checks every admin action itself.
  useEffect(() => {
    if (!userId) return
    supabase.rpc('is_admin').then(({ data }) => setAdminId(data ? userId : null))
  }, [userId])

  const refreshProfile = useCallback(
    (id) => {
      const target = typeof id === 'string' ? id : userId
      return target ? loadProfile(target) : undefined
    },
    [userId, loadProfile]
  )

  const signOut = useCallback(async () => {
    await releasePush()
    await supabase.auth.signOut({ scope: 'local' })
    setUser(null)
  }, [])

  const known = Boolean(userId) && result?.userId === userId

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        loading: user === undefined,
        profile: known ? result.profile : null,
        profileLoading: Boolean(userId) && !known,
        isAdmin: Boolean(userId) && adminId === userId,
        profileFailed: known && result.failed,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
