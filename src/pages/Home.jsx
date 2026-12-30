// src/pages/Home.jsx
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, Plus } from 'lucide-react'
import ChallengeBanner from '../components/ChallengeBanner'
import ClipCard, { ClipGridSkeleton } from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'
import TrackRow from '../components/TrackRow'
import { loadPeople } from '../lib/social'
import { supabase } from '../lib/supabase'
import { TRACKS } from '../lib/tracks'

const HERO_TRACK = TRACKS.find((track) => track.id === 'gaming-mode')

function Home() {
  const [clips, setClips] = useState(null)
  const [people, setPeople] = useState({})

  useEffect(() => {
    let active = true

    async function load() {
      const { data } = await supabase
        .from('clips')
        .select('*')
        .not('video_url', 'is', null)
        .order('views', { ascending: false })
        .limit(4)
      const names = await loadPeople((data || []).map((clip) => clip.user_id))
      if (!active) return
      setPeople(names)
      setClips(data || [])
    }

    load()
    return () => {
      active = false
    }
  }, [])

  const top = clips?.[0]

  return (
    <div className="min-h-screen">
      <SEO url="/" />
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 md:px-8 pt-24 md:pt-32">
        <section className="grid lg:grid-cols-[1.05fr_1fr] gap-10 lg:gap-16 items-center">
          <div>
            <h1 className="text-5xl sm:text-6xl xl:text-7xl" style={{ lineHeight: 0.98 }}>
              Your best clutch, with a beat behind it
            </h1>
            <p className="text-muted text-lg mt-5 max-w-lg">
              Upload a gaming clip, choose a beat, and share it with players across India. FragBeats is free.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link to="/upload" className="btn btn-primary !min-h-12 !px-6">
                <Plus className="w-5 h-5" /> Upload a clip
              </Link>
              <Link to="/feed" className="btn !min-h-12 !px-6">
                <Play className="w-5 h-5" /> Watch the feed
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-card overflow-hidden">
            <Link
              to={top ? `/clip/${top.id}` : '/explore'}
              aria-label={top ? `Watch ${top.title}` : 'Explore clips'}
              className="block relative aspect-video bg-raised"
            >
              {top && <Thumb clip={top} />}
              {top && (
                <span className="absolute inset-x-0 bottom-0 pt-12 px-4 pb-3 bg-gradient-to-t from-black/80 to-transparent text-white flex items-end justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block font-semibold truncate">{top.title}</span>
                    <span className="block text-sm text-white/75 truncate">
                      @{people[top.user_id]?.username || 'player'}, {top.game}
                    </span>
                  </span>
                  <Play className="w-7 h-7 flex-shrink-0" fill="currentColor" aria-hidden="true" />
                </span>
              )}
            </Link>
            <div className="px-4">
              <TrackRow track={HERO_TRACK} />
            </div>
          </div>
        </section>

        <ChallengeBanner className="mt-12 md:mt-16" />

        <section className="mt-16 md:mt-24">
          <div className="flex items-end justify-between gap-4 mb-6">
            <h2 className="text-3xl">Most watched</h2>
            <Link to="/explore" className="text-accent font-medium py-2 hover:underline">
              See all clips
            </Link>
          </div>
          {!clips ? (
            <ClipGridSkeleton />
          ) : clips.length === 0 ? (
            <Empty title="No clips yet" text="Upload the first one." />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-6">
              {clips.map((clip) => (
                <ClipCard key={clip.id} clip={clip} creator={people[clip.user_id]} />
              ))}
            </div>
          )}
        </section>

        <section className="mt-16 md:mt-24 pb-20 grid lg:grid-cols-[1fr_1.6fr] gap-6 lg:gap-16">
          <div>
            <h2 className="text-3xl">Beats made for clips</h2>
            <p className="text-muted mt-3 max-w-md">
              Eight original loops, free to use. The beat plays quieter than your game, so the action stays in front.
            </p>
            <Link to="/music" className="btn mt-5">
              Hear all beats
            </Link>
          </div>
          <div className="divide-y divide-line">
            {TRACKS.slice(0, 4).map((track) => (
              <TrackRow key={track.id} track={track} />
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}

export default Home
