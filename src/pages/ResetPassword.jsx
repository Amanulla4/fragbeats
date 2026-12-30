// src/pages/ResetPassword.jsx
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { supabase } from '../lib/supabase'


function errorText(error) {
  switch (error.code) {
    case 'email_address_not_authorized':
      return 'Password emails are not switched on yet. Please contact us on the About page.'
    case 'over_email_send_rate_limit':
      return 'Too many emails were sent. Wait an hour and try again.'
    case 'same_password':
      return 'That is your current password. Choose a different one.'
    case 'weak_password':
      return 'That password is too easy to guess. Choose a longer one.'
    case 'reauthentication_needed':
      return 'Log out and log in again, then change your password.'
    default:
      return 'That did not work. Check your connection and try again.'
  }
}

// Signed out: asks for the email and sends the link.
function RequestLink({ expired }) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(expired ? 'That link is old or was already used. Ask for a new one.' : '')

  async function send(event) {
    event.preventDefault()
    setBusy(true)
    setError('')

    const address = email.trim()
    const { error: failed } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    })

    if (failed) setError(errorText(failed))
    else setSentTo(address)
    setBusy(false)
  }

  if (sentTo) {
    return (
      <p className="text-ink text-sm leading-relaxed text-center" role="status">
        If <b className="text-ink break-all">{sentTo}</b> has an account, a link is on its way. Open it to choose a new
        password. Check your spam folder too.
      </p>
    )
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-4">
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="field"
        />
      </div>
      {error && <p className="text-danger text-sm" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? 'Sending…' : 'Send link'}
      </button>
    </form>
  )
}

// Signed in, by the link or from Settings: saves the new password.
function NewPassword({ email }) {
  const navigate = useNavigate()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(event) {
    event.preventDefault()
    if (password !== repeat) {
      setError('The two passwords are not the same.')
      return
    }

    setBusy(true)
    setError('')
    const { error: failed } = await supabase.auth.updateUser({ password })

    if (failed) {
      setError(errorText(failed))
      setBusy(false)
      return
    }

    toast.success('Password changed')
    navigate('/profile', { replace: true })
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <p className="text-muted text-sm break-all">Account: {email}</p>
      <input type="email" value={email} readOnly hidden autoComplete="username" />
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input
          id="password"
          type="password"
          required
          minLength={6}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="field"
        />
        <p className="text-muted text-sm mt-1">At least 6 characters</p>
      </div>
      <div>
        <label className="label" htmlFor="repeat">Type it again</label>
        <input
          id="repeat"
          type="password"
          required
          autoComplete="new-password"
          value={repeat}
          onChange={(event) => setRepeat(event.target.value)}
          className="field"
        />
      </div>
      {error && <p className="text-danger text-sm" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary">
        {busy ? 'Saving…' : 'Save password'}
      </button>
    </form>
  )
}

function ResetPassword() {
  const navigate = useNavigate()
  const { user, loading } = useAuth()
  const [expired] = useState(() => window.location.hash.includes('error_code=otp_expired'))
  const changing = user && !expired

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <SEO title="Password" url="/reset-password" />

      <div className="w-full max-w-md bg-card border border-line rounded-xl p-6 md:p-8">
        <h1 className="text-2xl mb-5">
          {changing ? 'Choose a new password' : 'Forgot your password?'}
        </h1>

        {loading ? (
          <p className="text-muted text-sm text-center">Checking...</p>
        ) : changing ? (
          <NewPassword email={user.email} />
        ) : (
          <RequestLink expired={expired} />
        )}

        <button
          type="button"
          onClick={() => navigate(user ? '/settings' : '/auth')}
          className="block mx-auto mt-6 text-accent text-sm py-2 px-4 hover:underline"
        >
          {user ? 'Back to settings' : 'Back to login'}
        </button>
      </div>
    </div>
  )
}

export default ResetPassword
