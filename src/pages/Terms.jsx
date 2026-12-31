// src/pages/Terms.jsx
import { useSearchParams } from 'react-router-dom'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'

const TABS = ['Terms of Service', 'Privacy Policy']

const TERMS = [
  {
    title: '1. Acceptance of Terms',
    content: 'By accessing and using FragBeats, you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our platform.'
  },
  {
    title: '2. User Content',
    content: 'You retain ownership of all content you upload to FragBeats. By uploading content, you grant FragBeats a non-exclusive license to display and distribute your content on our platform.'
  },
  {
    title: '3. Prohibited Content',
    content: 'You may not post anything illegal, threatening, abusive, hateful or harassing, sexual content, anything that endangers or sexualises children, real violence, spam, or content that belongs to someone else. This applies to clips, comments, profiles and ClipCash messages. You can report clips, comments and players, and block players. We check reports, remove what breaks these rules, and suspend accounts.'
  },
  {
    title: '4. Account Responsibility',
    content: 'You are responsible for maintaining the security of your account and all activities that occur under your account. Please notify us immediately of any unauthorized use.'
  },
  {
    title: '5. Subscription and Payments',
    content: 'FragBeats Pro and Creator plans are billed monthly or yearly. You may cancel your subscription at any time. Refunds are provided within 7 days of purchase if you are not satisfied.'
  },
  {
    title: '6. ClipCash',
    content: 'With ClipCash, fans can pay a creator directly with UPI. The payment is only between the fan and the creator. FragBeats does not receive, hold or check the money, takes no fee, and cannot refund it. Support is voluntary and buys nothing in return. Creators must be 18 or older, use their own UPI ID, and confirm payments honestly. We may switch ClipCash off for an account that misuses it.'
  },
  {
    title: '7. Termination',
    content: 'FragBeats reserves the right to terminate or suspend accounts that violate these terms. Users may also delete their accounts at any time through the Settings page or at fragbeats.vercel.app/delete-account.'
  },
  {
    title: '8. Changes to Terms',
    content: 'FragBeats may update these terms at any time. We will notify users of significant changes via email. Continued use of the platform after changes constitutes acceptance of the new terms.'
  },
  {
    title: '9. Contact',
    content: 'For questions about these terms, please contact us at amanpathan221@gmail.com or visit our About page.'
  },
]

const PRIVACY = [
  {
    title: '1. Information We Collect',
    content: 'We collect information you provide when creating an account (name, email), content you upload (clips, music preferences), and usage data (pages visited, features used) to improve our service. If you turn on alerts, we store the notification address of your device. It is deleted when you turn alerts off, log out or delete your account. If you turn on ClipCash, we store your UPI ID and the name you enter. Logged-in users who tap Support on your clips can see them. They are deleted when you delete your UPI ID or your account. We also store the amounts and messages that fans report. We store whom you block, what you report, and when you agreed to the terms.'
  },
  {
    title: '2. How We Use Your Information',
    content: 'We use your information to provide and improve FragBeats services, send important account notifications, personalize your experience, and analyze platform usage to build better features.'
  },
  {
    title: '3. Data Sharing',
    content: 'We do not sell your personal data to third parties. We may share anonymized usage data with analytics providers. Your public profile and clips are visible to other FragBeats users.'
  },
  {
    title: '4. Data Security',
    content: 'We implement industry-standard security measures to protect your data. However, no method of transmission over the internet is 100% secure. Please use strong passwords and keep them safe.'
  },
  {
    title: '5. Cookies',
    content: 'FragBeats uses cookies to maintain your session, remember your preferences (like dark mode), and analyze platform usage. You can disable cookies in your browser settings.'
  },
  {
    title: '6. Your Rights',
    content: 'You have the right to access, update, or delete your personal data at any time through Settings. You may also request a copy of all data we hold about you by contacting us.'
  },
  {
    title: '7. Children\'s Privacy',
    content: 'FragBeats is not intended for users under 13 years of age. We do not knowingly collect personal information from children under 13.'
  },
  {
    title: '8. Contact',
    content: 'For privacy concerns or data requests, contact us at amanpathan221@gmail.com. We will respond within 48 hours.'
  },
]

function Terms() {
  const [params, setParams] = useSearchParams()
  const activeTab = TABS[params.get('tab') === 'privacy' ? 1 : 0]
  const setActiveTab = (tab) => setParams(tab === TABS[1] ? { tab: 'privacy' } : {}, { replace: true })

  return (
    <div className="min-h-screen">
      <SEO title={activeTab} url="/terms" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <div className="flex gap-2 mb-8">
          {TABS.map((tab) => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab} className="chip">
              {tab}
            </button>
          ))}
        </div>

        <h1 className="text-4xl">{activeTab}</h1>
        <p className="text-muted mt-2">Last updated: December 2026</p>

        {(activeTab === TABS[0] ? TERMS : PRIVACY).map((section) => (
          <section key={section.title} className="mt-7">
            <h2 className="text-xl mb-1.5">{section.title}</h2>
            <p className="leading-relaxed">{section.content}</p>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  )
}

export default Terms
