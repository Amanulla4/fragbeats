import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'

function DeleteAccount() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const word = profile?.username || 'delete'

  async function remove() {
    setBusy(true)

    const { data: files } = await supabase.storage.from('clips').list('', { search: user.id, limit: 1000 })
    const mine = (files || []).map((file) => file.name).filter((name) => name.startsWith(user.id))
    if (mine.length > 0) await supabase.storage.from('clips').remove(mine)

    const { error } = await supabase.rpc('delete_account')
    if (error) {
      toast.error('Could not delete the account. Try again.')
      setBusy(false)
      return
    }

    navigate('/')
    await signOut()
    toast.show('Your account was deleted')
  }

  return (
    <div className="pt-4">
      <div className="text-danger font-semibold">Delete account</div>
      <p className="text-muted text-sm mt-0.5 mb-3">
        Deletes your profile, clips, comments and likes for good. This cannot be undone.
      </p>
      {open ? (
        <div className="flex flex-col gap-3 max-w-sm">
          <label htmlFor="confirm" className="text-muted text-sm">
            Type <b className="text-ink">{word}</b> to confirm
          </label>
          <input
            id="confirm"
            value={typed}
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => setTyped(event.target.value)}
            className="field"
          />
          <div className="flex gap-3">
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className="btn">
              Cancel
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy || typed.trim() !== word}
              className="btn btn-danger"
            >
              {busy ? 'Deleting...' : 'Delete for good'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn text-danger"
        >
          Delete my account
        </button>
      )}
    </div>
  )
}

export default DeleteAccount
