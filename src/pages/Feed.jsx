// src/pages/Feed.jsx
import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useClipBeat } from '../context/MusicContext'
import { countView, setBookmark, setFollow, setLike } from '../lib/social'
import Avatar from '../components/Avatar'
import SEO from '../components/SEO'

const PAGE_SIZE = 100

async function loadFeed(userId) {
  const { data: clips, error } = await supabase
    .from('clips')
    .select('*')
    .not('video_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)

  if (error) throw error

  const creatorIds = [...new Set(clips.map((clip) => clip.user_id).filter(Boolean))]
  const mine = (table, column, owner) =>
    userId ? supabase.from(table).select(column).eq(owner, userId) : { data: [] }

  const [profiles, likes, follows, bookmarks] = await Promise.all([
    supabase.from('profiles').select('user_id, username, verified, avatar_url').in('user_id', creatorIds),
    mine('clip_likes', 'clip_id', 'user_id'),
    mine('follows', 'following_id', 'follower_id'),
    mine('bookmarks', 'clip_id', 'user_id'),
  ])

  const asMap = (rows, key) => Object.fromEntries((rows || []).map((row) => [row[key], true]))

  return {
    clips,
    creators: Object.fromEntries((profiles.data || []).map((row) => [row.user_id, row])),
    likes: asMap(likes.data, 'clip_id'),
    following: asMap(follows.data, 'following_id'),
    bookmarks: asMap(bookmarks.data, 'clip_id'),
  }
}

function Feed() {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const toast = useToast()
  const userId = user?.id

  const [clips, setClips] = useState([])
  const [creators, setCreators] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  const [soundOn, setSoundOn] = useState(false)
  const [paused, setPaused] = useState(false)
  const [broken, setBroken] = useState({})
  const [likes, setLikes] = useState({})
  const [following, setFollowing] = useState({})
  const [bookmarks, setBookmarks] = useState({})
  const [heartClip, setHeartClip] = useState(null)

  const tapTimerRef = useRef(null)
  const videoRefs = useRef({})

  const currentClip = clips[currentIndex]
  const syncBeat = useClipBeat(currentClip?.music)

  useEffect(() => {
    if (authLoading) return undefined
    let active = true

    loadFeed(userId)
      .then((feed) => {
        if (!active) return
        setClips(feed.clips)
        setCreators(feed.creators)
        setLikes(feed.likes)
        setFollowing(feed.following)
        setBookmarks(feed.bookmarks)
        setStatus('ready')
      })
      .catch((error) => {
        console.error('Feed error:', error.message)
        if (active) setStatus('error')
      })

    return () => {
      active = false
    }
  }, [userId, authLoading, attempt])

  // Plays the clip on screen and stops the others.
  useEffect(() => {
    Object.entries(videoRefs.current).forEach(([index, video]) => {
      if (!video) return
      video.muted = !soundOn
      if (Number(index) !== currentIndex) {
        video.pause()
        if (video.currentTime > 0) video.currentTime = 0
      } else if (paused) {
        video.pause()
      } else {
        video.play().catch(() => {})
      }
    })
  }, [currentIndex, soundOn, paused, clips])

  const currentClipId = currentClip?.id

  useEffect(() => {
    if (!currentClipId || !countView(currentClipId)) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- shows the view just counted
    setClips((prev) =>
      prev.map((item) => (item.id === currentClipId ? { ...item, views: (item.views || 0) + 1 } : item))
    )
  }, [currentClipId])

  useEffect(() => () => clearTimeout(tapTimerRef.current), [])

  function handleScroll(event) {
    const { scrollTop, clientHeight } = event.currentTarget
    const index = Math.round(scrollTop / clientHeight)
    if (index === currentIndex) return
    setCurrentIndex(index)
    setPaused(false)
  }

  // One tap pauses, two taps like.
  function handleTap(clip) {
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current)
      tapTimerRef.current = null
      if (!likes[clip.id]) handleLike(clip)
      setHeartClip(clip.id)
      setTimeout(() => setHeartClip(null), 700)
      return
    }

    tapTimerRef.current = setTimeout(() => {
      tapTimerRef.current = null
      setPaused((value) => !value)
    }, 260)
  }

  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/explore')
  }

  function toggleSound() {
    const next = !soundOn
    setSoundOn(next)

    // Phones only allow sound from inside the tap itself.
    const video = videoRefs.current[currentIndex]
    if (video) {
      video.muted = !next
      video.volume = 1
      if (!paused) video.play().catch(() => {})
      syncBeat(video)
    }
  }

  async function handleLike(clip) {
    if (!user) { navigate('/auth', { state: { from: '/feed' } }); return }

    const on = !likes[clip.id]
    const show = (value) => {
      setLikes((prev) => ({ ...prev, [clip.id]: value }))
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

  async function handleBookmark(clip) {
    if (!user) { navigate('/auth', { state: { from: '/feed' } }); return }

    const on = !bookmarks[clip.id]
    setBookmarks((prev) => ({ ...prev, [clip.id]: on }))

    if (await setBookmark(user.id, clip.id, on)) {
      setBookmarks((prev) => ({ ...prev, [clip.id]: !on }))
      toast.error(on ? 'Could not save clip.' : 'Could not remove bookmark.')
      return
    }

    if (on) toast.success('Saved to your collection', { icon: '🔖' })
    else toast.show('Removed from saved', { icon: '🗑️' })
  }

  function handleWhatsAppShare(clip) {
    const url = `${window.location.origin}/clip/${clip.id}`
    const text = `Check out this frag on FragBeats!\n"${clip.title}" - ${clip.game}\n${url}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  async function handleFollow(clip) {
    if (!user) { navigate('/auth', { state: { from: '/feed' } }); return }

    const on = !following[clip.user_id]
    setFollowing((prev) => ({ ...prev, [clip.user_id]: on }))

    if (await setFollow(user.id, clip.user_id, on)) {
      setFollowing((prev) => ({ ...prev, [clip.user_id]: !on }))
      toast.error(on ? 'Could not follow. Try again.' : 'Could not unfollow. Try again.')
      return
    }

    if (on) toast.success(`Following @${getUsername(clip.user_id)}`)
  }

  const getUsername = (id) => creators[id]?.username || 'creator'

  function handleCreatorClick(clip) {
    const username = creators[clip.user_id]?.username
    if (username) navigate(`/u/${username}`)
  }

  const gameColors = {
    BGMI: '#00f5ff',
    Valorant: '#bf00ff',
    'Free Fire': '#ff6b35',
    'COD Mobile': '#ff2d55',
    'GTA V': '#ffd700',
    Other: '#00f5ff',
  }

  if (status === 'loading') {
    return (
      <div className="keep-dark fixed inset-0 bg-black flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4 animate-bounce">🎮</div>
          <p className="text-cyan-400 text-xs tracking-widest animate-pulse" style={{ fontFamily: 'monospace' }}>
            LOADING FRAGS...
          </p>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="keep-dark fixed inset-0 bg-black flex flex-col items-center justify-center gap-4 text-center px-8">
        <p className="text-white text-sm">Could not load the feed. Check your connection.</p>
        <button
          type="button"
          onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
          className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-6 py-3 rounded-lg font-black text-sm tracking-widest"
          style={{ fontFamily: 'monospace' }}
        >
          TRY AGAIN
        </button>
      </div>
    )
  }

  return (
    <div className="keep-dark fixed inset-0 bg-black overflow-hidden">
      <SEO
        title="Feed"
        description="Scroll through the latest gaming frags on FragBeats."
        url="/feed"
      />

      <div
        className="absolute top-0 left-0 right-0 z-50 flex items-center justify-between px-4 pt-4 pb-2"
        style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0.8), transparent)' }}
      >
        <button onClick={goBack} aria-label="Back" className="text-white text-xl w-11 h-11 flex items-center justify-center">
          ←
        </button>
        <div className="font-black text-white tracking-widest text-sm" style={{ fontFamily: 'monospace' }}>
          FRAGBEATS
        </div>
        <button onClick={() => navigate('/explore')} className="text-cyan-400 text-xs tracking-widest" style={{ fontFamily: 'monospace' }}>
          EXPLORE
        </button>
      </div>

      <button
        type="button"
        onClick={toggleSound}
        className="absolute top-16 right-4 z-50 px-3 py-2 rounded-full bg-black/60 border border-white/20 text-white text-xs font-bold backdrop-blur-sm"
        style={{ fontFamily: 'monospace' }}
      >
        {soundOn ? '🔊 SOUND ON' : '🔇 MUTED'}
      </button>

      <div onScroll={handleScroll} className="h-full overflow-y-scroll" style={{ scrollSnapType: 'y mandatory' }}>
        {clips.length === 0 && (
          <div className="flex items-center justify-center px-8 text-center" style={{ height: '100dvh', background: '#040810' }}>
            <div>
              <div className="text-5xl mb-4">🎮</div>
              <p className="text-cyan-400 font-black text-xl tracking-widest mb-2" style={{ fontFamily: 'monospace' }}>
                NO VIDEO CLIPS YET
              </p>
              <p className="text-slate-500 text-sm mb-6">Upload the first playable frag.</p>
              <button
                onClick={() => navigate('/upload')}
                className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-6 py-3 rounded-lg font-black text-sm tracking-widest hover:brightness-110 transition-all"
                style={{ fontFamily: 'monospace' }}
              >
                + UPLOAD YOUR FRAG
              </button>
            </div>
          </div>
        )}

        {clips.map((clip, index) => (
          <div key={clip.id} className="relative w-full flex items-center justify-center" style={{ height: '100dvh', scrollSnapAlign: 'start', background: '#000' }}>
            <div className="w-full h-full" onClick={() => handleTap(clip)}>
              {broken[clip.id] ? (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">
                  This video could not be played.
                </div>
              ) : (
                <video
                  ref={(el) => { videoRefs.current[index] = el }}
                  src={clip.video_url}
                  poster={clip.thumbnail_url || undefined}
                  loop
                  muted
                  playsInline
                  preload={Math.abs(index - currentIndex) <= 1 ? 'auto' : 'none'}
                  className="w-full h-full object-contain"
                  onPlay={(event) => index === currentIndex && syncBeat(event.currentTarget)}
                  onPause={(event) => index === currentIndex && syncBeat(event.currentTarget)}
                  onError={() => setBroken((prev) => ({ ...prev, [clip.id]: true }))}
                />
              )}
            </div>

            {paused && index === currentIndex && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="w-20 h-20 rounded-full bg-black/60 text-white text-3xl flex items-center justify-center">▶</div>
              </div>
            )}

            {heartClip === clip.id && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div className="text-8xl animate-ping" style={{ animationDuration: '0.6s' }}>❤️</div>
              </div>
            )}

            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: 'linear-gradient(to top, rgba(0,0,0,0.85) 0%, transparent 50%, rgba(0,0,0,0.3) 100%)' }}
            />

            <div className="absolute bottom-0 left-0 right-16 p-5 pointer-events-none">
              <div
                className="inline-block px-2 py-1 rounded text-xs font-black tracking-widest mb-2"
                style={{
                  background: `${gameColors[clip.game] || '#00f5ff'}33`,
                  color: gameColors[clip.game] || '#00f5ff',
                  fontFamily: 'monospace',
                }}
              >
                {clip.game}
              </div>

              <h2 className="text-white font-black text-xl mb-1 leading-tight" style={{ fontFamily: 'monospace' }}>
                {clip.title}
              </h2>

              <div className="flex items-center gap-2">
                <button
                  className="flex items-center gap-2 pointer-events-auto active:opacity-70 transition-opacity"
                  onClick={() => handleCreatorClick(clip)}
                >
                  <Avatar url={creators[clip.user_id]?.avatar_url} name={getUsername(clip.user_id)} className="w-8 h-8 text-xs" />
                  <span className="text-white text-sm font-bold">@{getUsername(clip.user_id)}</span>
                  {creators[clip.user_id]?.verified && <span className="text-sm" title="Verified Creator">✅</span>}
                </button>

                {clip.user_id && userId !== clip.user_id && (
                  <button
                    onClick={() => handleFollow(clip)}
                    className={`ml-1 px-3 py-1 rounded text-xs font-black tracking-widest pointer-events-auto transition-all duration-200 ${
                      following[clip.user_id]
                        ? 'border border-white/30 text-white/70'
                        : 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black'
                    }`}
                    style={{ fontFamily: 'monospace' }}
                  >
                    {following[clip.user_id] ? 'Following' : '+ Follow'}
                  </button>
                )}
              </div>

              {clip.music && (
                <div className="flex items-center gap-2 mt-2">
                  <span className="text-lg">🎵</span>
                  <span className="text-white/70 text-xs">{clip.music}</span>
                </div>
              )}

              <p className="text-white/60 text-xs mt-2">
                Tap to pause · double tap to like{index === 0 && ' · swipe up for more'}
              </p>
            </div>

            <div className="absolute right-3 bottom-24 flex flex-col items-center gap-5">
              <button onClick={() => handleLike(clip)} aria-label={likes[clip.id] ? 'Unlike' : 'Like'} className="flex flex-col items-center gap-1 group">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl transition-all duration-200 ${
                    likes[clip.id] ? 'scale-110' : 'group-hover:scale-110'
                  }`}
                  style={{ background: likes[clip.id] ? 'rgba(255,107,157,0.2)' : 'rgba(255,255,255,0.1)' }}
                >
                  {likes[clip.id] ? '❤️' : '🤍'}
                </div>
                <span className="text-white text-xs font-bold">
                  {clip.likes > 999 ? `${(clip.likes / 1000).toFixed(1)}K` : clip.likes || 0}
                </span>
              </button>

              <button onClick={() => navigate(`/clip/${clip.id}`)} className="flex flex-col items-center gap-1 group">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl group-hover:scale-110 transition-all duration-200" style={{ background: 'rgba(255,255,255,0.1)' }}>
                  💬
                </div>
                <span className="text-white text-xs font-bold">View</span>
              </button>

              <button onClick={() => handleBookmark(clip)} className="flex flex-col items-center gap-1 group">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center text-2xl transition-all duration-200 group-hover:scale-110`}
                  style={{ background: bookmarks[clip.id] ? 'rgba(251,191,36,0.2)' : 'rgba(255,255,255,0.1)' }}
                >
                  {bookmarks[clip.id] ? '🔖' : '📌'}
                </div>
                <span className="text-white text-xs font-bold">Save</span>
              </button>

              <button onClick={() => handleWhatsAppShare(clip)} className="flex flex-col items-center gap-1 group">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl group-hover:scale-110 transition-all duration-200" style={{ background: 'rgba(37,211,102,0.15)' }}>
                  📤
                </div>
                <span className="text-white text-xs font-bold">Share</span>
              </button>

              <div className="flex flex-col items-center gap-1">
                <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl" style={{ background: 'rgba(255,255,255,0.1)' }}>
                  👁
                </div>
                <span className="text-white text-xs font-bold">
                  {clip.views > 999 ? `${(clip.views / 1000).toFixed(1)}K` : clip.views || 0}
                </span>
              </div>
            </div>
          </div>
        ))}

        {clips.length > 0 && (
          <div className="flex items-center justify-center" style={{ height: '100dvh', background: '#040810' }}>
            <div className="text-center">
              <div className="text-5xl mb-4">🎮</div>
              <p className="text-cyan-400 font-black text-xl tracking-widest mb-2" style={{ fontFamily: 'monospace' }}>
                YOU'RE ALL CAUGHT UP
              </p>
              <p className="text-slate-500 text-sm mb-6">You've seen all the frags!</p>
              <button
                onClick={() => navigate('/upload')}
                className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-6 py-3 rounded-lg font-black text-sm tracking-widest hover:brightness-110 transition-all"
                style={{ fontFamily: 'monospace' }}
              >
                + UPLOAD YOUR FRAG
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Feed
