// src/App.jsx
import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'

import Home from './pages/Home'
import ErrorBoundary from './components/ErrorBoundary'
import MusicPlayer from './components/MusicPlayer'
import PaidQuestion from './components/PaidQuestion'
import PageLoader from './components/PageLoader'
import ScrollToTop from './components/ScrollToTop'
import StandingGate from './components/StandingGate'
import { useAuth } from './context/AuthContext'
import { updateIfWaiting } from './lib/update'

const Auth = lazy(() => import('./pages/Auth'))
const Explore = lazy(() => import('./pages/Explore'))
const Upload = lazy(() => import('./pages/Upload'))
const Profile = lazy(() => import('./pages/Profile'))
const PublicProfile = lazy(() => import('./pages/PublicProfile'))
const Music = lazy(() => import('./pages/Music'))
const NotFound = lazy(() => import('./pages/NotFound'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Search = lazy(() => import('./pages/Search'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const ClipDetail = lazy(() => import('./pages/ClipDetail'))
const Analytics = lazy(() => import('./pages/Analytics'))
const Settings = lazy(() => import('./pages/Settings'))
const About = lazy(() => import('./pages/About'))
const Pricing = lazy(() => import('./pages/Pricing'))
const Waitlist = lazy(() => import('./pages/Waitlist'))
const Terms = lazy(() => import('./pages/Terms'))
const DeleteAccountPage = lazy(() => import('./pages/DeleteAccountPage'))
const Blog = lazy(() => import('./pages/Blog'))
const Feed = lazy(() => import('./pages/Feed'))
const Collections = lazy(() => import('./pages/Collections'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const Challenge = lazy(() => import('./pages/Challenge'))
const ClipCash = lazy(() => import('./pages/ClipCash'))
const Admin = lazy(() => import('./pages/Admin'))
const Onboarding = lazy(() => import('./pages/Onboarding'))

// Signed out goes to login, no username yet goes to onboarding.
function OnboardingGuard({ children }) {
  const { user, loading, profile, profileLoading, profileFailed, refreshProfile } = useAuth()
  const { pathname, search } = useLocation()

  if (loading || profileLoading) return <PageLoader />
  if (!user) return <Navigate to="/auth" replace state={{ from: pathname + search }} />
  if (profile?.username) return children

  if (profileFailed) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted">Could not load your profile. Check your connection.</p>
        <button type="button" onClick={refreshProfile} className="btn btn-primary">
          Try again
        </button>
      </div>
    )
  }

  return <Navigate to="/onboarding" replace />
}

function OnboardingRoute() {
  const { user, loading, profile, profileLoading } = useAuth()

  if (loading || profileLoading) return <PageLoader />
  if (!user) return <Navigate to="/auth" replace />
  if (profile?.username) return <Navigate to="/feed" replace />
  return <Onboarding />
}

const guarded = (page) => <OnboardingGuard>{page}</OnboardingGuard>

function AppRoutes() {
  const { pathname } = useLocation()

  useEffect(() => updateIfWaiting(), [pathname])

  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/feed" element={<Feed />} />
          <Route path="/music" element={<Music />} />
          <Route path="/search" element={<Search />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/challenge" element={<Challenge />} />
          <Route path="/collections" element={<Collections />} />
          <Route path="/clip/:id" element={<ClipDetail key={pathname} />} />
          <Route path="/u/:username" element={<PublicProfile key={pathname} />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/upload" element={guarded(<Upload />)} />
          <Route path="/profile" element={guarded(<Profile />)} />
          <Route path="/notifications" element={guarded(<Notifications />)} />
          <Route path="/analytics" element={guarded(<Analytics />)} />
          <Route path="/settings" element={guarded(<Settings />)} />
          <Route path="/clipcash" element={guarded(<ClipCash />)} />
          <Route path="/admin" element={guarded(<Admin />)} />
          <Route path="/about" element={<About />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/waitlist" element={<Waitlist />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/delete-account" element={<DeleteAccountPage />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>

      {pathname !== '/feed' && <MusicPlayer />}
      <PaidQuestion />
      <StandingGate />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ErrorBoundary>
        <AppRoutes />
      </ErrorBoundary>
    </BrowserRouter>
  )
}

export default App
