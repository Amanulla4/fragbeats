import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3, Bell, Compass, FolderOpen, HandCoins, LogIn, LogOut, Menu, Moon, Music, Play, Plus, Search,
  Settings, Shield, Sun, Swords, Trophy, User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'
import { useTheme } from '../context/ThemeContext'
import Avatar from './Avatar'
import Logo from './Logo'
import Verified from './Verified'

const BOTTOM = [
  { icon: Compass, label: 'Explore', path: '/explore' },
  { icon: Play, label: 'Feed', path: '/feed' },
  { icon: Plus, label: 'Upload', path: '/upload' },
  { icon: Bell, label: 'Activity', path: '/notifications' },
  { icon: User, label: 'Profile', path: '/profile' },
]

const LINKS = [
  { icon: Compass, label: 'Explore', path: '/explore' },
  { icon: Play, label: 'Feed', path: '/feed' },
  { icon: Swords, label: 'Challenge', path: '/challenge' },
  { icon: FolderOpen, label: 'Games', path: '/collections' },
  { icon: Music, label: 'Music', path: '/music' },
  { icon: Trophy, label: 'Leaderboard', path: '/leaderboard' },
]

const ACCOUNT = [
  { icon: User, label: 'Profile', path: '/profile' },
  { icon: BarChart3, label: 'Analytics', path: '/analytics' },
  { icon: HandCoins, label: 'ClipCash', path: '/clipcash' },
  { icon: Settings, label: 'Settings', path: '/settings' },
]

function Badge({ count }) {
  if (!count) return null
  return (
    <span className="absolute -top-1 -right-1.5 min-w-4.5 h-4.5 px-1 rounded-full bg-[#c21f3f] text-white text-[11px] font-semibold flex items-center justify-center">
      {count > 99 ? '99+' : count}
    </span>
  )
}

// bottomOnly: on phones the feed has the bottom bar and no top bar.
function Navbar({ bottomOnly = false }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { isDark, toggleTheme } = useTheme()
  const { user, profile, isAdmin, signOut } = useAuth()
  const { unreadCount } = useNotifications()

  useEffect(() => {
    if (!open) return undefined
    const onPointer = (event) => !menuRef.current?.contains(event.target) && setOpen(false)
    const onKey = (event) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function handleSignOut() {
    setOpen(false)
    navigate('/')
    await signOut()
  }

  const item = 'w-full flex items-center gap-3 px-4 min-h-11 text-left hover:bg-raised'
  const menuLink = ({ icon: Icon, label, path }) => (
    <Link
      key={path}
      to={path}
      onClick={() => setOpen(false)}
      aria-current={pathname === path ? 'page' : undefined}
      className={`${item} aria-[current]:text-accent`}
    >
      <Icon className="w-5 h-5" aria-hidden="true" /> {label}
    </Link>
  )

  return (
    <>
      <header
        className={`fixed top-0 inset-x-0 z-50 h-16 border-b border-line bg-canvas text-ink ${bottomOnly ? 'hidden md:block' : ''}`}
      >
        <div className="h-full max-w-7xl mx-auto px-4 md:px-8 flex items-center gap-1 md:gap-2">
          <Link to="/" aria-label="FragBeats home" className="mr-4 lg:mr-8">
            <Logo />
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main">
            {LINKS.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                aria-current={pathname === link.path ? 'page' : undefined}
                className="px-3 py-2 rounded-lg font-medium text-muted hover:text-ink aria-[current]:text-ink"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1">
            <Link to="/search" className="icon-btn" aria-label="Search">
              <Search className="w-5 h-5" />
            </Link>

            {user && (
              <Link to="/notifications" className="icon-btn hidden md:inline-flex" aria-label="Activity">
                <span className="relative">
                  <Bell className="w-5 h-5" />
                  <Badge count={unreadCount} />
                </span>
              </Link>
            )}

            {user ? (
              <Link to="/upload" className="btn btn-primary hidden md:inline-flex mx-1">
                <Plus className="w-4.5 h-4.5" /> Upload
              </Link>
            ) : (
              <>
                <Link to="/auth" className="whitespace-nowrap btn hidden md:inline-flex mx-1">
                  Log in
                </Link>
                <Link to="/auth" state={{ signup: true }} className="whitespace-nowrap btn btn-primary hidden md:inline-flex mr-1">
                  Sign up
                </Link>
              </>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                aria-label="Menu"
                aria-expanded={open}
                className="icon-btn"
              >
                {user ? (
                  <Avatar url={profile?.avatar_url} name={profile?.username} className="w-8 h-8 text-sm" />
                ) : (
                  <Menu className="w-5 h-5" />
                )}
              </button>

              {open && (
                <div className="absolute right-0 top-12 w-60 py-2 rounded-xl border border-line bg-card shadow-xl max-h-[75dvh] overflow-y-auto">
                  {user && (
                    <div className="px-4 pb-2 mb-2 border-b border-line font-semibold truncate">
                      @{profile?.username || 'player'} {profile?.verified && <Verified />}
                    </div>
                  )}
                  <div className="lg:hidden pb-2 mb-2 border-b border-line">{LINKS.map(menuLink)}</div>
                  {user && ACCOUNT.map(menuLink)}
                  {isAdmin && menuLink({ icon: Shield, label: 'Admin', path: '/admin' })}
                  <button type="button" onClick={toggleTheme} className={item}>
                    {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                    {isDark ? 'Light theme' : 'Dark theme'}
                  </button>
                  {user ? (
                    <button type="button" onClick={handleSignOut} className={item}>
                      <LogOut className="w-5 h-5" /> Log out
                    </button>
                  ) : (
                    menuLink({ icon: LogIn, label: 'Log in or sign up', path: '/auth' })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav
        aria-label="Bottom"
        className="keep-dark fixed bottom-0 inset-x-0 z-50 md:hidden border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)]"
      >
        <div className="h-16 grid grid-cols-5">
          {BOTTOM.map(({ icon: Icon, label, path }) => {
            const active = pathname === path
            const upload = path === '/upload'
            return (
              <Link
                key={path}
                to={path}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-medium ${active ? 'text-ink' : 'text-muted'}`}
              >
                <span
                  className={`relative flex items-center justify-center ${upload ? 'w-12 h-9 rounded-lg bg-accent text-on-accent' : ''}`}
                >
                  <Icon className="w-6 h-6" fill={active && !upload ? 'currentColor' : 'none'} fillOpacity={0.25} />
                  {path === '/notifications' && <Badge count={unreadCount} />}
                </span>
                {!upload && label}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}

export default Navbar
