import { useEffect, useState } from 'react'
import { useToast } from '../context/ToastContext'
import { addWeeks, weekLabel } from '../lib/challenge'
import { supabase } from '../lib/supabase'
import Modal from './Modal'

const WEEKS = 8

function EditModal({ week, item, onClose, onSaved }) {
  const toast = useToast()
  const [title, setTitle] = useState(item?.title || '')
  const [description, setDescription] = useState(item?.description || '')
  const [busy, setBusy] = useState(false)

  async function run(name, args, done) {
    setBusy(true)
    const { error } = await supabase.rpc(name, args)
    setBusy(false)
    if (error) {
      toast.error('Could not save. Try again.')
      return
    }
    toast.success(done)
    onSaved()
  }

  return (
    <Modal title={weekLabel(week)} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          run('admin_save_challenge', { p_week: week, p_title: title, p_description: description }, 'Challenge saved')
        }}
      >
        <label className="label" htmlFor="challenge-title">Challenge</label>
        <input
          id="challenge-title"
          required
          minLength={3}
          maxLength={60}
          placeholder="Best 1v4 clutch"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          className="field"
        />
        <label className="label mt-4" htmlFor="challenge-text">What should people upload?</label>
        <textarea
          id="challenge-text"
          rows={3}
          maxLength={200}
          placeholder="Any game. Show how you won against a full squad."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="field"
        />
        <button type="submit" disabled={busy || title.trim().length < 3} className="btn btn-primary w-full mt-5">Save challenge</button>
        {item && item.entries === 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run('admin_delete_challenge', { p_week: week }, 'Challenge deleted')}
            className="btn w-full mt-3 text-danger"
          >
            Delete challenge
          </button>
        )}
      </form>
    </Modal>
  )
}

// This week and the next ones, each with its challenge.
function AdminChallenges() {
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState(null)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_challenges').then(({ data, error }) => {
      if (!active) return
      setFailed(Boolean(error))
      if (data) setData(data)
    })
    return () => {
      active = false
    }
  }, [attempt])

  const reload = () => setAttempt((value) => value + 1)

  if (failed) return <button type="button" onClick={reload} className="btn">Could not load. Try again</button>
  if (!data) return <p className="text-muted">Loading…</p>

  return (
    <>
      <p className="text-muted mb-2">Each challenge starts on Monday and ends on Sunday night. People see it when its week begins.</p>
      <ul className="divide-y divide-line">
        {Array.from({ length: WEEKS }, (_, index) => {
          const week = addWeeks(data.week, index)
          const item = data.planned.find((plan) => plan.starts_on === week)
          return (
            <li key={week} className="py-4 flex items-center gap-4">
              <span className="flex-1 min-w-0">
                <span className="block text-muted text-sm">
                  {weekLabel(week)}{index === 0 && ', running now'}{index === 1 && ', next week'}
                </span>
                <span className={`block break-words ${item ? 'font-semibold' : 'text-muted'}`}>{item ? item.title : 'No challenge'}</span>
                {index === 0 && item && (
                  <span className="block text-muted text-sm">{item.entries} {item.entries === 1 ? 'entry' : 'entries'}</span>
                )}
              </span>
              <button
                type="button"
                onClick={() => setEditing({ week, item })}
                aria-label={`${item ? 'Edit' : 'Add'} ${weekLabel(week)}`}
                className="btn"
              >
                {item ? 'Edit' : 'Add'}
              </button>
            </li>
          )
        })}
      </ul>

      {editing && (
        <EditModal
          week={editing.week}
          item={editing.item}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </>
  )
}

export default AdminChallenges
