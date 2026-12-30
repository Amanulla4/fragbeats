// src/pages/Music.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import TrackRow from '../components/TrackRow'
import { GENRES, TRACKS } from '../lib/tracks'

function Music() {
  const [genre, setGenre] = useState('All')
  const tracks = TRACKS.filter((track) => genre === 'All' || track.genre === genre)

  return (
    <div className="min-h-screen">
      <SEO title="Music" description="Free original beats for your gaming clips on FragBeats." url="/music" />
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl">Beats</h1>
        <p className="text-muted mt-2 mb-6">
          Original loops, free for your clips. Choose one when you{' '}
          <Link to="/upload" className="text-accent hover:underline">
            upload
          </Link>{' '}
          and it plays with your video.
        </p>

        <div className="flex gap-2 flex-wrap mb-4">
          {['All', ...GENRES].map((name) => (
            <button key={name} type="button" onClick={() => setGenre(name)} aria-pressed={genre === name} className="chip">
              {name}
            </button>
          ))}
        </div>

        <div className="divide-y divide-line">
          {tracks.map((track) => (
            <TrackRow key={track.id} track={track} />
          ))}
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Music
