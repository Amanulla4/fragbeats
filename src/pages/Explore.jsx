// src/pages/Explore.jsx
import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Search, WifiOff } from 'lucide-react'
import ChallengeBanner from '../components/ChallengeBanner'
import ClipCard, { ClipGridSkeleton } from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { GAMES } from '../lib/games'
import { loadPeople, setLike } from '../lib/social'
import { supabase } from '../lib/supabase'

function Explore() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const loaderRef = useRef(null)

  const gameFromUrl = searchParams.get('game')
  const activeGame = GAMES.includes(gameFromUrl) ? gameFromUrl : 'All'

  const [search, setSearch] = useState('')
  const [liked, setLiked] = useState([])
  const [people, setPeople] = useState({})
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  const [visibleCount, setVisibleCount] = useState(8)
  const [clips, setClips] = useState([])
  const userId = user?.id

  function handleGameChange(game) {
    setVisibleCount(8)
    setSearchParams(game === 'All' ? {} : { game })
  }

  useEffect(() => {
    let active = true

    async function load() {
      const { data, error } = await supabase
        .from('clips')
        .select('*')
        .not('video_url', 'is', null)
        .order('created_at', { ascending: false })
      const names = await loadPeople((data || []).map((clip) => clip.user_id))
      if (!active) return

      if (error) console.error('Explore clips error:', error.message)
      setPeople(names)
      setClips(data || [])
      setStatus(error ? 'error' : 'ready')
    }

    load()
    return () => {
      active = false
    }
  }, [attempt])

  useEffect(() => {
    if (!userId) return undefined
    let active = true

    supabase
      .from('clip_likes')
      .select('clip_id')
      .eq('user_id', userId)
      .then(({ data }) => {
        if (active && data) setLiked(data.map((item) => item.clip_id))
      })

    return () => {
      active = false
    }
  }, [userId])

  async function toggleLike(clip) {
    if (!user) {
      navigate('/auth', { state: { from: '/explore' } })
      return
    }

    const on = !liked.includes(clip.id)
    const show = (value) => {
      setLiked((prev) => (value ? [...prev, clip.id] : prev.filter((id) => id !== clip.id)))
      setClips((prev) =>
        prev.map((item) =>
          item.id === clip.id ? { ...item, likes: Math.max(0, (item.likes || 0) + (value ? 1 : -1)) } : item
        )
      )
    }

    show(on)
    if (await setLike(user.id, clip.id, on)) {
      show(!on)
      toast.error(on ? 'Could not like clip. Try again.' : 'Could not unlike. Try again.')
    }
  }

  const filtered = clips.filter((clip) => {
    const query = search.trim().toLowerCase()
    const matchGame = activeGame === 'All' || clip.game === activeGame
    const matchSearch =
      !query ||
      (clip.title || '').toLowerCase().includes(query) ||
      (clip.game || '').toLowerCase().includes(query) ||
      (clip.music || '').toLowerCase().includes(query) ||
      (people[clip.user_id]?.username || '').includes(query)
    return matchGame && matchSearch
  })

  const hasMore = visibleCount < filtered.length

  useEffect(() => {
    if (!hasMore) return undefined

    const observer = new IntersectionObserver(
      (entries) => entries[0].isIntersecting && setVisibleCount((count) => count + 8),
      { rootMargin: '300px' }
    )
    observer.observe(loaderRef.current)

    return () => observer.disconnect()
  }, [hasMore, visibleCount])

  return (
    <div className="min-h-screen">
      <SEO
        title="Explore"
        description="Discover the best gaming clips from Indian creators. Filter by BGMI, Valorant, Free Fire and more."
        url="/explore"
      />
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-5">Explore</h1>
        <ChallengeBanner className="mb-5 max-w-xl" />

        <div className="relative mb-4 max-w-xl">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" aria-hidden="true" />
          <input
            type="search"
            placeholder="Title, game, beat or creator"
            aria-label="Filter clips"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setVisibleCount(8) }}
            className="field !pl-11"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 mb-8">
          {['All', ...GAMES].map((game) => (
            <button
              key={game}
              type="button"
              onClick={() => handleGameChange(game)}
              aria-pressed={activeGame === game}
              className="chip"
            >
              {game}
            </button>
          ))}
        </div>

        {status === 'loading' ? (
          <ClipGridSkeleton count={8} />
        ) : status === 'error' ? (
          <Empty icon={WifiOff} title="Clips could not be loaded" text="Check your connection.">
            <button
              type="button"
              onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
              className="btn btn-primary"
            >
              Try again
            </button>
          </Empty>
        ) : filtered.length > 0 ? (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-6">
              {filtered.slice(0, visibleCount).map((clip) => (
                <ClipCard
                  key={clip.id}
                  clip={clip}
                  creator={people[clip.user_id]}
                  liked={Boolean(user) && liked.includes(clip.id)}
                  onLike={toggleLike}
                />
              ))}
            </div>
            {hasMore && <div ref={loaderRef} className="h-10" />}
          </>
        ) : (
          <Empty icon={Search} title="No clips found" text="Try another word or another game." />
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Explore
