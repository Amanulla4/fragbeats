// src/pages/Notifications.jsx
import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bell, Flag, HandCoins, Heart, MessageCircle, Shield, Swords, Trophy, UserPlus, WifiOff } from 'lucide-react'
import AlertsPrompt from '../components/AlertsPrompt'
import Avatar from '../components/Avatar'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'
import { timeAgo } from '../lib/format'
import { loadPeople } from '../lib/social'
import { supabase } from '../lib/supabase'

const FILTERS = [
  { name: 'All', empty: 'Upload a clip or follow someone, and activity shows up here.' },
  { name: 'Likes', type: 'like', empty: 'Nobody liked your clips yet.' },
  { name: 'Comments', type: 'comment', empty: 'Nobody wrote to you yet.' },
  { name: 'Follows', type: 'follow', empty: 'Nobody follows you yet.' },
]

const ICONS = { like: Heart, comment: MessageCircle, follow: UserPlus, report: Flag, removed: Shield, winner: Trophy, challenge: Swords, support: HandCoins, thanks: HandCoins, clipcash: HandCoins }

function Notifications() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { clearUnread } = useNotifications()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [filter, setFilter] = useState('All')
  const [people, setPeople] = useState({})

  const [attempt, setAttempt] = useState(0)
  const userId = user.id

  useEffect(() => {
    let active = true

    async function load() {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(100)

      const names = await loadPeople((data || []).map((item) => item.from_user_id))
      if (!active) return

      setPeople(names)
      setNotifications(data || [])
      setError(Boolean(error))
      setLoading(false)
      // The list keeps showing what was new; the badge goes away.
      if (!error) clearUnread()
    }

    load()
    return () => {
      active = false
    }
  }, [userId, clearUnread, attempt])

  function retry() {
    setLoading(true)
    setAttempt((value) => value + 1)
  }

  function openNotification(notification) {
    const username = people[notification.from_user_id]?.username
    if (notification.type === 'report') navigate('/admin')
    else if (['support', 'clipcash'].includes(notification.type)) navigate('/clipcash')
    else if (notification.clip_id) navigate(`/clip/${notification.clip_id}`)
    else if (username) navigate(`/u/${username}`)
  }

  const current = FILTERS.find((item) => item.name === filter)
  const visible = notifications.filter((item) => !current.type || item.type === current.type)

  return (
    <div className="min-h-screen">
      <SEO title="Activity" url="/notifications" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-5">Activity</h1>
        <AlertsPrompt />

        <div className="flex flex-wrap gap-2 mb-5">
          {FILTERS.map((item) => (
            <button
              key={item.name}
              type="button"
              onClick={() => setFilter(item.name)}
              aria-pressed={filter === item.name}
              className="chip"
            >
              {item.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3 animate-pulse" aria-hidden="true">
            {[1, 2, 3, 4].map((item) => <div key={item} className="h-14 rounded-lg bg-card" />)}
          </div>
        ) : error ? (
          <Empty icon={WifiOff} title="Activity could not be loaded" text="Check your connection.">
            <button type="button" onClick={retry} className="btn btn-primary">Try again</button>
          </Empty>
        ) : visible.length === 0 ? (
          <Empty icon={Bell} title="Nothing here yet" text={current.empty}>
            <Link to="/leaderboard" className="btn">Find creators</Link>
          </Empty>
        ) : (
          <ul className="flex flex-col gap-1">
            {visible.map((notification) => {
              const person = people[notification.from_user_id]
              const fromApp = !notification.from_user_id
              const Icon = ICONS[notification.type] || Bell
              return (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(notification)}
                    className={`w-full flex items-center gap-3.5 p-3 rounded-lg text-left hover:bg-raised ${notification.read ? '' : 'bg-card'}`}
                  >
                    <span className="relative">
                      <Avatar url={person?.avatar_url} name={fromApp ? 'FragBeats' : person?.username} className="w-11 h-11 text-lg" />
                      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-raised flex items-center justify-center">
                        <Icon className="w-3 h-3" />
                      </span>
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block break-words">
                        <span className="font-semibold">{fromApp ? 'FragBeats' : person ? `@${person.username}` : 'Someone'}</span>{' '}
                        {notification.message}
                      </span>
                      <span className="block text-muted text-sm">{timeAgo(notification.created_at)}</span>
                    </span>
                    {!notification.read && <span className="w-2.5 h-2.5 rounded-full bg-accent" aria-label="New" role="img" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Notifications
