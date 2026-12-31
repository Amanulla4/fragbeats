import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { agreeToTerms, loadStanding } from '../lib/safety'
import Modal from './Modal'

const OPEN_PAGES = ['/terms', '/delete-account', '/about', '/reset-password']

// Asks every player once to agree to the rules, and tells a suspended player
// why nothing can be posted.
function StandingGate() {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const toast = useToast()
  const [standing, setStanding] = useState(null)
  const [closed, setClosed] = useState(false)
  const [busy, setBusy] = useState(false)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    loadStanding().then((data) => active && setStanding(data && { ...data, userId }))
    return () => {
      active = false
    }
  }, [userId])

  if (!userId || standing?.userId !== userId || OPEN_PAGES.includes(pathname)) return null

  if (standing.suspended) {
    if (closed) return null
    return (
      <Modal title="Your account is suspended" onClose={() => setClosed(true)}>
        <p className="text-muted">
          Others do not see your clips and comments, and you cannot post. If you think this is a mistake, write to us on
          the <Link to="/about#contact" className="text-accent">About page</Link>.
        </p>
      </Modal>
    )
  }

  if (standing.agreed) return null

  async function agree() {
    setBusy(true)
    const error = await agreeToTerms()
    setBusy(false)
    if (error) toast.error('Could not save. Check your connection and try again.')
    else setStanding((current) => ({ ...current, agreed: true }))
  }

  return (
    <Modal title="Our rules">
      <ul className="list-disc pl-5 flex flex-col gap-1.5 marker:text-muted">
        <li>Post only your own gaming clips.</li>
        <li>No hate, harassment, sexual content or real violence.</li>
        <li>We remove clips and suspend accounts that break the rules.</li>
      </ul>
      <p className="text-muted mt-4">
        Read the <Link to="/terms" className="text-accent">Terms</Link> and
        the <Link to="/terms?tab=privacy" className="text-accent">Privacy Policy</Link>.
      </p>
      <button type="button" onClick={agree} disabled={busy} className="btn btn-primary w-full mt-5">
        {busy ? 'Saving…' : 'I agree'}
      </button>
      <button type="button" onClick={signOut} className="btn w-full mt-2">Log out</button>
    </Modal>
  )
}

export default StandingGate
