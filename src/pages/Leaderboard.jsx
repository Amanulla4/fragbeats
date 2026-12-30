// src/pages/Leaderboard.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import Avatar from '../components/Avatar'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'
import Verified from '../components/Verified'
import { formatNum } from '../lib/format'
import { loadPeople } from '../lib/social'
import { supabase } from '../lib/supabase'

const TABS = ['Creators', 'Clips']

function Row({ rank, to, picture, title, text, value, unit }) {
  const first = rank === 1
  return (
    <li>
      <Link to={to} className="flex items-center gap-3 md:gap-5 py-3 hover:bg-card -mx-3 px-3 rounded-lg">
        <span
          className={`w-9 md:w-12 text-center tabular-nums ${first ? 'text-5xl text-accent' : rank <= 3 ? 'text-3xl' : 'text-xl text-muted'}`}
          style={{ fontStretch: '70%', fontWeight: 700, lineHeight: 1 }}
        >
          {rank}
        </span>
        {picture}
        <span className="flex-1 min-w-0">
          <span className="block font-semibold truncate">{title}</span>
          <span className="block text-muted text-sm truncate">{text}</span>
        </span>
        <span className="text-right">
          <span className="block font-semibold tabular-nums">{formatNum(value)}</span>
          <span className="block text-muted text-sm">{value === 1 ? unit : `${unit}s`}</span>
        </span>
      </Link>
    </li>
  )
}

function Leaderboard() {
  const [activeTab, setActiveTab] = useState('Creators')
  const [creators, setCreators] = useState([])
  const [clips, setClips] = useState([])
  const [people, setPeople] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchLeaderboard() {

    const { data: followData } = await supabase.from('follows').select('following_id')
    const followerMap = {}

    ;(followData || []).forEach((follow) => {
      followerMap[follow.following_id] = (followerMap[follow.following_id] || 0) + 1
    })

    const { data: profileData } = await supabase
      .from('profiles')
      .select('user_id, username, bio, verified, avatar_url')

    const { data: clipData } = await supabase
      .from('clips')
      .select('user_id, views, likes, video_url')

    const clipStats = {}

    ;(clipData || []).forEach((clip) => {
      if (!clip.user_id) return
      if (!clipStats[clip.user_id]) clipStats[clip.user_id] = { clips: 0, views: 0, likes: 0 }
      if (clip.video_url) clipStats[clip.user_id].clips += 1
      clipStats[clip.user_id].views += clip.views || 0
      clipStats[clip.user_id].likes += clip.likes || 0
    })

    const mergedCreators = (profileData || [])
      .filter((profile) => profile.username)
      .map((profile) => ({
        ...profile,
        followers: followerMap[profile.user_id] || 0,
        clips: clipStats[profile.user_id]?.clips || 0,
        views: clipStats[profile.user_id]?.views || 0,
        likes: clipStats[profile.user_id]?.likes || 0,
      }))
      .sort((a, b) => {
        if (b.followers !== a.followers) return b.followers - a.followers
        if (b.views !== a.views) return b.views - a.views
        return b.likes - a.likes
      })
      .slice(0, 10)

    setCreators(mergedCreators)

    const { data: topClips, error: clipsError } = await supabase
      .from('clips')
      .select('*')
      .not('video_url', 'is', null)
      .order('views', { ascending: false })
      .limit(10)

    if (clipsError) {
      console.error('Leaderboard clips error:', clipsError.message)
      setClips([])
      setLoading(false)
      return
    }

    setPeople(await loadPeople((topClips || []).map((clip) => clip.user_id)))
    setClips(topClips || [])
    setLoading(false)
    }

    fetchLeaderboard()
  }, [])

  const rows = activeTab === 'Creators' ? creators : clips

  return (
    <div className="min-h-screen">
      <SEO title="Leaderboard" description="Top gaming creators and clips on FragBeats." url="/leaderboard" />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-5">Leaderboard</h1>

        <div className="flex gap-2 mb-5">
          {TABS.map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab} className="chip">
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex flex-col gap-3 animate-pulse" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((item) => <div key={item} className="h-14 rounded-lg bg-card" />)}
          </div>
        ) : rows.length === 0 ? (
          <Empty icon={Trophy} title="Nobody here yet" text="Upload a clip and take first place.">
            <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
          </Empty>
        ) : (
          <ol>
            {activeTab === 'Creators'
              ? creators.map((creator, index) => (
                  <Row
                    key={creator.user_id}
                    rank={index + 1}
                    to={`/u/${creator.username}`}
                    picture={<Avatar url={creator.avatar_url} name={creator.username} className="w-11 h-11 text-lg" />}
                    title={<>@{creator.username} {creator.verified && <Verified />}</>}
                    text={`${creator.clips} ${creator.clips === 1 ? 'clip' : 'clips'}, ${formatNum(creator.views)} views`}
                    value={creator.followers}
                    unit="follower"
                  />
                ))
              : clips.map((clip, index) => (
                  <Row
                    key={clip.id}
                    rank={index + 1}
                    to={`/clip/${clip.id}`}
                    picture={<span className="w-20 aspect-video rounded overflow-hidden bg-raised flex-shrink-0"><Thumb clip={clip} /></span>}
                    title={clip.title || 'Untitled clip'}
                    text={`@${people[clip.user_id]?.username || 'player'}, ${clip.game || 'Other'}`}
                    value={clip.views || 0}
                    unit="view"
                  />
                ))}
          </ol>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Leaderboard
