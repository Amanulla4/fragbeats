import { useState } from 'react'
import { useToast } from '../context/ToastContext'
import { REMOVE_REASONS, removeClip } from '../lib/admin'
import Modal from './Modal'

// For admins. onRemoved runs after the clip is gone.
function RemoveClipModal({ clip, onClose, onRemoved }) {
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    const error = await removeClip(clip.id, reason)
    setBusy(false)

    if (error) {
      toast.error('Could not remove the clip. Try again.')
      return
    }
    toast.success('Clip removed')
    onRemoved()
  }

  return (
    <Modal title="Remove this clip" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="text-muted mb-4 break-words">
          "{clip.title}" is deleted for good, with its video, likes and comments. The creator sees the reason.
        </p>
        <label className="label" htmlFor="remove-reason">Reason</label>
        <select
          id="remove-reason"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="field"
        >
          <option value="" disabled>Choose a reason</option>
          {REMOVE_REASONS.map((text) => <option key={text}>{text}</option>)}
        </select>
        <button type="submit" disabled={busy || !reason} className="btn btn-danger w-full mt-5">
          {busy ? 'Removing…' : 'Remove clip'}
        </button>
      </form>
    </Modal>
  )
}

export default RemoveClipModal
