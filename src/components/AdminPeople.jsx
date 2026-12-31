import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../context/ToastContext'
import { timeAgo } from '../lib/format'
import { supabase } from '../lib/supabase'

// Reported and suspended players, under the reported clips.
function AdminPeople() {
  const toast = useToast()
  const [people, setPeople] = useState([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_people').then(({ data, error }) => {
      if (!active) return
      setFailed(Boolean(error))
      if (data) setPeople(data)
    })
    return () => {
      active = false
    }
  }, [attempt])

  const reload = () => setAttempt((value) => value + 1)

  async function run(name, args, done) {
    setBusy(true)
    const { error } = await supabase.rpc(name, args)
    setBusy(false)
    if (error) toast.error(error.code === '23514' ? 'Admins cannot be suspended.' : 'Could not save. Try again.')
    else toast.success(done)
    reload()
  }

  if (failed) return <button type="button" onClick={reload} className="btn mt-8">Reported players could not be loaded. Try again</button>
  if (people.length === 0) return null

  return (
    <section className="mt-10">
      <h2 className="text-2xl">Players</h2>
      <ul className="divide-y divide-line">
        {people.map((person) => (
          <li key={person.user_id} className="py-5">
            <p className="flex flex-wrap items-baseline gap-x-3">
              <Link to={`/u/${person.username}`} className="font-semibold break-all hover:text-accent">
                @{person.username || 'player'}
              </Link>
              {person.suspended && <span className="text-danger text-sm font-semibold">Suspended</span>}
            </p>
            <ul className="mt-2 flex flex-col gap-3">
              {person.reports.map((report) => (
                <li key={report.id}>
                  {report.comment && <p className="border-l-2 border-line pl-3 break-words">{report.comment}</p>}
                  <p className="text-muted text-sm mt-1">
                    {report.reason}, {timeAgo(report.created_at)}
                    {report.comment && !report.comment_id && ', comment deleted'}
                    {report.comment_id && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => run('admin_delete_comment', { p_id: report.comment_id }, 'Comment deleted')}
                        className="text-danger font-medium ml-3 min-h-9"
                      >
                        Delete comment
                      </button>
                    )}
                  </p>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2 mt-3">
              {person.reports.length > 0 && (
                <button type="button" disabled={busy} onClick={() => run('admin_clear_person', { p_user: person.user_id }, 'Reports cleared')} className="btn">
                  Clear reports
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => run('admin_suspend', { p_user: person.user_id, p_on: !person.suspended }, person.suspended ? 'Account is open again' : 'Account suspended')}
                className={`btn ${person.suspended ? '' : 'btn-danger'}`}
              >
                {person.suspended ? 'End suspension' : 'Suspend account'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default AdminPeople
