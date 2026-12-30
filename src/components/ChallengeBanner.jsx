import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Swords } from 'lucide-react'
import { loadChallenge, timeLeft } from '../lib/challenge'

// Shows nothing in a week without a challenge.
function ChallengeBanner({ className = '' }) {
  const [challenge, setChallenge] = useState(null)

  useEffect(() => {
    let active = true
    loadChallenge()
      .then((data) => active && setChallenge(data.current))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  if (!challenge) return null

  const entries = challenge.entries === 0 ? 'No entries yet' : `${challenge.entries} ${challenge.entries === 1 ? 'entry' : 'entries'}`

  return (
    <Link
      to="/challenge"
      className={`flex items-center gap-4 rounded-xl border border-line bg-card px-4 py-3.5 hover:border-accent ${className}`}
    >
      <Swords className="w-7 h-7 text-accent flex-shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span className="flex-1 min-w-0">
        <span className="block text-muted text-sm">Challenge of the week</span>
        <span className="block text-lg font-semibold leading-tight break-words">{challenge.title}</span>
        <span className="block text-muted text-sm mt-0.5">{timeLeft(challenge.ends_at)}, {entries.toLowerCase()}</span>
      </span>
      <ChevronRight className="w-5 h-5 text-muted flex-shrink-0" aria-hidden="true" />
    </Link>
  )
}

export default ChallengeBanner
