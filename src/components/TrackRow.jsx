import { Pause, Play } from 'lucide-react'
import { useMusic } from '../context/MusicContext'
import { formatDuration } from '../lib/tracks'
import Wave from './Wave'

function TrackRow({ track, children }) {
  const { track: current, playing, time, toggle } = useMusic()
  const active = current?.id === track.id
  const on = active && playing

  return (
    <div className="flex items-center gap-3 md:gap-5 py-3">
      <button
        type="button"
        onClick={() => toggle(track)}
        aria-label={`${on ? 'Pause' : 'Play'} ${track.name}`}
        className={`btn w-12 h-12 !p-0 flex-shrink-0 ${on ? 'btn-primary' : ''}`}
      >
        {on ? <Pause className="w-5 h-5" fill="currentColor" /> : <Play className="w-5 h-5" fill="currentColor" />}
      </button>

      <div className="w-32 md:w-48 flex-shrink-0 min-w-0">
        <div className="font-semibold truncate">{track.name}</div>
        <div className="text-muted text-sm">
          {track.genre}, {formatDuration(track.duration)}
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <Wave track={track} progress={active ? time / track.duration : 0} className="h-9" />
      </div>

      {children}
    </div>
  )
}

export default TrackRow
