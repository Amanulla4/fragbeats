// The real loudness of a beat, drawn as bars. progress (0 to 1) colours the
// part that was already played.
function Wave({ track, progress = 0, className = 'h-8' }) {
  const bars = [...track.wave].map((step) => parseInt(step, 16))

  return (
    <svg
      viewBox={`0 0 ${bars.length * 4} 32`}
      preserveAspectRatio="none"
      className={`w-full block ${className}`}
      aria-hidden="true"
    >
      {bars.map((value, index) => {
        const height = 3 + value * 1.9
        return (
          <rect
            key={index}
            x={index * 4 + 0.6}
            y={(32 - height) / 2}
            width="2.8"
            height={height}
            rx="1.2"
            fill={index < progress * bars.length ? 'var(--accent)' : 'var(--muted)'}
            opacity={index < progress * bars.length ? 1 : 0.55}
          />
        )
      })}
    </svg>
  )
}

export default Wave
