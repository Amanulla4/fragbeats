// src/pages/Pricing.jsx
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'

const PLANS = [
  {
    name: 'Free',
    price: { monthly: 0, yearly: 0 },
    description: 'Perfect for getting started',
    features: [
      'Upload up to 5 clips/month',
      'Access to 8 original tracks',
      'Basic analytics',
      'Community access',
      'Standard quality uploads',
    ],
    cta: 'Upload a clip',
  },
  {
    name: 'Pro',
    price: { monthly: 99, yearly: 79 },
    description: 'For serious creators',
    features: [
      'Unlimited clip uploads',
      'Access to 100+ lo-fi tracks',
      'Advanced analytics',
      'Community access',
      'HD quality uploads',
      'No ads experience',
      'Priority support',
      'Exclusive tracks monthly',
    ],
    cta: 'Join the waitlist',
  },
  {
    name: 'Creator',
    price: { monthly: 199, yearly: 159 },
    description: 'For top creators and teams',
    features: [
      'Everything in Pro',
      'Custom profile badge',
      'Featured on leaderboard',
      'Early access to features',
      '4K quality uploads',
      'Monetization access',
      'Dedicated support',
      'Collab opportunities',
    ],
    cta: 'Join the waitlist',
  },
]

const FAQS = [
  { q: 'Can I cancel anytime?', a: 'Yes. When paid plans open, you will be able to cancel at any time.' },
  { q: 'Is the free plan really free?', a: 'Yes, 100% free forever. No credit card required to get started.' },
  { q: 'What payment methods do you accept?', a: 'Paid plans are not open yet, so there is nothing to pay. Join the waitlist and we will email you when they open.' },
  { q: 'Can I switch plans?', a: 'Yes. When paid plans open, you will be able to upgrade or downgrade at any time.' },
]

function Pricing() {
  const [yearly, setYearly] = useState(false)

  return (
    <div className="min-h-screen">
      <SEO title="Pricing" description="FragBeats is free today. Pro and Creator plans are coming soon." url="/pricing" />
      <Navbar />

      <main className="max-w-5xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl">Pricing</h1>
        <p className="text-muted text-lg mt-2">FragBeats is free today. Pro and Creator are coming soon.</p>

        <div className="flex gap-2 mt-6 mb-8">
          <button type="button" onClick={() => setYearly(false)} aria-pressed={!yearly} className="chip">Monthly</button>
          <button type="button" onClick={() => setYearly(true)} aria-pressed={yearly} className="chip">Yearly, save 20%</button>
        </div>

        <div className="grid md:grid-cols-3 md:divide-x divide-line border-y border-line">
          {PLANS.map((plan) => {
            const free = plan.price.monthly === 0
            return (
              <section key={plan.name} className="py-7 md:px-7 md:first:pl-0 md:last:pr-0 flex flex-col max-md:border-t max-md:first:border-t-0 border-line">
                <h2 className="text-2xl">{plan.name}</h2>
                <p className="text-muted">{plan.description}</p>
                <p className="mt-4 mb-5">
                  <span className="text-4xl" style={{ fontStretch: '78%', fontWeight: 700 }}>
                    ₹{yearly ? plan.price.yearly : plan.price.monthly}
                  </span>{' '}
                  <span className="text-muted">{free ? 'for ever' : 'a month, coming soon'}</span>
                </p>
                <ul className="flex flex-col gap-2 mb-7 flex-1">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex gap-2.5">
                      <Check className="w-5 h-5 mt-0.5 text-good flex-shrink-0" aria-hidden="true" /> {feature}
                    </li>
                  ))}
                </ul>
                <Link to={free ? '/upload' : '/waitlist'} className={`btn ${free ? 'btn-primary' : ''}`}>{plan.cta}</Link>
              </section>
            )
          })}
        </div>

        <section className="max-w-2xl mt-14">
          <h2 className="text-2xl mb-3">Questions</h2>
          <div className="divide-y divide-line border-y border-line">
            {FAQS.map((faq) => (
              <details key={faq.q} className="py-3">
                <summary className="font-semibold cursor-pointer py-1">{faq.q}</summary>
                <p className="text-muted mt-1.5 pb-1">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  )
}

export default Pricing
