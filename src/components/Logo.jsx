// The sound wave from the FragBeats logo.
function Logo({ className = 'text-xl' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-bold text-ink ${className}`} style={{ fontStretch: '85%' }}>
      <svg viewBox="0 0 24 24" className="w-[1.3em] h-[1.3em]" aria-hidden="true">
        <defs>
          <linearGradient id="logo-wave" x1="0" x2="1">
            <stop offset="0" stopColor="#1fb6ff" />
            <stop offset="1" stopColor="#a35bff" />
          </linearGradient>
        </defs>
        <path
          d="M2.5 10v4M6.3 6.5v11M10.1 9v6M13.9 3v18M17.7 7v10M21.5 10.5v3"
          stroke="url(#logo-wave)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
      FragBeats
    </span>
  )
}

export default Logo
