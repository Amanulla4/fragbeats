// src/pages/PublicProfile.jsx
import { useState, useEffect } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { formatNum } from '../lib/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { setFollow } from '../lib/social'
import Avatar from '../components/Avatar'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'

const gameColors = {
  BGMI: '#00f5ff',
  Valorant: '#bf00ff',
  'Free Fire': '#ff6b35',
  'COD Mobile': '#ff2d55',
  'GTA V': '#ffd700',
  Other: '#00f5ff',
}

function ClipGrid({ clips, navigate }) {
  if (clips.length === 0) {
    return (
      <div className="text-center py-20 border border-cyan-500/10 rounded-xl bg-[#0b1425]">
        <div className="text-5xl mb-4">🎮</div>
        <p className="text-slate-400 text-sm tracking-widest">NO PUBLIC CLIPS YET</p>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {clips.map((clip) => {
        const color = clip.color || gameColors[clip.game] || '#00f5ff'

        return (
          <button
            key={clip.id}
            type="button"
            onClick={() => navigate(`/clip/${clip.id}`)}
            className="bg-[#0b1425] border border-cyan-500/10 rounded-lg overflow-hidden hover:-translate-y-1 transition-all duration-300 hover:border-cyan-400/30 group text-left"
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
                <span className="text-slate-500 text-xs">❤️ {clip.likes || 0}</span>
              </div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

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
  }, [username])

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

  const totalViews = clips.reduce((sum, clip) => sum + (clip.views || 0), 0)
  const totalLikes = clips.reduce((sum, clip) => sum + (clip.likes || 0), 0)
  const isOwnProfile = user?.id === profile?.user_id

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>
        <Navbar />
        <div
          className="text-cyan-400 text-xs tracking-widest animate-pulse"
          style={{ fontFamily: 'monospace' }}
        >
          LOADING CREATOR...
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-5" style={{ background: 'var(--bg)' }}>
        <SEO title="Creator Not Found" url={`/u/${username}`} />
        <Navbar />
        <div className="text-center">
          <div className="text-5xl mb-4">💀</div>
          <p className="text-slate-400 text-sm tracking-widest mb-4">CREATOR NOT FOUND</p>
          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="text-cyan-400 text-xs tracking-widest"
          >
            ← BACK TO EXPLORE
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO
        title={`@${profile.username}`}
        description={profile.bio || `Check out @${profile.username}'s gaming clips on FragBeats.`}
        image={profile.avatar_url || undefined}
        url={`/u/${profile.username}`}
        type="profile"
      />
      <Navbar />

      <div className="max-w-4xl mx-auto px-5 md:px-8 pt-32 pb-44 md:pb-24">
        <div className="bg-[#0b1425] border border-cyan-500/20 rounded-xl p-6 md:p-8 mb-8 relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6">
            <Avatar url={profile.avatar_url} name={profile.username} className="w-24 h-24 text-4xl" />

            <div className="flex-1 text-center md:text-left">
              <div className="flex items-center gap-2 justify-center md:justify-start mb-1">
                <h1
                  className="break-all font-black text-2xl text-white tracking-widest"
                  style={{ fontFamily: 'monospace' }}
                >
                  @{profile.username}
                </h1>
                {profile.verified && <span title="Verified Creator" className="text-xl">✅</span>}
              </div>

              <p className="text-cyan-400 text-sm mb-1 tracking-widest">
                FragBeats Creator
                {profile.verified && (
                  <span className="text-xs bg-cyan-500/20 text-cyan-400 px-2 py-0.5 rounded ml-1">
                    VERIFIED
                  </span>
                )}
              </p>

              {profile.bio && <p className="text-slate-400 text-sm mb-2">{profile.bio}</p>}

              <div className="flex gap-3 mt-4 justify-center md:justify-start flex-wrap">
                {isOwnProfile ? (
                  <button
                    type="button"
                    onClick={() => navigate('/profile')}
                    className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-5 py-2 rounded font-black text-xs tracking-widest hover:brightness-110 transition-all duration-200"
                    style={{ fontFamily: 'monospace' }}
                  >
                    EDIT YOUR PROFILE
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFollow}
                    disabled={busy}
                    className={`px-5 py-2 rounded font-black text-xs tracking-widest transition-all duration-200 disabled:opacity-50 ${
                      following
                        ? 'border border-cyan-500/20 text-slate-400 hover:border-red-400 hover:text-red-400'
                        : 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black hover:brightness-110'
                    }`}
                    style={{ fontFamily: 'monospace' }}
                  >
                    {following ? 'FOLLOWING ✓' : '+ FOLLOW'}
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 mt-8 pt-8 border-t border-cyan-500/10">
            {[
              { label: 'Clips', value: clips.length },
              { label: 'Views', value: formatNum(totalViews) },
              { label: 'Likes', value: formatNum(totalLikes) },
              { label: 'Followers', value: formatNum(followerCount) },
            ].map((stat) => (
              <div key={stat.label} className="text-center">
                <div
                  className="font-black text-2xl bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent"
                  style={{ fontFamily: 'monospace' }}
                >
                  {stat.value}
                </div>
                <div className="text-slate-500 text-xs tracking-widest uppercase mt-1">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 mb-6">
          <h2
            className="font-black text-white tracking-widest text-lg"
            style={{ fontFamily: 'monospace' }}
          >
            PUBLIC CLIPS
          </h2>

          <button
            type="button"
            onClick={() => navigate('/explore')}
            className="text-cyan-400 text-xs tracking-widest hover:text-cyan-300 transition-colors duration-200"
          >
            EXPLORE →
          </button>
        </div>

        <ClipGrid clips={clips} navigate={navigate} />
      </div>

      <Footer />
    </div>
  )
}

export default PublicProfile
