import { useState } from 'react'
import { useMusic } from '../context/MusicContext'
import { TRACKS, formatDuration } from '../lib/tracks'

// Appears once a track is started.
function MusicPlayer() {
  const { track, playing, time, toggle, step, seek, close } = useMusic()
  const [expanded, setExpanded] = useState(false)

  if (!track) return null

  const iconButton = 'w-9 h-9 flex items-center justify-center text-slate-400 hover:text-white text-base'

  return (
    <>
      <div className="h-32 md:h-16" style={{ background: 'var(--bg)' }} />

      <div
        className="keep-dark fixed left-0 right-0 bottom-[calc(72px+env(safe-area-inset-bottom))] md:bottom-0 z-40 border-t border-cyan-500/20"
        style={{ background: 'rgba(4,8,16,0.97)' }}
      >
        {expanded && (
          <div className="border-b border-cyan-500/10 p-4 max-w-2xl mx-auto max-h-[50vh] overflow-y-auto">
            {TRACKS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item)}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg text-left text-xs font-bold ${
                  item.id === track.id ? 'bg-cyan-500/10 text-cyan-400' : 'text-white hover:bg-white/5'
                }`}
              >
                <span>
                  {item.id === track.id && playing ? '⏸' : '▶'} {item.name}
                </span>
                <span className="text-slate-500">{formatDuration(item.duration)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="max-w-4xl mx-auto px-4 py-2 flex items-center gap-2 md:gap-4">
          <div className="flex-1 min-w-0">
            <div className="text-white text-xs font-bold truncate">🎵 {track.name}</div>
            <div className="text-slate-500 text-xs truncate">
              {formatDuration(time)} / {formatDuration(track.duration)}
            </div>
          </div>

          <button type="button" onClick={() => step(-1)} className={iconButton} aria-label="Previous track">
            ⏮
          </button>
          <button
            type="button"
            onClick={() => toggle(track)}
            className="w-10 h-10 rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 flex items-center justify-center text-black text-sm"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? '⏸' : '▶'}
          </button>
          <button type="button" onClick={() => step(1)} className={iconButton} aria-label="Next track">
            ⏭
          </button>

          <input
            type="range"
            min="0"
            max={track.duration}
            step="0.5"
            value={Math.min(time, track.duration)}
            onChange={(event) => seek(Number(event.target.value))}
            className="hidden md:block flex-1 accent-cyan-400"
            aria-label="Position"
          />

          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            className={iconButton}
            aria-label={expanded ? 'Hide tracks' : 'Show tracks'}
            aria-expanded={expanded}
          >
            {expanded ? '▾' : '▴'}
          </button>
          <button type="button" onClick={close} className={iconButton} aria-label="Close player">
            ✕
          </button>
        </div>
      </div>
    </>
  )
}

export default MusicPlayer
