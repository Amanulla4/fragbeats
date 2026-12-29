import { useState } from 'react'

function Avatar({ url, name, className = 'w-10 h-10 text-sm' }) {
  const [brokenUrl, setBrokenUrl] = useState(null)

  return (
    <div
      className={`rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 flex items-center justify-center font-black text-black flex-shrink-0 overflow-hidden ${className}`}
    >
      {url && url !== brokenUrl ? (
        <img
          src={url}
          alt={name || 'Avatar'}
          onError={() => setBrokenUrl(url)}
          className="w-full h-full object-cover"
        />
      ) : (
        name?.[0]?.toUpperCase() || '🎮'
      )}
    </div>
  )
}

export default Avatar
