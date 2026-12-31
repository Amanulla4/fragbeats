// src/pages/ClipDetail.jsx
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Bookmark, Flag, HandCoins, Heart, Music, Share2, Swords, Trash2, Trophy, VideoOff } from 'lucide-react'
import Avatar from '../components/Avatar'
import ClipCard from '../components/ClipCard'
import Comments from '../components/Comments'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import RemoveClipModal from '../components/RemoveClipModal'
import ReportModal from '../components/ReportModal'
import SEO from '../components/SEO'
import ShareModal from '../components/ShareModal'
import Supporters from '../components/Supporters'
import SupportModal from '../components/SupportModal'
import Verified from '../components/Verified'
import { useAuth } from '../context/AuthContext'
import { useClipBeat } from '../context/MusicContext'
import { useToast } from '../context/ToastContext'
import { loadSupport } from '../lib/clipcash'
import { countView, setBookmark, setFollow, setLike } from '../lib/social'
import { supabase } from '../lib/supabase'

function ClipDetail() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { user, isAdmin } = useAuth()
  const toast = useToast()

  // The page is mounted fresh for every clip (see the route's key).
  const [clip, setClip] = useState(null)
  const [creator, setCreator] = useState(null)
  const [relatedClips, setRelatedClips] = useState([])
  const [loading, setLoading] = useState(true)
  const [videoBroken, setVideoBroken] = useState(false)

  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)
  const [busy, setBusy] = useState(false)

  const [support, setSupport] = useState({ open: false, supporters: [] })
  const [supportOpen, setSupportOpen] = useState(false)
  const userId = user?.id

  useEffect(() => {
    let active = true
    loadSupport(id)
      .then((data) => active && data && setSupport(data))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [id, userId])

  const [following, setFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)

  const [bookmarked, setBookmarked] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)

  const creatorId = clip?.user_id
  const syncBeat = useClipBeat(clip?.music)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase
        .from('clips')
        .select('*, challenge:challenges!clips_challenge_id_fkey(title, winner_clip_id)')
        .eq('id', id)
        .maybeSingle()
      if (!active) return

      if (!data) {
        setLoading(false)
        return
      }

      const counted = data.video_url && countView(data.id)
      setClip({ ...data, views: (data.views || 0) + (counted ? 1 : 0) })
      setLikeCount(data.likes || 0)
      setLoading(false)

      const [profile, followers, related] = await Promise.all([
        supabase.from('profiles').select('username, verified, avatar_url').eq('user_id', data.user_id).maybeSingle(),
        supabase.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', data.user_id),
        supabase
          .from('clips')
          .select('*')
          .eq('game', data.game)
          .neq('id', data.id)
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false })
          .limit(6),
      ])
      if (!active) return

      setCreator(profile.data)
      setFollowerCount(followers.count || 0)
      setRelatedClips(related.data || [])
    }

    load()

    return () => {
      active = false
    }
  }, [id])

  // What the signed-in player already did with this clip.
  useEffect(() => {
    if (!userId || !creatorId) return undefined
    let active = true
    const has = (table, match) => supabase.from(table).select('id').match(match).maybeSingle()

    Promise.all([
      has('clip_likes', { user_id: userId, clip_id: id }),
      has('bookmarks', { user_id: userId, clip_id: id }),
      has('follows', { follower_id: userId, following_id: creatorId }),
    ]).then(([like, bookmark, follow]) => {
      if (!active) return
      setLiked(Boolean(like.data))
      setBookmarked(Boolean(bookmark.data))
      setFollowing(Boolean(follow.data))
    })

    return () => {
      active = false
    }
  }, [id, userId, creatorId])

  const creatorName = creator?.username || 'creator'

  const goToLogin = () => navigate('/auth', { state: { from: `/clip/${id}` } })

  async function handleLike() {
    if (!user) return goToLogin()
    if (busy) return
    setBusy(true)

    const on = !liked
    const show = (value) => {
      setLiked(value)
      setLikeCount((count) => Math.max(0, count + (value ? 1 : -1)))
    }

    show(on)
    if (await setLike(user.id, clip.id, on)) {
      show(!on)
      toast.error(on ? 'Could not like clip. Try again.' : 'Could not unlike. Try again.')
    }
    setBusy(false)
  }

  async function handleFollow() {
    if (!user) return goToLogin()
    if (busy) return
    setBusy(true)

    const on = !following
    const show = (value) => {
      setFollowing(value)
      setFollowerCount((count) => Math.max(0, count + (value ? 1 : -1)))
    }

    show(on)
    if (await setFollow(user.id, clip.user_id, on)) {
      show(!on)
      toast.error(on ? 'Could not follow. Try again.' : 'Could not unfollow. Try again.')
    } else if (on) {
      toast.success(`Following @${creatorName}`)
    }
    setBusy(false)
  }

  async function handleBookmark() {
    if (!user) return goToLogin()
    if (busy) return
    setBusy(true)

    const on = !bookmarked
    setBookmarked(on)
    if (await setBookmark(user.id, clip.id, on)) {
      setBookmarked(!on)
      toast.error(on ? 'Could not save clip.' : 'Could not remove bookmark.')
    } else if (on) {
      toast.success('Saved to your profile')
    } else {
      toast.show('Removed from saved')
    }
    setBusy(false)
  }

  if (loading || !clip) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Navbar />
        {loading ? (
          <p className="text-muted">Loading clip…</p>
        ) : (
          <>
            <SEO title="Clip not found" url={`/clip/${id}`} />
            <Empty icon={VideoOff} title="Clip not found" text="It may have been deleted.">
              <Link to="/explore" className="btn btn-primary">Explore clips</Link>
            </Empty>
          </>
        )}
      </div>
    )
  }

  const isOwnClip = user?.id === clip.user_id

  return (
    <div className="min-h-screen">
      <SEO
        title={clip.title || 'Gaming clip'}
        description={`${clip.game || 'Gaming'} clip by @${creatorName} on FragBeats.`}
        image={clip.thumbnail_url || undefined}
        url={`/clip/${clip.id}`}
        type="video.other"
      />
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 md:px-8 pt-20 md:pt-24 pb-20">
        <div className="grid lg:grid-cols-[1fr_20rem] gap-10">
          <div className="min-w-0">
            <div className="keep-dark -mx-4 md:mx-0 aspect-video bg-black md:rounded-xl overflow-hidden flex items-center justify-center">
              {clip.video_url && !videoBroken ? (
                <video
                  src={clip.video_url}
                  poster={clip.thumbnail_url || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-contain"
                  onPlay={(event) => syncBeat(event.currentTarget)}
                  onPause={(event) => syncBeat(event.currentTarget)}
                  onVolumeChange={(event) => syncBeat(event.currentTarget)}
                  onError={() => setVideoBroken(true)}
                />
              ) : (
                <p className="text-muted px-6 text-center">
                  {clip.video_url ? 'This video could not be played.' : 'This video is no longer available.'}
                </p>
              )}
            </div>

            <h1 className="text-3xl mt-5 break-words">{clip.title}</h1>
            <p className="text-muted mt-1.5 flex flex-wrap gap-x-4">
              <Link to={`/explore?game=${encodeURIComponent(clip.game || 'Other')}`} className="hover:text-ink">
                {clip.game || 'Other'}
              </Link>
              <span>{clip.views || 0} {clip.views === 1 ? 'view' : 'views'}</span>
              <span>{new Date(clip.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              {clip.music && (
                <span className="flex items-center gap-1.5">
                  <Music className="icon" /> {clip.music}
                </span>
              )}
            </p>
            {clip.challenge && (
              <Link to="/challenge" className="inline-flex items-center gap-2 mt-3 rounded-lg bg-raised px-2.5 py-1 font-semibold">
                {clip.challenge.winner_clip_id === clip.id ? (
                  <><Trophy className="icon text-accent" aria-hidden="true" /> Weekly winner: {clip.challenge.title}</>
                ) : (
                  <><Swords className="icon text-accent" aria-hidden="true" /> Challenge: {clip.challenge.title}</>
                )}
              </Link>
            )}

            <div className="flex flex-wrap gap-2 mt-5">
              <button
                type="button"
                onClick={handleLike}
                disabled={busy}
                aria-label={liked ? 'Unlike' : 'Like'}
                aria-pressed={liked}
                className={`btn ${liked ? 'text-like' : ''}`}
              >
                <Heart className="w-5 h-5" fill={liked ? 'currentColor' : 'none'} /> {likeCount}
              </button>
              <button
                type="button"
                onClick={handleBookmark}
                disabled={busy}
                aria-label={bookmarked ? 'Remove from saved' : 'Save'}
                aria-pressed={bookmarked}
                className="btn"
              >
                <Bookmark className="w-5 h-5" fill={bookmarked ? 'currentColor' : 'none'} />
                {bookmarked ? 'Saved' : 'Save'}
              </button>
              <button type="button" onClick={() => setShareOpen(true)} className="btn">
                <Share2 className="w-5 h-5" /> Share
              </button>
              {support.open && (
                <button
                  type="button"
                  onClick={() => (user ? setSupportOpen(true) : navigate('/auth', { state: { from: `/clip/${id}` } }))}
                  className="btn"
                >
                  <HandCoins className="w-5 h-5 text-accent" /> Support
                </button>
              )}
              {!isOwnClip && (
                <button type="button" onClick={() => setReportOpen(true)} className="btn md:ml-auto">
                  <Flag className="w-5 h-5" /> Report
                </button>
              )}
              {!isOwnClip && isAdmin && (
                <button type="button" onClick={() => setRemoveOpen(true)} className="btn btn-danger">
                  <Trash2 className="w-5 h-5" /> Remove
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 py-4 my-6 border-y border-line">
              <Link to={creator ? `/u/${creator.username}` : '#'} className="flex items-center gap-3 min-w-0">
                <Avatar url={creator?.avatar_url} name={creatorName} className="w-12 h-12 text-lg" />
                <span className="min-w-0">
                  <span className="block font-semibold truncate">
                    @{creatorName} {creator?.verified && <Verified />}
                  </span>
                  <span className="block text-muted text-sm">
                    {followerCount} {followerCount === 1 ? 'follower' : 'followers'}
                  </span>
                </span>
              </Link>
              {isOwnClip ? (
                <span className="text-muted text-sm">Your clip</span>
              ) : (
                <button type="button" onClick={handleFollow} disabled={busy} className={`btn ${following ? '' : 'btn-primary'}`}>
                  {following ? 'Following' : 'Follow'}
                </button>
              )}
            </div>

            <Supporters supporters={support.supporters} />

            <section>
              <h2 className="text-2xl mb-4">Comments</h2>
              <Comments clip={clip} />
            </section>
          </div>

          <aside>
            <h2 className="text-2xl mb-4">More {clip.game || 'clips'}</h2>
            {relatedClips.length === 0 ? (
              <p className="text-muted">No other clips from this game yet.</p>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-1 gap-x-4 gap-y-6">
                {relatedClips.map((item) => (
                  <ClipCard key={item.id} clip={item} showGame={false} />
                ))}
              </div>
            )}
            <Link to="/explore" className="btn mt-6 w-full">Explore all clips</Link>
          </aside>
        </div>
      </main>
      <Footer />

      {shareOpen && <ShareModal clip={clip} onClose={() => setShareOpen(false)} />}
      {reportOpen && (
        <ReportModal
          clip={clip}
          person={creator && { id: creatorId, username: creator.username }}
          onClose={() => setReportOpen(false)}
          onBlocked={() => navigate('/explore', { replace: true })}
        />
      )}
      {supportOpen && <SupportModal clipId={clip.id} creatorName={creatorName} onClose={() => setSupportOpen(false)} />}
      {removeOpen && (
        <RemoveClipModal clip={clip} onClose={() => setRemoveOpen(false)} onRemoved={() => navigate('/explore', { replace: true })} />
      )}
    </div>
  )
}

export default ClipDetail
