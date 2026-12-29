import { useState } from 'react'

// A clip picture that falls back to its emoji when the picture is missing.
function Thumb({ clip, className = 'text-5xl' }) {
  const [broken, setBroken] = useState(false)

  if (!clip.thumbnail_url || broken) {
    return <span className={className}>{clip.emoji || '🎮'}</span>
  }

  return (
    <img
      src={clip.thumbnail_url}
      alt={clip.title || 'Clip'}
      loading="lazy"
      onError={() => setBroken(true)}
      className="w-full h-full object-cover"
    />
  )
}

export default Thumb
