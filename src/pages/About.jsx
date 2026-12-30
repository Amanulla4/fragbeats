// src/pages/About.jsx
import { useState } from 'react'
import { CircleCheck } from 'lucide-react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { supabase } from '../lib/supabase'

const VALUES = [
  { title: 'Gamers first', text: 'We are gamers ourselves, and we build what we want to use.' },
  { title: 'Music and gaming', text: 'Beats and gameplay belong together, so FragBeats has both in one place.' },
  { title: 'Community', text: 'Creators here support and inspire each other.' },
  { title: 'Made for clips', text: 'FragBeats is not a general video app. Every part of it is made for short gaming clips.' },
]

function About() {
  const [formData, setFormData] = useState({ name: '', email: '', message: '' })
  const [submitted, setSubmitted] = useState(false)

  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSending(true)
    setError('')

    const { error: failed } = await supabase.rpc('send_message', {
      p_name: formData.name,
      p_email: formData.email,
      p_message: formData.message,
    })

    setSending(false)
    if (failed) setError('Could not send. Check your email address and connection, then try again.')
    else setSubmitted(true)
  }

  const update = (event) => setFormData((prev) => ({ ...prev, [event.target.name]: event.target.value }))

  return (
    <div className="min-h-screen">
      <SEO title="About" description="FragBeats is the short gaming clip app built for Indian gamers." url="/about" />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 md:px-8 pt-24 md:pt-32 pb-20">
        <h1 className="text-5xl md:text-6xl">Built in Latur, by a gamer, for gamers</h1>
        <p className="text-lg leading-relaxed mt-6">
          Every day, millions of gamers create incredible moments: clutch plays, insane frags, funny fails. There was no
          dedicated place to share them with the right soundtrack, so we built one.
        </p>

        <h2 className="text-3xl mt-14 mb-5">What we stand for</h2>
        <dl className="grid sm:grid-cols-2 gap-x-10 gap-y-6">
          {VALUES.map((value) => (
            <div key={value.title}>
              <dt className="font-semibold text-lg">{value.title}</dt>
              <dd className="text-muted mt-0.5">{value.text}</dd>
            </div>
          ))}
        </dl>

        <h2 className="text-3xl mt-14 mb-3">Who built this</h2>
        <p className="font-semibold text-lg">Aman Pathan, founder and developer</p>
        <p className="text-muted mt-1 leading-relaxed">
          Started as a gamer. Became a developer. Now building the platform I always wished existed. FragBeats is just
          the beginning.
        </p>

        <section id="contact" className="mt-14 scroll-mt-24 max-w-xl">
          <h2 className="text-3xl mb-5">Contact us</h2>
          {submitted ? (
            <p className="flex items-center gap-3" role="status">
              <CircleCheck className="w-6 h-6 text-good" /> Message sent. We will reply by email.
            </p>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div>
                <label className="label" htmlFor="name">Your name</label>
                <input id="name" name="name" required maxLength={80} autoComplete="name" value={formData.name} onChange={update} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" name="email" type="email" required autoComplete="email" value={formData.email} onChange={update} className="field" />
              </div>
              <div>
                <label className="label" htmlFor="message">Message</label>
                <textarea id="message" name="message" required maxLength={2000} rows={5} value={formData.message} onChange={update} className="field resize-y" />
              </div>
              {error && <p className="text-danger" role="alert">{error}</p>}
              <button type="submit" disabled={sending} className="btn btn-primary self-start">
                {sending ? 'Sending…' : 'Send message'}
              </button>
            </form>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default About
