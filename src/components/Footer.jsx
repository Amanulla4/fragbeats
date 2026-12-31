import { Link } from 'react-router-dom'
import Logo from './Logo'

const LINKS = [
  ['About', '/about'],
  ['Blog', '/blog'],
  ['Pricing', '/pricing'],
  ['Waitlist', '/waitlist'],
  ['Contact', '/about#contact'],
  ['Privacy', '/terms?tab=privacy'],
  ['Terms', '/terms'],
  ['Delete account', '/delete-account'],
]

function Footer() {
  return (
    <footer className="border-t border-line pb-24 md:pb-0">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Logo className="text-lg" />
          <p className="text-muted text-sm mt-1">Made in Latur, India. © {new Date().getFullYear()} FragBeats</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5">
          {LINKS.map(([label, path]) => (
            <Link key={label} to={path} className="text-muted py-2 hover:text-ink">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}

export default Footer
