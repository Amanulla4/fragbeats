// src/pages/PublicProfile.jsx
import { useState, useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Ban, Clapperboard, Flag, UserX } from 'lucide-react'
import BlockModal from '../components/BlockModal'
import ClipCard from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import ProfileHeader from '../components/ProfileHeader'
import ReportModal from '../components/ReportModal'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { loadBlocks, setBlock } from '../lib/safety'
import { setFollow } from '../lib/social'
import { supabase } from '../lib/supabase'

function PublicProfile() {
  const { username } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const userId = user?.id

  const [profile, setProfile] = useState(null)
  const [clips, setClips] = useState([])
  const [loading, setLoading] = useState(true)
  const [following, setFollowing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [followerCount, setFollowerCount] = useState(0)
  const [blocked, setBlocked] = useState(false)
  const [asking, setAsking] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const creatorId = profile?.user_id

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase
        .from('profiles')
        .select('user_id, username, bio, avatar_url, verified')
        .eq('username', username.toLowerCase())
        .maybeSingle()

      const [clipRows, followers] = data
        ? await Promise.all([
            supabase
              .from('clips')
              .select('*')
              .eq('user_id', data.user_id)
              .not('video_url', 'is', null)
              .order('created_at', { ascending: false }),
            supabase
              .from('follows')
              .select('id', { count: 'exact', head: true })
              .eq('following_id', data.user_id),
          ])
        : [{}, {}]
      if (!active) return

      setProfile(data)
      setClips(clipRows.data || [])
      setFollowerCount(followers.count || 0)
      setLoading(false)
    }

    load()
    return () => {
      active = false
    }
  }, [username, attempt])

  useEffect(() => {
    if (!userId || !creatorId) return undefined
    let active = true

    supabase
      .from('follows')
      .select('id')
      .match({ follower_id: userId, following_id: creatorId })
      .maybeSingle()
      .then(({ data }) => active && setFollowing(Boolean(data)))

    return () => {
      active = false
    }
  }, [userId, creatorId])

  useEffect(() => {
    if (!userId || !creatorId) return undefined
    let active = true

    loadBlocks()
      .then((list) => active && setBlocked(list.some((item) => item.user_id === creatorId)))
      .catch(() => {})

    return () => {
      active = false
    }
  }, [userId, creatorId])

  // Blocking changes what the database shows, so the page loads again.
  function showBlocked(value) {
    setBlocked(value)
    setFollowing(false)
    setAttempt((count) => count + 1)
  }

  async function unblock() {
    setBusy(true)
    const error = await setBlock(creatorId, false)
    setBusy(false)
    if (error) toast.error('Could not unblock. Try again.')
    else showBlocked(false)
  }

  async function handleFollow() {
    if (!user) {
      navigate('/auth', { state: { from: `/u/${username}` } })
      return
    }
    if (busy) return
    setBusy(true)

    const on = !following
    const show = (value) => {
      setFollowing(value)
      setFollowerCount((count) => Math.max(0, count + (value ? 1 : -1)))
    }

    show(on)
    if (await setFollow(user.id, creatorId, on)) {
      show(!on)
      toast.error(on ? 'Could not follow. Try again.' : 'Could not unfollow. Try again.')
    }
    setBusy(false)
  }

  const total = (key) => clips.reduce((sum, clip) => sum + (clip[key] || 0), 0)
  const plural = (count, word) => (count === 1 ? word : `${word}s`)

  if (loading || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Navbar />
        {loading ? (
          <p className="text-muted">Loading profile…</p>
        ) : (
          <>
            <SEO title="Creator not found" url={`/u/${username}`} />
            <Empty icon={UserX} title="Creator not found" text="The name may have changed.">
              <Link to="/explore" className="btn btn-primary">Explore clips</Link>
            </Empty>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen">
      <SEO
        title={`@${profile.username}`}
        description={profile.bio || `Watch @${profile.username}'s gaming clips on FragBeats.`}
        image={profile.avatar_url || undefined}
        url={`/u/${profile.username}`}
        type="profile"
      />
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <ProfileHeader
          userId={creatorId}
          profile={profile}
          stats={[
            [clips.length, plural(clips.length, 'clip')],
            [followerCount, plural(followerCount, 'follower')],
            [total('views'), plural(total('views'), 'view')],
            [total('likes'), plural(total('likes'), 'like')],
          ]}
        >
          {userId === creatorId ? (
            <Link to="/profile" className="btn">Manage your profile</Link>
          ) : (
            <>
              {blocked ? (
                <button type="button" onClick={unblock} disabled={busy} className="btn btn-primary">Unblock</button>
              ) : (
                <button type="button" onClick={handleFollow} disabled={busy} className={`btn ${following ? '' : 'btn-primary'}`}>
                  {following ? 'Following' : 'Follow'}
                </button>
              )}
              <button type="button" onClick={() => setAsking('report')} className="btn">
                <Flag className="w-5 h-5" /> Report
              </button>
              {!blocked && (
                <button
                  type="button"
                  onClick={() => (user ? setAsking('block') : navigate('/auth', { state: { from: `/u/${username}` } }))}
                  className="btn"
                >
                  <Ban className="w-5 h-5" /> Block
                </button>
              )}
            </>
          )}
        </ProfileHeader>

        {blocked ? (
          <Empty icon={Ban} title={`You blocked @${profile.username}`} text="You do not see each other's clips and comments." />
        ) : clips.length === 0 ? (
          <Empty icon={Clapperboard} title="No clips yet" text={`@${profile.username} has not uploaded anything.`} />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-6">
            {clips.map((clip) => <ClipCard key={clip.id} clip={clip} />)}
          </div>
        )}
      </main>
      <Footer />

      {asking === 'report' && (
        <ReportModal
          person={{ id: creatorId, username: profile.username }}
          onClose={() => setAsking(null)}
          onBlocked={() => showBlocked(true)}
        />
      )}
      {asking === 'block' && (
        <BlockModal
          person={{ id: creatorId, username: profile.username }}
          onClose={() => setAsking(null)}
          onBlocked={() => showBlocked(true)}
        />
      )}
    </div>
  )
}

export default PublicProfile
