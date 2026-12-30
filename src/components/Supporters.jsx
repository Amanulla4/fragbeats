import { Link } from 'react-router-dom'
import { timeAgo } from '../lib/format'

// Fans whose support the creator confirmed. Never shows amounts.
function Supporters({ supporters }) {
  if (supporters.length === 0) return null
  return (
    <section className="mb-8">
      <h2 className="text-2xl mb-3">Supporters</h2>
      <ul className="flex flex-col gap-3">
        {supporters.map((item) => (
          <li key={item.id} className="break-words">
            {item.username
              ? <Link to={`/u/${item.username}`} className="font-semibold hover:text-accent">@{item.username}</Link>
              : <span className="font-semibold">A fan</span>}
            <span className="text-muted text-sm ml-2">{timeAgo(item.created_at)}</span>
            {item.message && <span className="block">{item.message}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default Supporters
