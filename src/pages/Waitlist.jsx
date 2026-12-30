// src/pages/Waitlist.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleCheck } from 'lucide-react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useSiteStats } from '../lib/stats'
import { supabase } from '../lib/supabase'

const PERKS = [
  'Use FragBeats Pro before everyone else',
  'One month of Pro for free',
  'A founder badge on your profile for ever',
  'Direct help from the FragBeats team',
]

function Waitlist() {
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const waiting = useSiteStats()?.waiting

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')

    const { error: failed } = await supabase.rpc('join_waitlist', { p_name: name, p_email: email })

    setSending(false)
    if (failed) setError('Could not join. Check your email address and connection, then try again.')
    else setSubmitted(true)
  }

  return (
    <div className="min-h-screen">
      <SEO title="Waitlist" description="Get early access to FragBeats Pro." url="/waitlist" />
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 md:px-8 pt-24 md:pt-32 pb-20 grid md:grid-cols-2 gap-10 md:gap-16">
        <div>
          <h1 className="text-5xl">Get Pro first</h1>
          <p className="text-muted text-lg mt-3">
            FragBeats Pro is coming. Join the waitlist and you get:
          </p>
          <ul className="flex flex-col gap-2.5 mt-5">
            {PERKS.map((perk) => (
              <li key={perk} className="flex gap-2.5">
                <Check className="w-5 h-5 mt-0.5 text-good flex-shrink-0" aria-hidden="true" /> {perk}
              </li>
            ))}
          </ul>
          {waiting > 0 && (
            <p className="text-muted mt-6">{waiting} {waiting === 1 ? 'player is' : 'players are'} waiting.</p>
          )}
        </div>

        {submitted ? (
          <div className="self-start bg-card border border-line rounded-xl p-6" role="status">
            <CircleCheck className="w-9 h-9 text-good mb-3" />
            <h2 className="text-2xl">You are on the list</h2>
            <p className="text-muted mt-1.5">We will email {email} when FragBeats Pro opens.</p>
            <Link to="/explore" className="btn mt-5">Explore clips</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="self-start bg-card border border-line rounded-xl p-6 flex flex-col gap-4">
            <div>
              <label className="label" htmlFor="name">Your name</label>
              <input id="name" required maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="field" />
            </div>
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="field" />
            </div>
            {error && <p className="text-danger" role="alert">{error}</p>}
            <button type="submit" disabled={sending} className="btn btn-primary">{sending ? 'Joining…' : 'Join the waitlist'}</button>
            <p className="text-muted text-sm">We only email you about FragBeats.</p>
          </form>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Waitlist
