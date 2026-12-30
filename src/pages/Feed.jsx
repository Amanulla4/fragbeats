// src/pages/Feed.jsx
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bookmark, Check, Clapperboard, Heart, MessageCircle, Music, Play, Share2, Volume2, VolumeX, WifiOff,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { formatNum } from '../lib/format'
import { countView, loadPeople, setBookmark, setFollow, setLike, shareOnWhatsApp } from '../lib/social'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useClipBeat } from '../context/MusicContext'
import Avatar from '../components/Avatar'
import Comments from '../components/Comments'
import Empty from '../components/Empty'
import Modal from '../components/Modal'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Verified from '../components/Verified'

const PAGE_SIZE = 100

async function loadFeed(userId) {
  const { data: clips, error } = await supabase
    .from('clips')
    .select('*, comments(count)')
    .not('video_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)

  if (error) throw error

  const mine = (table, column, owner) =>
    userId ? supabase.from(table).select(column).eq(owner, userId) : { data: [] }

  const [people, likes, follows, bookmarks] = await Promise.all([
    loadPeople(clips.map((clip) => clip.user_id)),
    mine('clip_likes', 'clip_id', 'user_id'),
    mine('follows', 'following_id', 'follower_id'),
    mine('bookmarks', 'clip_id', 'user_id'),
  ])

  const asMap = (rows, key) => Object.fromEntries((rows || []).map((row) => [row[key], true]))

  return {
    clips: clips.map(({ comments, ...clip }) => ({ ...clip, comments: comments?.[0]?.count || 0 })),
    creators: people,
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
  const [sheetOpen, setSheetOpen] = useState(false)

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

    if (on) toast.success('Saved to your profile')
    else toast.show('Removed from saved')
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

  function setCommentCount(clipId, count) {
    setClips((prev) => prev.map((item) => (item.id === clipId ? { ...item, comments: count } : item)))
  }

  function openComments() {
    // The panel is already beside the video on a computer.
    const input = document.querySelector('#feed-comments input')
    if (input?.offsetParent) input.focus()
    else setSheetOpen(true)
  }

  const getUsername = (id) => creators[id]?.username || 'creator'

  if (status !== 'ready' || clips.length === 0) {
    return (
      <div className="keep-dark min-h-screen bg-canvas flex items-center justify-center">
        <SEO title="Feed" url="/feed" />
        <Navbar />
        {status === 'loading' && <p className="text-muted">Loading clips…</p>}
        {status === 'error' && (
          <Empty icon={WifiOff} title="The feed could not be loaded" text="Check your connection.">
            <button
              type="button"
              onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
              className="btn btn-primary"
            >
              Try again
            </button>
          </Empty>
        )}
        {status === 'ready' && (
          <Empty icon={Clapperboard} title="No clips yet" text="Upload the first one.">
            <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
          </Empty>
        )}
      </div>
    )
  }

  const action = 'flex flex-col items-center gap-0.5 min-w-12 text-sm font-medium text-white'
  const round = 'w-12 h-12 rounded-full bg-black/45 lg:bg-raised flex items-center justify-center'

  return (
    <div className="keep-dark fixed inset-0 bg-canvas md:pt-16 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <SEO title="Feed" description="Watch the latest gaming clips on FragBeats." url="/feed" />
      <Navbar bottomOnly />

      <div className="h-full lg:grid lg:grid-cols-[1fr_24rem]">
        <div className="relative h-full min-h-0">
          <div onScroll={handleScroll} className="no-scrollbar h-full overflow-y-scroll snap-y snap-mandatory">
            {clips.map((clip, index) => {
              const creator = creators[clip.user_id]
              const near = Math.abs(index - currentIndex) <= 1

              return (
                <div key={clip.id} className="relative h-full snap-start snap-always lg:py-5 flex justify-center">
                  <div
                    className="relative h-full w-full lg:w-[min(100%-9rem,56rem)] lg:rounded-xl overflow-hidden bg-black"
                    onClick={() => handleTap(clip)}
                  >
                    {broken[clip.id] ? (
                      <div className="w-full h-full flex items-center justify-center text-muted">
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
                        preload={near ? 'auto' : 'none'}
                        className="w-full h-full object-contain"
                        onPlay={(event) => index === currentIndex && syncBeat(event.currentTarget)}
                        onPause={(event) => index === currentIndex && syncBeat(event.currentTarget)}
                        onError={() => setBroken((prev) => ({ ...prev, [clip.id]: true }))}
                      />
                    )}

                    <div className="absolute inset-x-0 bottom-0 h-1/2 pointer-events-none bg-gradient-to-t from-black/85 to-transparent" />

                    {paused && index === currentIndex && (
                      <Play className="absolute inset-0 m-auto w-16 h-16 text-white/90 pointer-events-none" fill="currentColor" />
                    )}
                    {heartClip === clip.id && (
                      <Heart
                        className="absolute inset-0 m-auto w-24 h-24 text-like pointer-events-none animate-ping"
                        fill="currentColor"
                        style={{ animationDuration: '0.6s' }}
                      />
                    )}

                    <div
                      className="absolute left-0 bottom-0 right-20 lg:right-0 p-4 lg:p-5 text-white"
                      onClick={(event) => event.target.closest('a, button') && event.stopPropagation()}
                    >
                      <div className="flex items-center gap-2.5">
                        <Link to={creator ? `/u/${creator.username}` : '#'} className="flex items-center gap-2.5 min-w-0">
                          <Avatar url={creator?.avatar_url} name={getUsername(clip.user_id)} className="w-9 h-9 text-sm" />
                          <span className="font-semibold truncate">
                            @{getUsername(clip.user_id)} {creator?.verified && <Verified />}
                          </span>
                        </Link>
                        {clip.user_id && userId !== clip.user_id && (
                          <button
                            type="button"
                            onClick={() => handleFollow(clip)}
                            className="min-h-9 px-3 rounded-lg border border-white/50 text-sm font-semibold hover:bg-white/15"
                          >
                            {following[clip.user_id] ? 'Following' : 'Follow'}
                          </button>
                        )}
                      </div>
                      <h2 className="text-xl mt-2.5 break-words">{clip.title}</h2>
                      <p className="text-white/75 text-sm mt-1 flex flex-wrap items-center gap-x-3">
                        <span>{clip.game}</span>
                        <span>{formatNum(clip.views)} {clip.views === 1 ? 'view' : 'views'}</span>
                        {clip.music && (
                          <span className="flex items-center gap-1">
                            <Music className="icon" /> {clip.music}
                          </span>
                        )}
                      </p>
                      {index === 0 && <p className="text-white/75 text-sm mt-1">Double tap to like, swipe up for more</p>}
                    </div>
                  </div>

                  <div className="absolute right-2 bottom-4 lg:static lg:self-end lg:ml-4 lg:pb-2 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleLike(clip)}
                      aria-label={likes[clip.id] ? 'Unlike' : 'Like'}
                      aria-pressed={Boolean(likes[clip.id])}
                      className={action}
                    >
                      <span className={round}>
                        <Heart
                          className={`w-6 h-6 ${likes[clip.id] ? 'text-like' : ''}`}
                          fill={likes[clip.id] ? 'currentColor' : 'none'}
                        />
                      </span>
                      {formatNum(clip.likes)}
                    </button>
                    <button type="button" onClick={openComments} aria-label="Comments" className={action}>
                      <span className={round}><MessageCircle className="w-6 h-6" /></span>
                      {formatNum(clip.comments)}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBookmark(clip)}
                      aria-label={bookmarks[clip.id] ? 'Remove from saved' : 'Save'}
                      aria-pressed={Boolean(bookmarks[clip.id])}
                      className={action}
                    >
                      <span className={round}>
                        <Bookmark className="w-6 h-6" fill={bookmarks[clip.id] ? 'currentColor' : 'none'} />
                      </span>
                      {bookmarks[clip.id] ? 'Saved' : 'Save'}
                    </button>
                    <button type="button" onClick={() => shareOnWhatsApp(clip)} aria-label="Share on WhatsApp" className={action}>
                      <span className={round}><Share2 className="w-6 h-6" /></span>
                      Share
                    </button>
                  </div>
                </div>
              )
            })}

            <div className="h-full snap-start flex items-center justify-center">
              <Empty icon={Check} title="You have seen every clip" text="Got a better one?">
                <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
              </Empty>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundOn ? 'Sound off' : 'Sound on'}
            className="absolute top-3 right-3 lg:right-auto lg:left-4 lg:top-5 z-10 btn !bg-black/60 !border-white/25 text-white"
          >
            {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            {!soundOn && 'Tap for sound'}
          </button>
        </div>

        <aside id="feed-comments" className="hidden lg:flex flex-col min-h-0 border-l border-line bg-card p-5">
          {currentClip ? (
            <>
              <h2 className="text-xl">Comments</h2>
              <div className="flex-1 min-h-0">
                <Comments
                  key={currentClip.id}
                  clip={currentClip}
                  from="/feed"
                  fill
                  onCount={(count) => setCommentCount(currentClip.id, count)}
                />
              </div>
            </>
          ) : null}
        </aside>
      </div>

      {sheetOpen && currentClip && (
        <Modal title="Comments" onClose={() => setSheetOpen(false)} className="max-w-lg px-4 pt-3 !overflow-hidden">
          <div className="h-[55dvh]">
            <Comments
              key={currentClip.id}
              clip={currentClip}
              from="/feed"
              fill
              onCount={(count) => setCommentCount(currentClip.id, count)}
            />
          </div>
        </Modal>
      )}
    </div>
  )
}

export default Feed
