// src/pages/Auth.jsx
import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { USERNAME_HELP, cleanUsername, isUsernameTaken, isValidUsername } from '../lib/profile'
import { rememberAgreement } from '../lib/safety'
import { supabase } from '../lib/supabase'

function Auth() {
  const { state } = useLocation()
  const [isLogin, setIsLogin] = useState(!state?.signup)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const navigate = useNavigate()
  const { user, refreshProfile } = useAuth()
  const from = state?.from || '/explore'

  if (user && !loading) return <Navigate to={from} replace />

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        navigate(from, { replace: true })
        return
      }

      const name = cleanUsername(username)
      if (!isValidUsername(name)) throw new Error(`Username: ${USERNAME_HELP}`)
      if (await isUsernameTaken(name)) throw new Error('That username is already taken.')

      rememberAgreement()
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
      if (error) throw error
      if (!data.session) {
        setIsLogin(true)
        setLoading(false)
        setSuccess('Account created. Confirm it with the link in your email, then log in.')
        return
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .insert({ user_id: data.user.id, username: name })
      if (profileError) console.error('Profile save error:', profileError.message)

      await refreshProfile(data.user.id)
      // Without a saved name, onboarding asks for it again.
      navigate(profileError ? '/onboarding' : from, { replace: true })
    } catch (err) {
      setError(
        {
          'Invalid login credentials': 'Wrong email or password.',
          'User already registered': 'This email already has an account. Log in instead.',
          'Failed to fetch': 'No connection. Check your internet and try again.',
        }[err.message] || err.message
      )
      setLoading(false)
    }
  }

  function switchTo(login) {
    setIsLogin(login)
    setError('')
    setSuccess('')
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-10">
      <SEO title={isLogin ? 'Log in' : 'Sign up'} url="/auth" />

      <Link to="/" className="mb-8" aria-label="FragBeats home">
        <Logo className="text-2xl" />
      </Link>

      <div className="w-full max-w-md bg-card border border-line rounded-xl p-6 md:p-8">
        <h1 className="text-3xl mb-5">{isLogin ? 'Log in' : 'Create your account'}</h1>

        {success && <p className="text-good mb-4" role="status">{success}</p>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!isLogin && (
            <div>
              <label className="label" htmlFor="username">Username</label>
              <input
                id="username"
                required
                maxLength={20}
                autoCapitalize="none"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="field"
              />
              <p className="text-muted text-sm mt-1">{USERNAME_HELP}</p>
            </div>
          )}

          <div>
            <label className="label" htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field"
            />
          </div>

          <div>
            <div className="flex justify-between">
              <label className="label" htmlFor="password">Password</label>
              {isLogin && (
                <Link to="/reset-password" className="text-accent text-sm hover:underline">Forgot password?</Link>
              )}
            </div>
            <input
              id="password"
              type="password"
              required
              minLength={isLogin ? undefined : 6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field"
            />
            {!isLogin && <p className="text-muted text-sm mt-1">At least 6 characters</p>}
          </div>

          {!isLogin && (
            <label className="flex items-start gap-3 cursor-pointer">
              <input type="checkbox" required className="w-6 h-6 accent-accent flex-shrink-0" />
              <span>
                I agree to the <Link to="/terms" target="_blank" className="text-accent">Terms</Link> and
                the <Link to="/terms?tab=privacy" target="_blank" className="text-accent">Privacy Policy</Link>.
              </span>
            </label>
          )}

          {error && <p className="text-danger" role="alert">{error}</p>}

          <button type="submit" disabled={loading} className="btn btn-primary mt-1">
            {loading ? 'One moment…' : isLogin ? 'Log in' : 'Create account'}
          </button>
        </form>

        <p className="text-muted text-center mt-5">
          {isLogin ? 'New here?' : 'Already have an account?'}{' '}
          <button type="button" onClick={() => switchTo(!isLogin)} className="text-accent font-medium py-2 hover:underline">
            {isLogin ? 'Create an account' : 'Log in instead'}
          </button>
        </p>
      </div>
    </div>
  )
}

export default Auth
