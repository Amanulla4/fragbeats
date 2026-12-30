import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Trophy } from 'lucide-react'
import { formatNum } from '../lib/format'
import { supabase } from '../lib/supabase'
import Avatar from './Avatar'
import Verified from './Verified'

// How often this player won the weekly challenge.
function Wins({ userId }) {
  const [wins, setWins] = useState(0)

  useEffect(() => {
    let active = true
    supabase
      .from('challenges')
      .select('id', { count: 'exact', head: true })
      .eq('winner_user_id', userId)
      .then(({ count }) => active && setWins(count || 0))
    return () => {
      active = false
    }
  }, [userId])

  if (!wins) return null
  return (
    <Link to="/challenge" className="inline-flex items-center gap-1.5 mt-3 rounded-lg bg-raised px-2.5 py-1 font-semibold">
      <Trophy className="icon text-accent" aria-hidden="true" /> Weekly winner{wins > 1 && ` (${wins} times)`}
    </Link>
  )
}

function ProfileHeader({ userId, profile, note, stats, children }) {
  return (
    <header className="flex flex-col sm:flex-row gap-5 md:gap-8 pb-8 mb-6 border-b border-line">
      <Avatar url={profile.avatar_url} name={profile.username} className="w-24 h-24 md:w-28 md:h-28 text-4xl" />
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl break-all">
          @{profile.username} {profile.verified && <Verified />}
        </h1>
        {profile.bio && <p className="mt-1.5 max-w-xl break-words">{profile.bio}</p>}
        {note && <p className="text-muted text-sm mt-1 break-all">{note}</p>}
        <Wins userId={userId} />
        <dl className="flex flex-wrap gap-x-6 gap-y-1 mt-3">
          {stats.map(([value, label]) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <dt className="order-2 text-muted">{label}</dt>
              <dd className="font-semibold tabular-nums">{formatNum(value)}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-2 mt-5">{children}</div>
      </div>
    </header>
  )
}

export default ProfileHeader
