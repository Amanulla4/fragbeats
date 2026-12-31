import { useState } from 'react'
import { useToast } from '../context/ToastContext'
import { setBlock } from '../lib/safety'
import Modal from './Modal'

function BlockModal({ person, onClose, onBlocked }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  async function block() {
    setBusy(true)
    const error = await setBlock(person.id, true)
    setBusy(false)
    if (error) {
      toast.error('Could not block. Try again.')
      return
    }
    toast.success(`@${person.username} is blocked`)
    onClose()
    onBlocked()
  }

  return (
    <Modal title={`Block @${person.username}`} onClose={onClose}>
      <p className="text-muted">
        While you are logged in, you no longer see each other's clips and comments. They cannot follow you, like your
        clips or comment on them. They are not told.
      </p>
      <button type="button" onClick={block} disabled={busy} className="btn btn-danger w-full mt-5">
        {busy ? 'Blocking…' : 'Block'}
      </button>
    </Modal>
  )
}

export default BlockModal
