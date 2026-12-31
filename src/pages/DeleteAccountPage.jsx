import { Link } from 'react-router-dom'
import DeleteAccount from '../components/DeleteAccount'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'

const MAIL = 'amanpathan221@gmail.com'

// Open to everyone: app stores link to this page.
function DeleteAccountPage() {
  const { user, loading } = useAuth()

  return (
    <div className="min-h-screen">
      <SEO title="Delete your account" description="How to delete your FragBeats account and data." url="/delete-account" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl">Delete your FragBeats account</h1>

        <h2 className="text-xl mt-8 mb-1.5">What is deleted</h2>
        <p>
          Your login and email, profile and picture, clips, comments, likes, follows, saved clips, blocks, alerts and
          your UPI ID. This happens at once and cannot be undone.
        </p>
        <h2 className="text-xl mt-6 mb-1.5">What stays</h2>
        <p>
          If you supported a creator, the amount and your message stay in their history without your name. If you
          joined the waitlist or wrote to us, ask us by email to delete that too.
        </p>

        <h2 className="text-xl mt-6 mb-1.5">How to do it</h2>
        {!loading && (user ? (
          <DeleteAccount />
        ) : (
          <>
            <p className="mb-4">Log in, and you come back here to delete your account.</p>
            <Link to="/auth" state={{ from: '/delete-account' }} className="btn btn-primary">Log in</Link>
          </>
        ))}

        <p className="text-muted mt-8">
          You cannot log in? Write to{' '}
          <a href={`mailto:${MAIL}?subject=${encodeURIComponent('Delete my FragBeats account')}`} className="text-accent break-all">{MAIL}</a>{' '}
          from the email address of your account. We delete it within 7 days.
        </p>
      </main>
      <Footer />
    </div>
  )
}

export default DeleteAccountPage
