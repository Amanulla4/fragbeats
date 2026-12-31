import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { loadBlocks, setBlock } from '../lib/safety'
import Avatar from './Avatar'

// The list in the settings.
function BlockedPlayers() {
  const toast = useToast()
  const [people, setPeople] = useState(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    loadBlocks()
      .then((list) => active && setPeople(list))
      .catch(() => active && setFailed(true))
    return () => {
      active = false
    }
  }, [])

  async function unblock(person) {
    setBusy(true)
    const error = await setBlock(person.user_id, false)
    setBusy(false)
    if (error) {
      toast.error('Could not unblock. Try again.')
      return
    }
    setPeople((list) => list.filter((item) => item.user_id !== person.user_id))
  }

  return (
    <div className="py-4 border-b border-line">
      <div className="font-semibold">Blocked players</div>
      {failed && <p className="text-muted text-sm mt-0.5">The list could not be loaded.</p>}
      {people?.length === 0 && (
        <p className="text-muted text-sm mt-0.5">Nobody. You can block a player on their profile.</p>
      )}
      <ul>
        {people?.map((person) => (
          <li key={person.user_id} className="flex items-center gap-3 mt-3">
            <Avatar url={person.avatar_url} name={person.username} className="w-9 h-9 text-sm" />
            <Link to={`/u/${person.username}`} className="flex-1 min-w-0 truncate font-medium hover:text-accent">
              @{person.username || 'player'}
            </Link>
            <button type="button" disabled={busy} onClick={() => unblock(person)} className="btn">Unblock</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default BlockedPlayers
