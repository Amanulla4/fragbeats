import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { HandCoins } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import Empty from './Empty'

function AdminClipCash() {
  const toast = useToast()
  const [list, setList] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_clipcash').then(({ data, error }) => {
      if (!active) return
      setFailed(Boolean(error))
      if (data) setList(data)
    })
    return () => {
      active = false
    }
  }, [attempt])

  async function change(item) {
    setBusy(true)
    const { error } = await supabase.rpc('admin_block_clipcash', { p_user: item.user_id, p_blocked: !item.blocked })
    setBusy(false)
    if (error) {
      toast.error('Could not save. Try again.')
      return
    }
    toast.success(item.blocked ? 'ClipCash allowed again' : 'ClipCash switched off')
    setAttempt((value) => value + 1)
  }

  if (failed) return <button type="button" onClick={() => setAttempt((value) => value + 1)} className="btn">Could not load. Try again</button>
  if (!list) return <p className="text-muted">Loading…</p>
  if (list.length === 0) return <Empty icon={HandCoins} title="Nobody uses ClipCash yet" text="Creators who turn it on show up here." />

  return (
    <>
      <p className="text-muted mb-2">Many "not found" payments can mean a creator denies real ones. Ask the fans before you act.</p>
      <ul className="divide-y divide-line">
        {list.map((item) => (
          <li key={item.user_id} className="py-4 flex items-center gap-4">
            <span className="flex-1 min-w-0">
              <Link to={`/u/${item.username}`} className="block font-semibold truncate hover:text-accent">@{item.username}</Link>
              <span className="block text-muted text-sm">
                {item.blocked ? 'Switched off by an admin' : item.is_on ? 'On' : 'Paused'}, {item.confirmed} confirmed, {item.declined} not found
              </span>
            </span>
            <button type="button" disabled={busy} onClick={() => change(item)} className={`btn ${item.blocked ? '' : 'btn-danger'}`}>
              {item.blocked ? 'Allow again' : 'Switch off'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export default AdminClipCash
