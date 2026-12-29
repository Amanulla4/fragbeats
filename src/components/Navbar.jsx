import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useAuth } from '../context/AuthContext'
import { useNotifications } from '../context/NotificationContext'

const BOTTOM_NAV = [
  { icon: '🎮', label: 'Explore', path: '/explore' },
  { icon: '▶️', label: 'Feed', path: '/feed' },
  { icon: '➕', label: 'Upload', path: '/upload' },
  { icon: '🔔', label: 'Activity', path: '/notifications' },
  { icon: '👤', label: 'Profile', path: '/profile' },
]

const LINKS = [
  { label: 'Explore', path: '/explore' },
  { label: 'Feed', path: '/feed' },
  { label: 'Collections', path: '/collections' },
  { label: 'Music', path: '/music' },
  { label: 'Leaderboard', path: '/leaderboard' },
]

const ICONS = [
  { icon: '🔍', label: 'Search', path: '/search' },
  { icon: '➕', label: 'Upload', path: '/upload' },
  { icon: '🔔', label: 'Activity', path: '/notifications', private: true },
  { icon: '📊', label: 'Analytics', path: '/analytics', private: true },
  { icon: '⚙️', label: 'Settings', path: '/settings', private: true },
]

function Badge({ count, className }) {
  if (!count) return null
  return (
    <span className={`absolute min-w-[16px] h-4 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center px-1 leading-none ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  const navigate = useNavigate()
  const location = useLocation()
  const { isDark, toggleTheme } = useTheme()
  const { user, profile, signOut } = useAuth()
  const { unreadCount } = useNotifications()
  const username = profile?.username || user?.email?.split('@')[0] || 'gamer'
  const verified = profile?.verified
  const icons = ICONS.filter((item) => user || !item.private)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40)

    handleScroll()
    window.addEventListener('scroll', handleScroll)

    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  function go(path) {
    setMenuOpen(false)
    navigate(path)
  }

  async function handleSignOut() {
    setMenuOpen(false)
    navigate('/')
    await signOut()
  }

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-5 md:px-8 py-4 transition-all duration-300 ${
          scrolled || menuOpen ? 'border-b border-cyan-500/10' : ''
        }`}
        style={{ background: scrolled || menuOpen ? 'var(--bg)' : 'transparent' }}
      >
        <button
          type="button"
          onClick={() => go('/')}
          className="font-black text-xl tracking-widest bg-gradient-to-r from-cyan-400 to-purple-500 bg-clip-text text-transparent cursor-pointer"
          style={{ fontFamily: 'monospace' }}
          aria-label="Go to home"
        >
          FRAGBEATS
        </button>

        <ul className="hidden xl:flex gap-7 list-none">
          {LINKS.map((link) => (
            <li key={link.path}>
              <button
                type="button"
                onClick={() => go(link.path)}
                className={`text-sm tracking-widest uppercase transition-colors duration-200 ${
                  location.pathname === link.path ? 'text-cyan-400' : 'text-slate-400 hover:text-cyan-400'
                }`}
              >
                {link.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="hidden xl:flex gap-2 items-center">
          {icons.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => go(item.path)}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center text-base hover:bg-cyan-500/10 ${
                location.pathname === item.path ? 'bg-cyan-500/10' : ''
              }`}
              aria-label={item.label}
              title={item.label}
            >
              {item.icon}
              {item.path === '/notifications' && <Badge count={unreadCount} className="top-0 right-0" />}
            </button>
          ))}

          <button
            type="button"
            onClick={toggleTheme}
            className="w-10 h-10 rounded-full border border-cyan-500/20 flex items-center justify-center text-lg hover:border-cyan-400 transition-all duration-200"
            aria-label="Toggle theme"
          >
            {isDark ? '☀️' : '🌙'}
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={() => go('/profile')}
                className="text-cyan-400 text-xs tracking-widest flex items-center gap-1 font-bold px-2 py-2 max-w-40"
                style={{ fontFamily: 'monospace' }}
              >
                <span className="truncate">@{username}</span>
                {verified && (
                  <span title="Verified Creator" className="text-sm">
                    ✅
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="border border-red-500/30 text-red-400 px-5 py-2 rounded text-sm tracking-widest hover:border-red-400 hover:text-red-300 transition-all duration-200 bg-transparent"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('/auth')}
                className="border border-cyan-500/20 text-slate-400 px-5 py-2 rounded text-sm tracking-widest hover:border-cyan-400 hover:text-cyan-400 transition-all duration-200 bg-transparent"
              >
                Log In
              </button>

              <button
                type="button"
                onClick={() => go('/auth')}
                className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-5 py-2 rounded text-xs font-black tracking-widest hover:brightness-110 transition-all duration-200"
                style={{ fontFamily: 'monospace' }}
              >
                JOIN FREE
              </button>
            </>
          )}
        </div>

        <div className="flex xl:hidden gap-3 items-center">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-11 h-11 rounded-full border border-cyan-500/20 flex items-center justify-center text-base hover:border-cyan-400 transition-all duration-200"
            aria-label="Toggle theme"
          >
            {isDark ? '☀️' : '🌙'}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="w-11 h-11 rounded border border-cyan-500/20 flex flex-col items-center justify-center gap-1.5 hover:border-cyan-400 transition-all duration-200"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          >
            <span className={`block w-4 h-0.5 bg-cyan-400 transition-all duration-300 ${menuOpen ? 'rotate-45 translate-y-2' : ''}`} />
            <span className={`block w-4 h-0.5 bg-cyan-400 transition-all duration-300 ${menuOpen ? 'opacity-0' : ''}`} />
            <span className={`block w-4 h-0.5 bg-cyan-400 transition-all duration-300 ${menuOpen ? '-rotate-45 -translate-y-2' : ''}`} />
          </button>
        </div>
      </nav>

      {menuOpen && (
        <div
          className="fixed top-[76px] left-0 right-0 z-40 border-b border-cyan-500/10 backdrop-blur-lg px-8 py-4 flex flex-col gap-1 xl:hidden max-h-[calc(100dvh-140px)] overflow-y-auto"
          style={{ background: 'var(--bg)' }}
        >
          {user && (
            <div
              className="flex items-center gap-1 text-cyan-400 text-xs tracking-widest font-bold pb-2 border-b border-cyan-500/10"
              style={{ fontFamily: 'monospace' }}
            >
              @{username}
              {verified && <span>✅</span>}
            </div>
          )}

          {[...LINKS, ...icons, { label: 'Profile', path: '/profile' }].map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => go(link.path)}
              className={`text-sm tracking-widest uppercase py-3 text-left flex items-center gap-3 ${
                location.pathname === link.path ? 'text-cyan-400 font-bold' : 'text-slate-400 hover:text-cyan-400'
              }`}
            >
              {link.label}
              {link.path === '/notifications' && unreadCount > 0 && (
                <span className="relative w-5 h-4">
                  <Badge count={unreadCount} className="inset-0" />
                </span>
              )}
            </button>
          ))}

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="border border-red-500/30 text-red-400 px-5 py-3 rounded text-sm tracking-widest hover:border-red-400 transition-all duration-200 bg-transparent text-left"
            >
              Logout
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('/auth')}
                className="border border-cyan-500/20 text-slate-400 px-5 py-3 rounded text-sm tracking-widest hover:border-cyan-400 hover:text-cyan-400 transition-all duration-200 bg-transparent text-left"
              >
                Log In
              </button>

              <button
                type="button"
                onClick={() => go('/auth')}
                className="bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-5 py-3 rounded text-xs font-black tracking-widest hover:brightness-110 transition-all duration-200"
                style={{ fontFamily: 'monospace' }}
              >
                JOIN FREE
              </button>
            </>
          )}
        </div>
      )}

      <div
        className="keep-dark fixed bottom-0 left-0 right-0 z-50 md:hidden border-t border-cyan-500/10 backdrop-blur-lg"
        style={{
          background: 'rgba(4, 8, 16, 0.95)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        <div className="flex items-center justify-around px-2 py-2">
          {BOTTOM_NAV.map((item) => {
            const isActive = location.pathname === item.path
            const isUpload = item.path === '/upload'
            const isNotifications = item.path === '/notifications'

            return (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className="flex flex-col items-center gap-1 flex-1 py-1 transition-all duration-200 relative"
                aria-label={item.label}
              >
                {isUpload ? (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-r from-cyan-400 to-purple-500 flex items-center justify-center text-xl text-black shadow-lg shadow-cyan-500/30 -translate-y-2">
                    ➕
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <span className={`text-2xl transition-all duration-200 ${isActive ? 'scale-110' : 'opacity-60'}`}>
                        {item.icon}
                      </span>

                      {isNotifications && <Badge count={unreadCount} className="-top-1 -right-2" />}
                    </div>

                    <span
                      className={`text-xs transition-all duration-200 ${
                        isActive ? 'text-cyan-400 font-bold' : 'text-slate-400'
                      }`}
                      style={{ fontFamily: 'monospace', fontSize: '11px' }}
                    >
                      {item.label}
                    </span>

                                      </>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

export default Navbar
