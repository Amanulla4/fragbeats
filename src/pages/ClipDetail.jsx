import { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { useNavigate, useParams } from 'react-router-dom'
import ShareModal from '../components/ShareModal'
import ReportModal from '../components/ReportModal'
import { supabase } from '../lib/supabase'
import { timeAgo } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useClipBeat } from '../context/MusicContext'
import { commentError, countView, setBookmark, setFollow, setLike } from '../lib/social'
import { findTrack } from '../lib/tracks'
import Avatar from '../components/Avatar'
import Thumb from '../components/Thumb'
import SEO from '../components/SEO'

const TYPE_GAME_COLOR = {
  BGMI: '#00f5ff',
  Valorant: '#bf00ff',
  'Free Fire': '#ff6b35',
  'COD Mobile': '#ff2d55',
  'GTA V': '#ffd700',
  Other: '#00f5ff',
}

function ClipDetail() {
  const navigate = useNavigate()
  const { id } = useParams()
  const { user, profile } = useAuth()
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

  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [newComment, setNewComment] = useState('')
  const [posting, setPosting] = useState(false)
  const [people, setPeople] = useState({})

  const [following, setFollowing] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)

  const [bookmarked, setBookmarked] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)

  const userId = user?.id
  const creatorId = clip?.user_id
  const syncBeat = useClipBeat(clip?.music)

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase.from('clips').select('*').eq('id', id).maybeSingle()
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
          .limit(3),
      ])
      if (!active) return

      setCreator(profile.data)
      setFollowerCount(followers.count || 0)
      setRelatedClips(related.data || [])
    }

    async function loadComments() {
      const { data } = await supabase
        .from('comments')
        .select('*')
        .eq('clip_id', id)
        .order('created_at', { ascending: false })
      const rows = data || []

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, username, verified, avatar_url')
        .in('user_id', [...new Set(rows.map((row) => row.user_id))])
      if (!active) return

      setPeople(Object.fromEntries((profiles || []).map((row) => [row.user_id, row])))
      setComments(rows)
      setCommentsLoading(false)
    }

    load()
    loadComments()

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
      toast.success('Saved to your collection', { icon: '🔖' })
    } else {
      toast.show('Removed from saved', { icon: '🗑️' })
    }
    setBusy(false)
  }

  async function handleComment() {
    if (!user) return goToLogin()

    const text = newComment.trim()
    if (!text || posting) return
    setPosting(true)

    const { data, error } = await supabase
      .from('comments')
      .insert({ user_id: user.id, clip_id: clip.id, text })
      .select()
      .single()

    if (error) {
      toast.error(commentError(error))
    } else {
      setPeople((prev) => ({ ...prev, [user.id]: prev[user.id] || profile }))
      setComments((prev) => [data, ...prev])
      setNewComment('')
    }
    setPosting(false)
  }

  async function handleDeleteComment(comment) {
    const { error } = await supabase.from('comments').delete().eq('id', comment.id)
    if (error) {
      toast.error('Could not delete comment.')
      return
    }
    setComments((prev) => prev.filter((item) => item.id !== comment.id))
  }

  function handleWhatsAppShare() {
    const url = `${window.location.origin}/clip/${clip.id}`
    const text = `Check out this frag on FragBeats!\n"${clip.title}" - ${clip.game}\n${url}`
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  const getUsername = (authorId) => people[authorId]?.username || 'player'

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <Navbar />
        <div className="text-cyan-400 text-xs tracking-widest animate-pulse" style={{ fontFamily: 'monospace' }}>
          LOADING CLIP...
        </div>
      </div>
    )
  }

  if (!clip) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center" style={{ background: 'var(--bg)' }}>
        <SEO title="Clip Not Found" url={`/clip/${id}`} />
        <Navbar />
        <div className="text-center">
          <div className="text-5xl mb-4">💀</div>
          <p className="text-slate-400 text-sm tracking-widest">CLIP NOT FOUND</p>
          <button onClick={() => navigate('/explore')} className="mt-4 text-cyan-400 text-xs tracking-widest">
            ← BACK TO EXPLORE
          </button>
        </div>
      </div>
    )
  }

  const isOwnClip = user?.id === clip.user_id
  
  const accentColor = TYPE_GAME_COLOR[clip.game] || clip.color || '#00f5ff'

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO
        title={clip.title || 'Gaming Clip'}
        description={`${clip.game || 'Gaming'} clip by @${creatorName} on FragBeats. ${clip.views || 0} views.`}
        image={clip.thumbnail_url || undefined}
        url={`/clip/${clip.id}`}
        type="video.other"
      />

      <Navbar />

      <div className="max-w-6xl mx-auto px-5 md:px-8 pt-32 pb-44 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <div
              className="keep-dark w-full aspect-video bg-black rounded-xl border border-cyan-500/20 flex items-center justify-center overflow-hidden mb-4"
              style={{ borderColor: `${accentColor}44` }}
            >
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
                <div className="text-center px-6">
                  <div className="text-5xl mb-3">{clip.emoji || '🎮'}</div>
                  <p className="text-slate-400 text-sm">
                    {clip.video_url ? 'This video could not be played.' : 'This video is no longer available.'}
                  </p>
                </div>
              )}
            </div>

            {clip.music && (
              <p className="text-slate-400 text-sm mb-4">
                🎵 {clip.music}
                {findTrack(clip.music) && ' · plays with the video'}
              </p>
            )}

            <div className="mb-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 mb-4">
                <div>
                  <h1 className="font-black text-2xl text-white mb-1" style={{ fontFamily: 'monospace' }}>
                    {clip.title} {clip.emoji}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-slate-500 text-sm">
                    <span>👁 {clip.views || 0} {clip.views === 1 ? 'view' : 'views'}</span>
                    <span>•</span>
                    <span className="text-cyan-400 font-bold">{clip.game}</span>
                    <span>•</span>
                    <span>{new Date(clip.created_at).toLocaleDateString()}</span>
                  </div>
                </div>

                <div className="flex gap-2 flex-shrink-0 flex-wrap">
                  <button
                    onClick={handleLike}
                    disabled={busy}
                    aria-label={liked ? 'Unlike' : 'Like'}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-all duration-200 disabled:opacity-50 ${
                      liked
                        ? 'border-pink-400 text-pink-400 bg-pink-400/10'
                        : 'border-cyan-500/20 text-slate-400 hover:border-pink-400 hover:text-pink-400'
                    }`}
                  >
                    {liked ? '❤️' : '🤍'} {likeCount}
                  </button>

                  <button
                    onClick={handleBookmark}
                    aria-label={bookmarked ? 'Remove from saved' : 'Save'}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-all duration-200 ${
                      bookmarked
                        ? 'border-yellow-400 text-yellow-400 bg-yellow-400/10'
                        : 'border-cyan-500/20 text-slate-400 hover:border-yellow-400 hover:text-yellow-400'
                    }`}
                  >
                    {bookmarked ? '🔖' : '📌'}
                  </button>

                  <button
                    onClick={handleWhatsAppShare}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-all duration-200 hover:brightness-110"
                    style={{
                      borderColor: 'rgba(37,211,102,0.4)',
                      color: '#25D366',
                      background: 'rgba(37,211,102,0.08)',
                    }}
                  >
                    Share
                  </button>

                  <button
                    onClick={() => setShareOpen(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-500/20 text-slate-400 text-sm hover:border-cyan-400 hover:text-cyan-400 transition-all duration-200"
                  >
                    🔗 Link
                  </button>

                  {!isOwnClip && (
                    <button
                      onClick={() => setReportOpen(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-all duration-200 hover:brightness-110"
                      style={{
                        borderColor: 'rgba(255,45,85,0.3)',
                        color: '#ff2d55',
                        background: 'rgba(255,45,85,0.08)',
                      }}
                    >
                      🚩 Report
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-[#0b1425] border border-cyan-500/10 rounded-xl">
                <button
                  type="button"
                  className="flex items-center gap-3 group active:opacity-70 transition-opacity text-left"
                  onClick={() => creator && navigate(`/u/${creator.username}`)}
                  style={{ cursor: creator ? 'pointer' : 'default' }}
                >
                  <Avatar url={creator?.avatar_url} name={creatorName} className="w-12 h-12 text-xl" />

                  <div>
                    <div className="flex items-center gap-1">
                      <div className="text-cyan-400 font-bold text-sm group-hover:text-cyan-300 transition-colors">
                        @{creatorName}
                      </div>
                      {creator?.verified && <span title="Verified Creator" className="text-sm">✅</span>}
                    </div>

                    <div className="flex items-center gap-1 text-slate-500 text-xs">
                      <span>{followerCount} {followerCount === 1 ? 'follower' : 'followers'}</span>
                    </div>
                  </div>
                </button>

                {!isOwnClip ? (
                  <button
                    onClick={handleFollow}
                    disabled={busy}
                    className={`px-4 py-2 rounded-lg text-xs font-black tracking-widest transition-all duration-200 disabled:opacity-50 ${
                      following
                        ? 'border border-cyan-500/20 text-slate-400 hover:border-red-400 hover:text-red-400'
                        : 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black hover:brightness-110'
                    }`}
                    style={{ fontFamily: 'monospace' }}
                  >
                    {following ? 'Following ✓' : 'Follow'}
                  </button>
                ) : (
                  <span className="text-slate-600 text-xs tracking-widest">Your clip</span>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-black text-lg text-white mb-4 tracking-widest" style={{ fontFamily: 'monospace' }}>
                COMMENTS ({comments.length})
              </h3>

              <div className="flex gap-3 mb-6">
                <Avatar url={profile?.avatar_url} name={profile?.username} className="w-9 h-9 text-sm" />

                <div className="flex-1 min-w-0 flex gap-2">
                  <input
                    type="text"
                    placeholder={user ? 'Drop a comment...' : 'Login to comment...'}
                    value={newComment}
                    onChange={(event) => setNewComment(event.target.value)}
                    onKeyDown={(event) => event.key === 'Enter' && handleComment()}
                    readOnly={!user}
                    onClick={() => !user && goToLogin()}
                    maxLength={500}
                    aria-label="Comment"
                    className="min-w-0 flex-1 bg-[#0b1425] border border-cyan-500/20 rounded-lg px-4 py-2 text-white text-sm outline-none focus:border-cyan-400 transition-colors duration-200 placeholder-slate-600 disabled:opacity-50"
                  />

                  <button
                    onClick={handleComment}
                    disabled={posting || (user && !newComment.trim())}
                    className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-4 py-2 rounded-lg font-black text-xs tracking-widest hover:brightness-110 transition-all duration-200 disabled:opacity-50"
                    style={{ fontFamily: 'monospace' }}
                  >
                    {posting ? '...' : 'POST'}
                  </button>
                </div>
              </div>

              {commentsLoading && (
                <div className="space-y-3">
                  {[1, 2, 3].map((item) => (
                    <div key={item} className="flex gap-3 animate-pulse">
                      <div className="w-9 h-9 rounded-full bg-cyan-500/10 flex-shrink-0" />
                      <div className="flex-1 bg-[#0b1425] border border-cyan-500/10 rounded-lg px-4 py-3">
                        <div className="h-3 bg-cyan-500/10 rounded w-1/4 mb-2" />
                        <div className="h-3 bg-cyan-500/10 rounded w-3/4" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!commentsLoading && comments.length === 0 && (
                <div className="text-center py-10 border border-cyan-500/10 rounded-xl">
                  <p className="text-slate-600 text-xs tracking-widest">NO COMMENTS YET</p>
                </div>
              )}

              {!commentsLoading && comments.length > 0 && (
                <div className="flex flex-col gap-4">
                  {comments.map((comment) => (
                    <div
                      key={comment.id}
                      className="flex gap-3"
                    >
                      <Avatar
                        url={people[comment.user_id]?.avatar_url}
                        name={getUsername(comment.user_id)}
                        className="w-9 h-9 text-xs"
                      />

                      <div className="flex-1 bg-[#0b1425] border border-cyan-500/10 rounded-lg px-4 py-3">
                        <div className="flex items-center gap-2 mb-1">
                          {people[comment.user_id] ? (
                            <button
                              type="button"
                              className="text-cyan-400 text-xs font-bold hover:text-cyan-300 transition-colors"
                              onClick={() => navigate(`/u/${people[comment.user_id].username}`)}
                            >
                              @{people[comment.user_id].username}
                            </button>
                          ) : (
                            <span className="text-cyan-400 text-xs font-bold">
                              @{getUsername(comment.user_id)}
                            </span>
                          )}

                          {people[comment.user_id]?.verified && <span className="text-xs">✅</span>}

                          <span className="text-slate-600 text-xs">
                            {timeAgo(comment.created_at)}
                          </span>

                          {comment.user_id === userId && (
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment)}
                              className="ml-auto text-slate-500 text-xs hover:text-red-400 px-2 py-1"
                            >
                              Delete
                            </button>
                          )}
                        </div>

                        <p className="text-slate-300 text-sm break-words">{comment.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <h3 className="font-black text-sm text-white mb-4 tracking-widest" style={{ fontFamily: 'monospace' }}>
              RELATED CLIPS
            </h3>

            <div className="flex flex-col gap-4">
              {relatedClips.length === 0 && (
                <p className="text-slate-600 text-xs tracking-widest">No related clips yet</p>
              )}

              {relatedClips.map((related) => (
                <div
                  key={related.id}
                  onClick={() => navigate(`/clip/${related.id}`)}
                  className="bg-[#0b1425] border border-cyan-500/10 rounded-lg overflow-hidden cursor-pointer hover:border-cyan-400/30 transition-all duration-300 group"
                >
                  <div
                    className="h-24 flex items-center justify-center relative overflow-hidden"
                    style={{ background: `linear-gradient(135deg, #0b1425, ${related.color || '#00f5ff'}22)` }}
                  >
                    <Thumb clip={related} className="text-4xl" />

                    <div className="absolute w-10 h-10 rounded-full border-2 border-white/20 bg-black/50 flex items-center justify-center text-sm group-hover:border-cyan-400/60 transition-all duration-300">
                      ▶
                    </div>
                  </div>

                  <div className="p-3">
                    <div className="text-white text-xs font-bold mb-1">{related.title}</div>
                    <div className="text-slate-500 text-xs">
                      {related.game} • 👁 {related.views || 0}
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => navigate('/explore')}
                className="w-full py-3 border border-cyan-500/20 text-cyan-400 text-xs tracking-widest rounded-lg hover:border-cyan-400 transition-all duration-200"
              >
                VIEW MORE CLIPS →
              </button>
            </div>
          </div>
        </div>
      </div>

      {shareOpen && <ShareModal clip={clip} onClose={() => setShareOpen(false)} />}
      {reportOpen && <ReportModal clip={clip} onClose={() => setReportOpen(false)} />}

      <Footer />
    </div>
  )
}

export default ClipDetail
