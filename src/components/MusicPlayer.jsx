import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { useMusic } from '../context/MusicContext'
import { formatDuration } from '../lib/tracks'
import Wave from './Wave'

// Appears once a beat is started.
function MusicPlayer() {
  const { track, playing, time, toggle, step, seek, close } = useMusic()

  if (!track) return null

  return (
    <>
      <div className="h-32 md:h-16" />

      <div className="keep-dark fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-40 border-t border-line bg-card">
        <div className="max-w-5xl mx-auto px-3 md:px-8 h-16 flex items-center gap-1 md:gap-3">
          <div className="w-28 md:w-44 min-w-0">
            <div className="font-semibold text-sm truncate">{track.name}</div>
            <div className="text-muted text-sm tabular-nums">
              {formatDuration(time)} / {formatDuration(track.duration)}
            </div>
          </div>

          <button type="button" onClick={() => step(-1)} className="icon-btn hidden sm:inline-flex" aria-label="Previous track">
            <SkipBack className="w-5 h-5" fill="currentColor" />
          </button>
          <button
            type="button"
            onClick={() => toggle(track)}
            className="btn btn-primary w-11 h-11 !p-0"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5" fill="currentColor" />}
          </button>
          <button type="button" onClick={() => step(1)} className="icon-btn" aria-label="Next track">
            <SkipForward className="w-5 h-5" fill="currentColor" />
          </button>

          <div className="relative flex-1 min-w-0">
            <input
              type="range"
              min="0"
              max={track.duration}
              step="0.5"
              value={Math.min(time, track.duration)}
              onChange={(event) => seek(Number(event.target.value))}
              className="peer absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              aria-label="Position"
            />
            <div className="pointer-events-none rounded peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
              <Wave track={track} progress={time / track.duration} className="h-9" />
            </div>
          </div>

          <button type="button" onClick={close} className="icon-btn" aria-label="Close player">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </>
  )
}

export default MusicPlayer
