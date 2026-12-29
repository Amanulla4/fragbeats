import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import CommentModal from '../components/CommentModal'
import ShareModal from '../components/ShareModal'
import { SkeletonGrid } from '../components/SkeletonCard'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { setLike } from '../lib/social'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'

const GAMES = ['All', 'BGMI', 'Valorant', 'Free Fire', 'COD Mobile', 'GTA V', 'Other']

const gameColors = {
  BGMI: '#00f5ff',
  Valorant: '#bf00ff',
  'Free Fire': '#ff6b35',
  'COD Mobile': '#ff2d55',
  'GTA V': '#ffd700',
  Other: '#00f5ff',
}

function ClipCard({ clip, onLike, liked, onComment, onShare, onClick }) {
  const color = clip.color || gameColors[clip.game] || '#00f5ff'

  return (
    <div
      onClick={onClick}
      className="bg-[#0b1425] border border-cyan-500/10 rounded-lg overflow-hidden cursor-pointer hover:-translate-y-2 transition-all duration-300 hover:border-cyan-400/30 group"
    >
      <div
        className="h-36 flex items-center justify-center relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, #0b1425, ${color}22)`,
          borderBottom: `2px solid ${color}33`,
        }}
      >
        <Thumb clip={clip} className="text-5xl" />

        <div className="absolute w-12 h-12 rounded-full border-2 border-white/20 bg-black/50 flex items-center justify-center text-sm backdrop-blur-sm group-hover:border-cyan-400/60 group-hover:scale-110 transition-all duration-300">
          ▶
        </div>
      </div>

      <div className="p-4">
        <div
          className="font-black text-xs tracking-widest mb-1"
          style={{ fontFamily: 'monospace', color }}
        >
          {clip.game || 'Other'}
        </div>

        <div className="text-white text-sm font-bold mb-1 truncate">
          {clip.title || 'Untitled Clip'}
        </div>

        <div className="text-slate-500 text-xs mb-3 truncate">
          🎵 {clip.music || 'No music'}
        </div>

        <div className="flex justify-between items-center">
          <span className="text-slate-500 text-xs">👁 {clip.views || 0}</span>

          <div className="flex -mr-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onLike(clip)
              }}
              aria-label={liked ? 'Unlike' : 'Like'}
              className={`text-sm px-2 py-2 transition-all duration-200 ${
                liked ? 'text-pink-400' : 'text-slate-500 hover:text-pink-400'
              }`}
            >
              {liked ? '❤️' : '🤍'} {clip.likes || 0}
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onComment(clip)
              }}
              aria-label="Comments"
              className="text-sm px-2 py-2 text-slate-500 hover:text-cyan-400"
            >
              💬
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                onShare(clip)
              }}
              aria-label="Share"
              className="text-sm px-2 py-2 text-slate-500 hover:text-cyan-400"
            >
              🔗
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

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
  const [activeComment, setActiveComment] = useState(null)
  const [activeShare, setActiveShare] = useState(null)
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

    supabase
      .from('clips')
      .select('*')
      .not('video_url', 'is', null)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        if (error) console.error('Explore clips error:', error.message)
        else setClips(data)
        setStatus(error ? 'error' : 'ready')
      })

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
      (clip.music || '').toLowerCase().includes(query)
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
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO
        title="Explore"
        description="Discover the best gaming clips from Indian creators. Filter by BGMI, Valorant, Free Fire and more."
        url="/explore"
      />

      <Navbar />

      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-32 pb-44 md:pb-32">
        <p className="text-cyan-400 text-xs tracking-widest uppercase mb-3">// EXPLORE</p>

        <h1
          className="font-black text-4xl md:text-5xl text-white mb-8"
          style={{ fontFamily: 'monospace' }}
        >
          Find Your Vibe 🎮
        </h1>

        <div className="relative mb-6">
          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">🔍</span>
          <input
            type="text"
            placeholder="Search by game, title or music..."
            value={search}
            onChange={(event) => { setSearch(event.target.value); setVisibleCount(8) }}
            className="w-full border border-cyan-500/20 rounded-lg pl-12 pr-4 py-3 text-sm outline-none focus:border-cyan-400 transition-colors duration-200 placeholder-slate-600"
            style={{ background: 'var(--card)', color: 'var(--text)' }}
          />
        </div>

        <div className="flex gap-3 flex-wrap mb-10">
          {GAMES.map((game) => (
            <button
              key={game}
              type="button"
              onClick={() => handleGameChange(game)}
              className={`px-4 py-2 rounded-lg text-xs font-bold tracking-widest transition-all duration-200 ${
                activeGame === game
                  ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black'
                  : 'bg-[#0b1425] border border-cyan-500/20 text-slate-400 hover:border-cyan-400 hover:text-cyan-400'
              }`}
              style={{ fontFamily: 'monospace' }}
            >
              {game}
            </button>
          ))}
        </div>

        {status === 'ready' && (
          <p className="text-slate-500 text-sm mb-6">
            {filtered.length} {filtered.length === 1 ? 'clip' : 'clips'}
          </p>
        )}

        {status === 'loading' ? (
          <SkeletonGrid count={8} />
        ) : status === 'error' ? (
          <div className="text-center py-20">
            <p className="text-slate-400 mb-4">Could not load clips. Check your connection.</p>
            <button
              type="button"
              onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
              className="text-cyan-400 font-bold px-4 py-2"
            >
              TRY AGAIN
            </button>
          </div>
        ) : filtered.length > 0 ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filtered.slice(0, visibleCount).map((clip) => (
                <ClipCard
                  key={clip.id}
                  clip={clip}
                  liked={Boolean(user) && liked.includes(clip.id)}
                  onLike={toggleLike}
                  onComment={setActiveComment}
                  onShare={setActiveShare}
                  onClick={() => navigate(`/clip/${clip.id}`)}
                />
              ))}
            </div>

            {hasMore && <div ref={loaderRef} className="h-10" />}
          </>
        ) : (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-slate-400 text-lg">No playable clips found</p>
            <p className="text-slate-600 text-sm mt-2">Try a different search or filter</p>
          </div>
        )}
      </div>

      {activeComment && <CommentModal clip={activeComment} onClose={() => setActiveComment(null)} />}
      {activeShare && <ShareModal clip={activeShare} onClose={() => setActiveShare(null)} />}

      <Footer />
    </div>
  )
}

export default Explore
