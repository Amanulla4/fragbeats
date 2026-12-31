// src/pages/Feed.jsx
import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bookmark, Check, Clapperboard, Flag, Heart, MessageCircle, Music, Play, Share2, UserPlus, Users, Volume2, VolumeX, WifiOff,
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
import ReportModal from '../components/ReportModal'
import SEO from '../components/SEO'
import Verified from '../components/Verified'

const PAGE_SIZE = 100

const newestClips = () =>
  supabase
    .from('clips')
    .select('*, comments(count)')
    .not('video_url', 'is', null)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)

async function loadFollowedClips(creatorIds) {
  // In groups, because a very long list does not fit in one address.
  const groups = []
  for (let i = 0; i < creatorIds.length; i += 100) groups.push(creatorIds.slice(i, i + 100))

  const answers = await Promise.all(groups.map((ids) => newestClips().in('user_id', ids)))
  return {
    error: answers.find((answer) => answer.error)?.error,
    data: answers
      .flatMap((answer) => answer.data || [])
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, PAGE_SIZE),
  }
}

async function loadFeed(userId, onlyFollowing) {
  const follows = userId
    ? await supabase.from('follows').select('following_id').eq('follower_id', userId)
    : { data: [] }
  if (onlyFollowing && follows.error) throw follows.error

  const { data: clips, error } = onlyFollowing
    ? await loadFollowedClips(follows.data.map((row) => row.following_id))
    : await newestClips()
  if (error) throw error

  const mine = (table) =>
    userId ? supabase.from(table).select('clip_id').eq('user_id', userId) : { data: [] }

  const [people, likes, bookmarks] = await Promise.all([
    loadPeople(clips.map((clip) => clip.user_id)),
    mine('clip_likes'),
    mine('bookmarks'),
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
  const [params] = useSearchParams()
  const [soundOn, setSoundOn] = useState(false)
  const tab = params.get('tab') === 'following' ? 'following' : 'latest'

  return <FeedTab key={tab} tab={tab} soundOn={soundOn} setSoundOn={setSoundOn} />
}

function FeedTab({ tab, soundOn, setSoundOn }) {
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const toast = useToast()
  const userId = user?.id
  const onlyFollowing = tab === 'following'
  const address = onlyFollowing ? '/feed?tab=following' : '/feed'

  const [clips, setClips] = useState([])
  const [creators, setCreators] = useState({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  const [paused, setPaused] = useState(false)
  const [broken, setBroken] = useState({})
  const [likes, setLikes] = useState({})
  const [following, setFollowing] = useState({})
  const [bookmarks, setBookmarks] = useState({})
  const [heartClip, setHeartClip] = useState(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [reporting, setReporting] = useState(null)

  const tapTimerRef = useRef(null)
  const videoRefs = useRef({})

  const currentClip = clips[currentIndex]
  const syncBeat = useClipBeat(currentClip?.music)

  useEffect(() => {
    if (authLoading) return undefined
    let active = true

    loadFeed(userId, onlyFollowing)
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
  }, [userId, onlyFollowing, authLoading, attempt])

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
    if (!user) { navigate('/auth', { state: { from: address } }); return }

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
    if (!user) { navigate('/auth', { state: { from: address } }); return }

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
    if (!user) { navigate('/auth', { state: { from: address } }); return }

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

  const followsNobody = Object.keys(following).length === 0

  function message() {
    if (status === 'loading') return <p className="text-muted">Loading clips…</p>
    if (status === 'error') {
      return (
        <Empty icon={WifiOff} title="The feed could not be loaded" text="Check your connection.">
          <button
            type="button"
            onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
            className="btn btn-primary"
          >
            Try again
          </button>
        </Empty>
      )
    }
    if (onlyFollowing && !user) {
      return (
        <Empty icon={Users} title="Log in to see this" text="Clips from the creators you follow show up here.">
          <Link to="/auth" state={{ from: address }} className="btn btn-primary">Log in</Link>
        </Empty>
      )
    }
    if (onlyFollowing && followsNobody) {
      return (
        <Empty icon={UserPlus} title="You follow nobody yet" text="Follow a creator, and their clips show up here.">
          <Link to="/leaderboard" className="btn btn-primary">Find creators</Link>
        </Empty>
      )
    }
    if (onlyFollowing) {
      return (
        <Empty icon={Clapperboard} title="No clips yet" text="The creators you follow have not posted a clip.">
          <Link to="/leaderboard" className="btn btn-primary">Find more creators</Link>
        </Empty>
      )
    }
    return (
      <Empty icon={Clapperboard} title="No clips yet" text="Upload the first one.">
        <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
      </Empty>
    )
  }

  const hasClips = status === 'ready' && clips.length > 0

  const action = 'flex flex-col items-center gap-0.5 min-w-12 text-sm font-medium text-white'
  const round = 'w-12 h-12 rounded-full bg-black/45 lg:bg-raised flex items-center justify-center'

  return (
    <div className="keep-dark fixed inset-0 bg-canvas md:pt-16 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
      <SEO title={onlyFollowing ? 'Following' : 'Feed'} description="Watch the latest gaming clips on FragBeats." url="/feed" />
      <Navbar bottomOnly />

      <div className="h-full lg:grid lg:grid-cols-[1fr_24rem]">
        <div className="relative h-full min-h-0">
          {!hasClips && <div className="h-full flex items-center justify-center">{message()}</div>}

          <div onScroll={handleScroll} hidden={!hasClips} className="no-scrollbar h-full overflow-y-scroll snap-y snap-mandatory">
            {clips.map((clip, index) => {
              const creator = creators[clip.user_id]
              const near = Math.abs(index - currentIndex) <= 1

              return (
                <div key={clip.id} className="relative h-full snap-start snap-always lg:pt-18 lg:pb-5 flex justify-center">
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
                      {index === 0 && <p className="text-white/75 text-sm mt-1">Double tap to like<span className="lg:hidden">, swipe up for more</span></p>}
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
                    {userId !== clip.user_id && (
                      <button type="button" onClick={() => setReporting(clip)} aria-label="Report" className={action}>
                        <span className={round}><Flag className="w-6 h-6" /></span>
                        Report
                      </button>
                    )}
                  </div>
                </div>
              )
            })}

            <div className="h-full snap-start flex items-center justify-center">
              {onlyFollowing ? (
                <Empty icon={Check} title="You are up to date" text="You have seen the clips from everyone you follow.">
                  <Link to="/feed" className="btn btn-primary">Latest clips</Link>
                </Empty>
              ) : (
                <Empty icon={Check} title="You have seen every clip" text="Got a better one?">
                  <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
                </Empty>
              )}
            </div>
          </div>

          <div className="absolute top-0 inset-x-0 z-10 h-18 px-3 flex items-center justify-between pointer-events-none max-lg:bg-gradient-to-b from-black/70 to-transparent">
            <nav aria-label="Feed" className="flex pointer-events-auto">
              {[['latest', 'Latest', '/feed'], ['following', 'Following', '/feed?tab=following']].map(([key, label, to]) => (
                <Link
                  key={key}
                  to={to}
                  replace
                  aria-current={tab === key ? 'page' : undefined}
                  className="min-h-11 px-2.5 flex items-center font-semibold text-white/75 aria-[current]:text-white"
                >
                  <span className={`py-1 border-b-3 ${tab === key ? 'border-accent' : 'border-transparent'}`}>{label}</span>
                </Link>
              ))}
            </nav>
            {hasClips && (
              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundOn ? 'Sound off' : 'Sound on'}
                className="btn !px-3 !bg-black/60 !border-white/25 text-white pointer-events-auto"
              >
                {soundOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                {!soundOn && <span className="max-[359px]:hidden whitespace-nowrap">Tap for sound</span>}
              </button>
            )}
          </div>
        </div>

        <aside id="feed-comments" className="hidden lg:flex flex-col min-h-0 border-l border-line bg-card p-5">
          {currentClip ? (
            <>
              <h2 className="text-xl">Comments</h2>
              <div className="flex-1 min-h-0">
                <Comments
                  key={currentClip.id}
                  clip={currentClip}
                  from={address}
                  fill
                  onCount={(count) => setCommentCount(currentClip.id, count)}
                />
              </div>
            </>
          ) : null}
        </aside>
      </div>

      {reporting && (
        <ReportModal
          clip={reporting}
          person={creators[reporting.user_id] && { id: reporting.user_id, username: getUsername(reporting.user_id) }}
          onClose={() => setReporting(null)}
          onBlocked={(id) => setClips((prev) => prev.filter((item) => item.user_id !== id))}
        />
      )}
      {sheetOpen && currentClip && (
        <Modal title="Comments" onClose={() => setSheetOpen(false)} className="max-w-lg px-4 pt-3 !overflow-hidden">
          <div className="h-[55dvh]">
            <Comments
              key={currentClip.id}
              clip={currentClip}
              from={address}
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
