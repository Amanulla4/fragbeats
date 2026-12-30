// src/pages/Onboarding.jsx
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Logo from '../components/Logo'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { GAMES } from '../lib/games'
import { USERNAME_HELP, isUsernameTaken, isValidUsername } from '../lib/profile'
import { supabase } from '../lib/supabase'

function Onboarding() {
  const navigate = useNavigate()
  const { user, refreshProfile } = useAuth()

  const [step, setStep] = useState(1)
  const [username, setUsername] = useState('')
  const [favoriteGames, setFavoriteGames] = useState([])
  const [checking, setChecking] = useState(false)
  const [saving, setSaving] = useState(false)
  const [usernameError, setUsernameError] = useState('')
  const [usernameOk, setUsernameOk] = useState(false)

  // Checked a moment after the last letter, so NEXT opens without leaving the box.
  useEffect(() => {
    if (!isValidUsername(username)) return undefined
    let active = true

    const timer = setTimeout(async () => {
      try {
        const taken = await isUsernameTaken(username)
        if (!active) return
        setUsernameOk(!taken)
        setUsernameError(taken ? 'Username already taken' : '')
      } catch {
        if (active) setUsernameError('Could not check. Look at your connection and try again.')
      }
      if (active) setChecking(false)
    }, 350)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [username])

  function handleUsernameChange(e) {
    const value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (value === username) return
    setUsername(value)
    setUsernameOk(false)
    setUsernameError('')
    setChecking(isValidUsername(value))
  }

  function toggleGame(game) {
    setFavoriteGames((prev) =>
      prev.includes(game) ? prev.filter((g) => g !== game) : [...prev, game]
    )
  }

  async function handleFinish() {
    if (!usernameOk || saving) return
    setSaving(true)

    const { error } = await supabase
      .from('profiles')
      .upsert({
        user_id: user.id,
        username,
        bio: favoriteGames.length > 0
          ? `I play ${favoriteGames.join(', ')}`
          : '',
      }, { onConflict: 'user_id' })

    if (error) {
      setSaving(false)
      setUsernameOk(false)
      setUsernameError(error.code === '23505' ? 'Username already taken' : 'Could not save. Please try again.')
      setStep(1)
      return
    }

    await refreshProfile()
    navigate('/feed', { replace: true })
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <SEO title="Set up your profile" url="/onboarding" />
      <Logo className="text-2xl mb-8" />

      <div className="w-full max-w-md bg-card border border-line rounded-xl p-6">
        {step === 1 ? (
          <form onSubmit={(event) => { event.preventDefault(); if (usernameOk) setStep(2) }}>
            <h1 className="text-2xl mb-4">Choose your username</h1>
            <label className="label" htmlFor="username">Username</label>
            <input
              id="username"
              placeholder="fragking99"
              value={username}
              onChange={handleUsernameChange}
              maxLength={20}
              autoComplete="off"
              autoCapitalize="none"
              autoFocus
              className="field"
            />
            <p className={`text-sm mt-1.5 min-h-5 ${usernameError ? 'text-danger' : usernameOk ? 'text-good' : 'text-muted'}`} aria-live="polite">
              {usernameError || (checking ? 'Checking…' : usernameOk ? `@${username} is available` : USERNAME_HELP)}
            </p>
            <button type="submit" disabled={!usernameOk} className="btn btn-primary w-full mt-4">Next</button>
          </form>
        ) : (
          <>
            <h1 className="text-2xl">What do you play?</h1>
            <p className="text-muted mt-1 mb-4">This goes in your bio. You can change it later.</p>
            <div className="flex flex-wrap gap-2">
              {GAMES.map((game) => (
                <button
                  key={game}
                  type="button"
                  onClick={() => toggleGame(game)}
                  aria-pressed={favoriteGames.includes(game)}
                  className="chip"
                >
                  {game}
                </button>
              ))}
            </div>
            <div className="flex gap-3 mt-7">
              <button type="button" onClick={() => setStep(1)} disabled={saving} className="btn">Back</button>
              <button type="button" onClick={handleFinish} disabled={saving} className="btn btn-primary flex-1">
                {saving ? 'Saving…' : favoriteGames.length > 0 ? 'Finish' : 'Skip'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default Onboarding
