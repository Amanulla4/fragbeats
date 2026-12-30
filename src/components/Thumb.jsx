import { useState } from 'react'
import { Gamepad2 } from 'lucide-react'

// Some older clips have a black picture.
function isBlack(image) {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 9
  const context = canvas.getContext('2d')
  try {
    context.drawImage(image, 0, 0, 16, 9)
    const { data } = context.getImageData(0, 0, 16, 9)
    return data.every((value, index) => index % 4 === 3 || value < 14)
  } catch {
    return false
  }
}

// A clip's picture, or a frame of the video when the picture is no use.
function Thumb({ clip }) {
  const [useless, setUseless] = useState(false)
  const [broken, setBroken] = useState(false)

  if (clip.thumbnail_url && !useless) {
    return (
      <img
        src={clip.thumbnail_url}
        alt=""
        loading="lazy"
        crossOrigin="anonymous"
        onLoad={(event) => isBlack(event.currentTarget) && setUseless(true)}
        onError={() => setUseless(true)}
        className="w-full h-full object-cover"
      />
    )
  }

  if (clip.video_url && !broken) {
    return (
      <video
        src={`${clip.video_url}#t=4`}
        muted
        playsInline
        preload="metadata"
        onError={() => setBroken(true)}
        className="w-full h-full object-cover pointer-events-none"
      />
    )
  }

  return (
    <span className="w-full h-full flex items-center justify-center text-muted">
      <Gamepad2 className="w-1/4 h-1/4 min-w-6" />
    </span>
  )
}

export default Thumb
