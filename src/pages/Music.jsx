// src/pages/Music.jsx
import { useState } from 'react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import SEO from '../components/SEO'
import { useMusic } from '../context/MusicContext'
import { GENRE_COLORS, TRACKS, formatDuration } from '../lib/tracks'

const GENRES = ['All', ...Object.keys(GENRE_COLORS)]

function Music() {
  const { track: current, playing, toggle } = useMusic()
  const [activeGenre, setActiveGenre] = useState('All')
  const [search, setSearch] = useState('')

  const filtered = TRACKS.filter(
    (track) =>
      (activeGenre === 'All' || track.genre === activeGenre) &&
      track.name.toLowerCase().includes(search.trim().toLowerCase())
  )

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO title="Music" description="Free original beats for your gaming clips on FragBeats." url="/music" />
      <Navbar />

      <div className="max-w-4xl mx-auto px-5 md:px-8 pt-32 pb-16">
        <p className="text-cyan-400 text-xs tracking-widest uppercase mb-3">// MUSIC LIBRARY</p>
        <h1 className="font-black text-4xl md:text-5xl text-white mb-2" style={{ fontFamily: 'monospace' }}>
          Pick Your Beat 🎵
        </h1>
        <p className="text-slate-400 mb-8">
          Original loops, free for your clips. Choose one when you upload and it plays with your video.
        </p>

        <input
          type="search"
          placeholder="Search tracks..."
          aria-label="Search tracks"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="w-full bg-[#0b1425] border border-cyan-500/20 rounded-lg px-4 py-3 mb-6 text-white text-sm outline-none focus:border-cyan-400 placeholder-slate-500"
        />

        <div className="flex gap-3 flex-wrap mb-8">
          {GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setActiveGenre(genre)}
              className={`px-4 py-2 rounded-lg text-xs font-bold tracking-widest ${
                activeGenre === genre
                  ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black'
                  : 'bg-[#0b1425] border border-cyan-500/20 text-slate-400 hover:border-cyan-400'
              }`}
              style={{ fontFamily: 'monospace' }}
            >
              {genre}
            </button>
          ))}
        </div>

        {filtered.length === 0 && <p className="text-slate-400 text-center py-16">No tracks found</p>}

        <div className="flex flex-col gap-3">
          {filtered.map((track) => {
            const active = current?.id === track.id
            const color = GENRE_COLORS[track.genre]

            return (
              <button
                key={track.id}
                type="button"
                onClick={() => toggle(track)}
                aria-label={`${active && playing ? 'Pause' : 'Play'} ${track.name}`}
                className={`flex items-center gap-4 p-4 rounded-lg border text-left ${
                  active ? 'border-cyan-400 bg-cyan-500/10' : 'border-cyan-500/10 bg-[#0b1425] hover:border-cyan-400/40'
                }`}
              >
                <span
                  className={`w-10 h-10 rounded-full flex items-center justify-center text-sm flex-shrink-0 ${
                    active ? 'bg-gradient-to-r from-cyan-400 to-purple-500 text-black' : 'bg-[#040810] text-slate-400'
                  }`}
                >
                  {active && playing ? '⏸' : '▶'}
                </span>
                <span className={`flex-1 min-w-0 truncate font-bold text-sm ${active ? 'text-cyan-400' : 'text-white'}`}>
                  {track.name}
                </span>
                <span className="text-xs px-2 py-1 rounded font-bold" style={{ background: `${color}22`, color }}>
                  {track.genre}
                </span>
                <span className="text-slate-500 text-xs">{formatDuration(track.duration)}</span>
              </button>
            )
          })}
        </div>
      </div>
      <Footer />
    </div>
  )
}

export default Music
