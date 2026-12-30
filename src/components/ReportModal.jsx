import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'
import Modal from './Modal'

const REASONS = [
  'Inappropriate content',
  'Hate speech or harassment',
  'Fake or misleading',
  'Violence or gore',
  'Spam or repeated content',
  'Other',
]

function ReportModal({ clip, onClose }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)

  async function send(event) {
    event.preventDefault()
    if (!user) {
      navigate('/auth', { state: { from: `/clip/${clip.id}` } })
      return
    }

    setBusy(true)
    const { error } = await supabase.from('reports').insert({ user_id: user.id, clip_id: clip.id, reason })
    setBusy(false)

    if (error && error.code !== '23505') {
      toast.error('Could not send the report. Try again.')
      return
    }
    toast.success(error ? 'You already reported this clip' : 'Report sent. Thank you.')
    onClose()
  }

  return (
    <Modal title="Report this clip" onClose={onClose}>
      <form onSubmit={send}>
        <p className="text-muted mb-2">What is wrong with it?</p>
        {REASONS.map((text) => (
          <label key={text} className="flex items-center gap-3 min-h-11 cursor-pointer">
            <input
              type="radio"
              name="reason"
              required
              checked={reason === text}
              onChange={() => setReason(text)}
              className="w-5 h-5 accent-accent"
            />
            {text}
          </label>
        ))}
        <button type="submit" disabled={busy || !reason} className="btn btn-danger w-full mt-4">
          {busy ? 'Sending…' : 'Send report'}
        </button>
      </form>
    </Modal>
  )
}

export default ReportModal
