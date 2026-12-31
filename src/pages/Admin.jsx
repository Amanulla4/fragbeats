import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Flag, Lock, Mail, Trash2, Users, WifiOff } from 'lucide-react'
import AdminChallenges from '../components/AdminChallenges'
import AdminClipCash from '../components/AdminClipCash'
import AdminPeople from '../components/AdminPeople'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Modal from '../components/Modal'
import Navbar from '../components/Navbar'
import RemoveClipModal from '../components/RemoveClipModal'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'
import { useToast } from '../context/ToastContext'
import { timeAgo } from '../lib/format'
import { supabase } from '../lib/supabase'

const TABS = [
  { key: 'reports', name: 'Reports' },
  { key: 'challenges', name: 'Challenges' },
  { key: 'clipcash', name: 'ClipCash' },
  { key: 'messages', name: 'Messages' },
  { key: 'waitlist', name: 'Waitlist' },
]

// ["Spam", "Spam", "Other"] → "Spam (2), Other"
function summary(reasons) {
  const counts = {}
  for (const reason of reasons) counts[reason] = (counts[reason] || 0) + 1
  return Object.entries(counts)
    .map(([reason, count]) => (count > 1 ? `${reason} (${count})` : reason))
    .join(', ')
}

function Admin() {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [failure, setFailure] = useState(null)
  const [tab, setTab] = useState('reports')
  const [attempt, setAttempt] = useState(0)
  const [removing, setRemoving] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    supabase.rpc('admin_overview').then(({ data, error }) => {
      if (!active) return
      setData(data)
      setFailure(error ? (error.code === '42501' ? 'denied' : 'offline') : null)
    })
    return () => {
      active = false
    }
  }, [attempt])

  const drop = (key, id) =>
    setData((current) => ({ ...current, [key]: current[key].filter((item) => item.id !== id) }))

  async function keep(clip) {
    setBusy(true)
    const { error } = await supabase.rpc('admin_keep_clip', { p_clip: clip.id })
    setBusy(false)
    if (error) return toast.error('Could not save. Try again.')
    drop('reports', clip.id)
    toast.success('Clip kept, reports cleared')
  }

  async function deleteMessage() {
    setBusy(true)
    const { error } = await supabase.rpc('admin_delete_message', { p_id: deleting.id })
    setBusy(false)
    if (error) return toast.error('Could not delete. Try again.')
    drop('messages', deleting.id)
    setDeleting(null)
  }

  async function copyEmails() {
    try {
      await navigator.clipboard.writeText(data.waitlist.map((item) => item.email).join(', '))
      toast.success('Emails copied')
    } catch {
      toast.error('Could not copy.')
    }
  }

  return (
    <div className="min-h-screen">
      <SEO title="Admin" url="/admin" />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 md:px-8 pt-24 pb-20">
        {failure === 'denied' ? (
          <Empty icon={Lock} title="This page is for admins" text="Your account does not have access.">
            <Link to="/feed" className="btn btn-primary">Watch the feed</Link>
          </Empty>
        ) : failure ? (
          <Empty icon={WifiOff} title="The page could not be loaded" text="Check your connection.">
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="btn btn-primary">Try again</button>
          </Empty>
        ) : (
          <>
            <h1 className="text-4xl mb-5">Admin</h1>
            <div className="flex flex-wrap gap-2 mb-6">
              {TABS.map(({ key, name }) => (
                <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={tab === key} className="chip">
                  {name}{data?.[key] && ` (${data[key].length})`}
                </button>
              ))}
            </div>

            {!data && (
              <div className="flex flex-col gap-3 animate-pulse" aria-hidden="true">
                {[1, 2, 3].map((item) => <div key={item} className="h-24 rounded-lg bg-card" />)}
              </div>
            )}

            {data && tab === 'reports' && (
              data.reports.length === 0 ? (
                <Empty icon={Flag} title="No reported clips" text="When someone reports a clip, it shows up here and in your activity." />
              ) : (
                <ul className="divide-y divide-line">
                  {data.reports.map((clip) => (
                    <li key={clip.id} className="py-5 flex flex-col sm:flex-row gap-4">
                      <Link
                        to={`/clip/${clip.id}`}
                        aria-label={`Watch ${clip.title}`}
                        className="block w-full sm:w-52 aspect-video rounded-lg overflow-hidden bg-raised flex-shrink-0"
                      >
                        <Thumb clip={clip} />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <h2 className="text-lg break-words">
                          <Link to={`/clip/${clip.id}`} className="hover:text-accent">{clip.title}</Link>
                        </h2>
                        <p className="text-muted text-sm">
                          {clip.username ? <Link to={`/u/${clip.username}`} className="hover:text-ink">@{clip.username}</Link> : 'Deleted account'}, {clip.game}
                        </p>
                        <p className="mt-2 break-words">{summary(clip.reasons)}</p>
                        <p className="text-muted text-sm">
                          {clip.total} {clip.total === 1 ? 'report' : 'reports'}, {timeAgo(clip.latest)}
                        </p>
                        <div className="flex gap-2 mt-3">
                          <button type="button" onClick={() => keep(clip)} disabled={busy} className="btn">Keep clip</button>
                          <button type="button" onClick={() => setRemoving(clip)} disabled={busy} className="btn btn-danger">Remove clip</button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            )}

            {data && tab === 'reports' && <AdminPeople />}
            {data && tab === 'challenges' && <AdminChallenges />}
            {data && tab === 'clipcash' && <AdminClipCash />}

            {data && tab === 'messages' && (
              data.messages.length === 0 ? (
                <Empty icon={Mail} title="No messages" text="Messages from the contact form on the About page show up here." />
              ) : (
                <ul className="divide-y divide-line">
                  {data.messages.map((message) => (
                    <li key={message.id} className="py-5">
                      <p className="flex flex-wrap items-baseline gap-x-3">
                        <span className="font-semibold break-words min-w-0">{message.name}</span>
                        <span className="text-muted text-sm break-all">{message.email}</span>
                        <span className="text-muted text-sm">{timeAgo(message.created_at)}</span>
                      </p>
                      <p className="mt-2 whitespace-pre-wrap break-words">{message.message}</p>
                      <div className="flex gap-2 mt-3">
                        <a href={`mailto:${encodeURIComponent(message.email)}?subject=${encodeURIComponent('Your message to FragBeats')}`} className="btn">
                          <Mail className="w-5 h-5" /> Reply by email
                        </a>
                        <button type="button" onClick={() => setDeleting(message)} className="btn" aria-label="Delete message">
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )
            )}

            {data && tab === 'waitlist' && (
              data.waitlist.length === 0 ? (
                <Empty icon={Users} title="Nobody on the waitlist" text="People who join on the Waitlist page show up here." />
              ) : (
                <>
                  <button type="button" onClick={copyEmails} className="btn mb-3">
                    <Copy className="w-5 h-5" /> Copy all emails
                  </button>
                  <ul className="divide-y divide-line">
                    {data.waitlist.map((person) => (
                      <li key={person.email} className="py-3 flex flex-wrap gap-x-4">
                        <span className="font-semibold break-words min-w-0">{person.name}</span>
                        <span className="text-muted break-all">{person.email}</span>
                        <span className="text-muted sm:ml-auto">{timeAgo(person.created_at)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )
            )}
          </>
        )}
      </main>
      <Footer />

      {removing && (
        <RemoveClipModal
          clip={removing}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            drop('reports', removing.id)
            setRemoving(null)
          }}
        />
      )}
      {deleting && (
        <Modal title="Delete this message" onClose={() => setDeleting(null)}>
          <p className="text-muted">The message from {deleting.name} is deleted for good.</p>
          <button type="button" onClick={deleteMessage} disabled={busy} className="btn btn-danger w-full mt-5">
            Delete message
          </button>
        </Modal>
      )}
    </div>
  )
}

export default Admin
