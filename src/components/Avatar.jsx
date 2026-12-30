import { useState } from 'react'
import { User } from 'lucide-react'

// Every name keeps its own colour.
const COLORS = ['#2f6fed', '#8b4fe0', '#c2417c', '#b4541a', '#0f7f6e', '#5866a8']

function colorOf(name) {
  const sum = [...name].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  return COLORS[sum % COLORS.length]
}

function Avatar({ url, name, className = 'w-10 h-10 text-base' }) {
  const [brokenUrl, setBrokenUrl] = useState(null)

  return (
    <span
      className={`rounded-full flex items-center justify-center font-semibold flex-shrink-0 overflow-hidden ${className}`}
      style={name ? { background: colorOf(name), color: '#ffffff' } : { background: 'var(--raised)', color: 'var(--muted)' }}
    >
      {url && url !== brokenUrl ? (
        <img src={url} alt="" onError={() => setBrokenUrl(url)} className="w-full h-full object-cover" />
      ) : (
        name?.[0]?.toUpperCase() || <User className="w-1/2 h-1/2" />
      )}
    </span>
  )
}

export default Avatar
