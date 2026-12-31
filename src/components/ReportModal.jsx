import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { setBlock } from '../lib/safety'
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

// Reports a clip, a comment or a player. person is who made it: { id, username }
function ReportModal({ clip, comment, person, onClose, onBlocked }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [block, setBlocked] = useState(false)
  const [busy, setBusy] = useState(false)
  const what = clip ? 'this clip' : comment ? 'this comment' : `@${person.username}`

  async function send(event) {
    event.preventDefault()
    if (!user) {
      navigate('/auth', { state: { from: pathname } })
      return
    }

    setBusy(true)
    const { error } = clip
      ? await supabase.from('reports').insert({ user_id: user.id, clip_id: clip.id, reason })
      : await supabase.rpc('report_user', { p_user: person.id, p_reason: reason, p_comment: comment?.id ?? null })
    const already = error?.code === '23505'

    if (error && !already) {
      setBusy(false)
      toast.error('Could not send the report. Try again.')
      return
    }

    const notBlocked = block && (await setBlock(person.id, true))
    setBusy(false)
    if (notBlocked) toast.error('Report sent, but blocking did not work. Try it on their profile.')
    else if (block) toast.success(`Report sent. @${person.username} is blocked.`)
    else toast.success(already ? 'You already reported this clip' : 'Report sent. Thank you.')

    onClose()
    if (block && !notBlocked) onBlocked?.(person.id)
  }

  return (
    <Modal title={`Report ${what}`} onClose={onClose}>
      <form onSubmit={send}>
        <p className="text-muted mb-2">What is wrong?</p>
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
        {user && person?.username && (
          <label className="flex items-center gap-3 min-h-11 mt-2 pt-2 border-t border-line cursor-pointer">
            <input
              type="checkbox"
              checked={block}
              onChange={(event) => setBlocked(event.target.checked)}
              className="w-5 h-5 accent-accent flex-shrink-0"
            />
            <span className="min-w-0 break-words">Also block @{person.username}</span>
          </label>
        )}
        <button type="submit" disabled={busy || !reason} className="btn btn-danger w-full mt-4">
          {busy ? 'Sending…' : 'Send report'}
        </button>
      </form>
    </Modal>
  )
}

export default ReportModal
