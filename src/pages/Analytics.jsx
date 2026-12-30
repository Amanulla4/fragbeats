// src/pages/Analytics.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3 } from 'lucide-react'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'
import { useAuth } from '../context/AuthContext'
import { formatNum } from '../lib/format'
import { supabase } from '../lib/supabase'

const PERIODS = ['7 days', '30 days', '90 days']

// One bar a day. Hover or tap a bar for its number.
function DayChart({ values, now, unit }) {
  const [active, setActive] = useState(null)
  const max = Math.max(...values)
  const dayOf = (index) =>
    new Date(now - (values.length - 1 - index) * 86400000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  const shown = active ?? values.length - 1

  if (max === 0) return <p className="text-muted py-8">Nothing in this period yet.</p>

  return (
    <div>
      <p className="mb-3" aria-live="polite">
        <span className="font-semibold tabular-nums">{formatNum(values[shown])}</span>{' '}
        <span className="text-muted">{values[shown] === 1 ? unit : `${unit}s`} on {dayOf(shown)}</span>
      </p>
      <div className="flex h-28 border-b border-line" onPointerLeave={() => setActive(null)}>
        {values.map((value, index) => (
          <button
            key={index}
            type="button"
            tabIndex={-1}
            aria-label={`${dayOf(index)}: ${value}`}
            onPointerEnter={() => setActive(index)}
            onClick={() => setActive(index)}
            className={`flex-1 flex items-end ${values.length > 30 ? 'px-px' : 'px-0.5'}`}
          >
            <span
              className="w-full rounded-t-sm bg-accent"
              style={{ height: value ? `${Math.max(3, (value / max) * 100)}%` : 0, opacity: active === null || active === index ? 1 : 0.45 }}
            />
          </button>
        ))}
      </div>
      <div className="flex justify-between text-muted text-sm mt-1.5">
        <span>{dayOf(0)}</span>
        <span>Today</span>
      </div>
    </div>
  )
}

function Analytics() {
  const { user } = useAuth()
  const [period, setPeriod] = useState('7 days')
  const [data, setData] = useState(null)
  const userId = user.id

  useEffect(() => {
    let active = true

    async function load() {
      const [clips, follows] = await Promise.all([
        supabase
          .from('clips')
          .select('id, title, views, likes, thumbnail_url, video_url, created_at, duration')
          .eq('user_id', userId)
          .order('views', { ascending: false }),
        supabase.from('follows').select('created_at').eq('following_id', userId),
      ])
      const { count } = await supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .in('clip_id', (clips.data || []).map((clip) => clip.id))

      if (active) {
        setData({ clips: clips.data || [], follows: follows.data || [], comments: count || 0, now: Date.now() })
      }
    }

    load()
    return () => {
      active = false
    }
  }, [userId])

  const loading = !data
  const clips = data?.clips || []
  const follows = data?.follows || []
  const days = parseInt(period, 10)
  const sum = (key) => clips.reduce((total, clip) => total + (clip[key] || 0), 0)
  const daysAgo = (row) => Math.floor((data.now - new Date(row.created_at).getTime()) / 86400000)

  const topClips = clips.filter((clip) => clip.video_url).slice(0, 5)

  const viewsChart = Array(days).fill(0)
  const followersChart = Array(days).fill(0)

  if (data) {
    clips.forEach((clip) => {
      const age = daysAgo(clip)
      if (age < days) viewsChart[days - 1 - Math.max(0, age)] += clip.views || 0
    })
    // Every day shows how many followers there were in total by then.
    followersChart.forEach((_, index) => {
      followersChart[index] = follows.filter((row) => daysAgo(row) >= days - 1 - index).length
    })
  }

  const totals = [
    ['Views', sum('views')],
    ['Likes', sum('likes')],
    ['Followers', follows.length],
    ['Comments', data?.comments],
  ]

  return (
    <div className="min-h-screen">
      <SEO title="Analytics" url="/analytics" />
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-6">Analytics</h1>

        {loading ? (
          <p className="text-muted">Loading your numbers…</p>
        ) : clips.length === 0 ? (
          <Empty icon={BarChart3} title="No numbers yet" text="Upload a clip to see its views, likes and comments.">
            <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
          </Empty>
        ) : (
          <>
            <dl className="grid grid-cols-2 md:grid-cols-4 border-y border-line py-5 gap-y-5 mb-8">
              {totals.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-4xl mt-1 tabular-nums" style={{ fontStretch: '78%', fontWeight: 700 }}>{formatNum(value)}</dd>
                </div>
              ))}
            </dl>

            <div className="flex gap-2 mb-6">
              {PERIODS.map((name) => (
                <button key={name} type="button" onClick={() => setPeriod(name)} aria-pressed={period === name} className="chip">
                  {name}
                </button>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-10 mb-12">
              <section>
                <h2 className="text-2xl">Followers</h2>
                <p className="text-muted text-sm mb-2">How many you had on each day</p>
                <DayChart key={period} values={followersChart} now={data.now} unit="follower" />
              </section>
              <section>
                <h2 className="text-2xl">Views by upload day</h2>
                <p className="text-muted text-sm mb-2">All views of the clips you uploaded on that day</p>
                <DayChart key={period} values={viewsChart} now={data.now} unit="view" />
              </section>
            </div>

            <h2 className="text-2xl mb-2">Top clips</h2>
            <ol className="divide-y divide-line">
              {topClips.map((clip) => (
                <li key={clip.id}>
                  <Link to={`/clip/${clip.id}`} className="flex items-center gap-4 py-3 hover:text-accent">
                    <span className="w-20 aspect-video rounded overflow-hidden bg-raised flex-shrink-0"><Thumb clip={clip} /></span>
                    <span className="flex-1 min-w-0 font-semibold truncate">{clip.title || 'Untitled clip'}</span>
                    <span className="text-muted text-sm text-right tabular-nums">
                      {formatNum(clip.views)} {clip.views === 1 ? 'view' : 'views'}
                      <br />
                      {formatNum(clip.likes)} {clip.likes === 1 ? 'like' : 'likes'}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Analytics
