// src/pages/Collections.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, WifiOff } from 'lucide-react'
import ClipCard, { ClipGridSkeleton } from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { GAMES } from '../lib/games'
import { supabase } from '../lib/supabase'

function Collections() {
  const [clips, setClips] = useState([])
  const [status, setStatus] = useState('loading')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true

    supabase
      .from('clips')
      .select('*')
      .not('video_url', 'is', null)
      .order('views', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return
        setClips(data || [])
        setStatus(error ? 'error' : 'ready')
      })

    return () => {
      active = false
    }
  }, [attempt])

  const shelves = GAMES.map((game) => ({
    game,
    clips: clips.filter((clip) => (GAMES.includes(clip.game) ? clip.game : 'Other') === game),
  })).filter((shelf) => shelf.clips.length > 0)

  return (
    <div className="min-h-screen">
      <SEO title="Games" description="Gaming clips by game on FragBeats." url="/collections" />
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl mb-8">Clips by game</h1>

        {status === 'loading' && <ClipGridSkeleton />}
        {status === 'error' && (
          <Empty icon={WifiOff} title="Clips could not be loaded" text="Check your connection.">
            <button
              type="button"
              onClick={() => { setStatus('loading'); setAttempt((value) => value + 1) }}
              className="btn btn-primary"
            >
              Try again
            </button>
          </Empty>
        )}
        {status === 'ready' && shelves.length === 0 && (
          <Empty icon={Clapperboard} title="No clips yet" text="Upload the first one.">
            <Link to="/upload" className="btn btn-primary">Upload a clip</Link>
          </Empty>
        )}

        <div className="flex flex-col gap-10">
          {shelves.map((shelf) => (
            <section key={shelf.game}>
              <div className="flex items-baseline justify-between gap-4 mb-4">
                <h2 className="text-2xl">{shelf.game}</h2>
                <Link to={`/explore?game=${encodeURIComponent(shelf.game)}`} className="text-accent font-medium py-1 hover:underline">
                  See {shelf.clips.length === 1 ? '1 clip' : `all ${shelf.clips.length} clips`}
                </Link>
              </div>
              <div className="no-scrollbar flex gap-4 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0">
                {shelf.clips.slice(0, 10).map((clip) => (
                  <div key={clip.id} className="w-44 md:w-64 flex-shrink-0">
                    <ClipCard clip={clip} showGame={false} />
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Collections
