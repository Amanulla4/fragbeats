import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Heart } from 'lucide-react'
import { formatNum } from '../lib/format'
import { formatDuration } from '../lib/tracks'
import Thumb from './Thumb'
import Verified from './Verified'

// Rest the mouse on a cover, or hold a finger on it, to see the clip move.
function Cover({ clip }) {
  const [preview, setPreview] = useState(false)
  const timerRef = useRef(null)
  const heldRef = useRef(false)

  useEffect(() => () => clearTimeout(timerRef.current), [])

  function start(event) {
    heldRef.current = false
    const touch = event.pointerType === 'touch'
    timerRef.current = setTimeout(() => {
      heldRef.current = touch
      setPreview(true)
    }, 450)
  }

  function stop() {
    clearTimeout(timerRef.current)
    setPreview(false)
  }

  return (
    <div
      className="relative aspect-[4/3] rounded-lg overflow-hidden bg-raised select-none"
      style={{ WebkitTouchCallout: 'none' }}
      onPointerEnter={(event) => event.pointerType === 'mouse' && start(event)}
      onPointerDown={(event) => event.pointerType === 'touch' && start(event)}
      onPointerUp={(event) => event.pointerType === 'touch' && stop()}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(event) => heldRef.current && event.preventDefault()}
      onClick={(event) => {
        // Letting go after a preview does not open the clip.
        if (heldRef.current) event.preventDefault()
        heldRef.current = false
      }}
    >
      <Thumb clip={clip} />
      {preview && (
        <video
          src={clip.video_url}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      )}
      {clip.duration > 0 && (
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/75 px-1.5 text-sm font-medium text-white">
          {formatDuration(clip.duration)}
        </span>
      )}
    </div>
  )
}

function ClipCard({ clip, creator, liked, onLike, showGame = true }) {
  return (
    <article className="min-w-0">
      <Link to={`/clip/${clip.id}`} className="block" draggable={false}>
        <Cover clip={clip} />
        <h3 className="mt-2.5 text-base truncate" style={{ fontStretch: '100%', fontWeight: 600 }}>
          {clip.title || 'Untitled clip'}
        </h3>
      </Link>

      {creator && (
        <Link to={`/u/${creator.username}`} className="block text-muted text-sm truncate hover:text-ink">
          @{creator.username} {creator.verified && <Verified />}
        </Link>
      )}

      <div className="flex items-center gap-2.5 text-muted text-sm min-h-10">
        {showGame && <span className="truncate">{clip.game || 'Other'}</span>}
        <span className="flex items-center gap-1 ml-auto" title="Views">
          <Eye className="icon" aria-hidden="true" /> {formatNum(clip.views)}
        </span>
        {onLike ? (
          <button
            type="button"
            onClick={() => onLike(clip)}
            aria-label={liked ? 'Unlike' : 'Like'}
            aria-pressed={liked}
            className={`flex items-center gap-1 min-h-10 pl-1 ${liked ? 'text-like' : 'hover:text-ink'}`}
          >
            <Heart className="icon" fill={liked ? 'currentColor' : 'none'} /> {formatNum(clip.likes)}
          </button>
        ) : (
          <span className="flex items-center gap-1" title="Likes">
            <Heart className="icon" aria-hidden="true" /> {formatNum(clip.likes)}
          </span>
        )}
      </div>
    </article>
  )
}

export function ClipGridSkeleton({ count = 4, className = 'grid-cols-2 lg:grid-cols-4' }) {
  return (
    <div className={`grid gap-x-4 gap-y-6 ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="animate-pulse">
          <div className="aspect-[4/3] rounded-lg bg-raised" />
          <div className="mt-3 h-4 w-3/4 rounded bg-raised" />
          <div className="mt-2 h-3 w-1/2 rounded bg-raised" />
        </div>
      ))}
    </div>
  )
}

export default ClipCard
