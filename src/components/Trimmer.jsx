import { useEffect, useRef, useState } from 'react'
import { Minus, Pause, Play, Plus } from 'lucide-react'
import { drawFrames } from '../lib/video'

const MIN_SECONDS = 1
const STEP = 0.1
const NUDGE = 0.5

const round = (value) => Math.round(value * 10) / 10

// 75.5 → "1:15.5"
function clock(seconds) {
  const tenths = Math.round(seconds * 10)
  const minutes = Math.floor(tenths / 600)
  return `${minutes}:${((tenths % 600) / 10).toFixed(1).padStart(4, '0')}`
}

// Plays the chosen part of a video, with two handles to change it.
// max is the longest part allowed, in seconds.
function Trimmer({ src, duration, range, max, onChange }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const headRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const { start, end } = range

  useEffect(() => drawFrames(src, duration, canvasRef.current), [src, duration])

  // Repeats the chosen part and moves the line in the strip.
  useEffect(() => {
    if (!playing) return undefined
    let frame
    const tick = () => {
      const video = videoRef.current
      if (video.currentTime >= end - 0.03 || video.currentTime < start - 0.3) video.currentTime = start
      headRef.current.style.left = `${(video.currentTime / duration) * 100}%`
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [playing, start, end, duration])

  function toggle() {
    const video = videoRef.current
    if (!video.paused) {
      video.pause()
      return
    }
    if (video.currentTime < start || video.currentTime >= end - 0.1) video.currentTime = start
    video.play().catch(() => {})
  }

  // Shows the frame at the handle that moved. When the part gets too long, the
  // other handle comes along.
  function move(side, value) {
    let next
    if (side === 'start') {
      const from = Math.max(0, Math.min(round(value), end - MIN_SECONDS))
      next = { start: from, end: Math.min(end, from + max) }
    } else {
      // The slider stops on whole steps; its last step means the very end.
      const wanted = value >= duration - STEP ? duration : round(value)
      const to = Math.min(duration, Math.max(wanted, start + MIN_SECONDS))
      next = { start: Math.max(start, to - max), end: to }
    }
    if (next.start === start && next.end === end) return

    videoRef.current.pause()
    videoRef.current.currentTime = side === 'start' ? next.start : Math.max(next.start, next.end - 0.05)
    headRef.current.style.left = `${((side === 'start' ? next.start : next.end) / duration) * 100}%`
    onChange(next)
  }

  const left = `${(start / duration) * 100}%`
  const right = `${100 - (end / duration) * 100}%`

  const slider = (side, label, value, className) => (
    <input
      type="range"
      min={0}
      max={duration}
      step={STEP}
      value={value}
      onChange={(event) => move(side, Number(event.target.value))}
      aria-label={label}
      aria-valuetext={clock(value)}
      className={`trim-handle ${className}`}
    />
  )

  const nudge = (side, label, value) => (
    <div className="flex items-center">
      <button type="button" onClick={() => move(side, value - NUDGE)} aria-label={`${label} earlier`} className="icon-btn">
        <Minus className="w-4.5 h-4.5" />
      </button>
      <span className="text-center min-w-14">
        <span className="block text-muted text-xs">{label}</span>
        <span className="block font-semibold tabular-nums">{clock(value)}</span>
      </span>
      <button type="button" onClick={() => move(side, value + NUDGE)} aria-label={`${label} later`} className="icon-btn">
        <Plus className="w-4.5 h-4.5" />
      </button>
    </div>
  )

  return (
    <div>
      <div className="keep-dark relative aspect-video rounded-xl overflow-hidden bg-black">
        <video
          ref={videoRef}
          src={src}
          playsInline
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={(event) => {
            event.currentTarget.currentTime = start
            event.currentTarget.play().catch(() => {})
          }}
          className="w-full h-full object-contain"
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? 'Pause preview' : 'Play preview'}
          className="absolute inset-0 flex items-center justify-center text-white"
        >
          <span className={`w-14 h-14 rounded-full bg-black/60 flex items-center justify-center ${playing ? 'opacity-0' : ''}`}>
            {playing ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" fill="currentColor" />}
          </span>
        </button>
      </div>

      <p className="flex justify-between mt-4 mb-2 text-sm">
        <span className="text-muted">Drag the ends to cut</span>
        <span className="font-semibold tabular-nums">Length {clock(end - start)}</span>
      </p>
      <div className="relative h-14">
        <div className="absolute inset-y-0 inset-x-5 rounded overflow-hidden bg-raised">
          <canvas ref={canvasRef} width={800} height={90} className="w-full h-full" />
          <div className="absolute inset-y-0 left-0 bg-canvas/75" style={{ width: left }} />
          <div className="absolute inset-y-0 right-0 bg-canvas/75" style={{ width: right }} />
          <div className="absolute inset-y-0 border-y-3 border-accent" style={{ left, right }} />
          <div ref={headRef} className="absolute inset-y-0 w-0.5 bg-white" style={{ left: 0 }} />
        </div>
        {/* Near the end of the video the start handle is on top, so the two can always be pulled apart. */}
        {slider('start', 'Start', start, start > duration / 2 ? 'z-10' : '')}
        {slider('end', 'End', end, '')}
      </div>

      <div className="flex items-center justify-between mt-3">
        {nudge('start', 'Start', start)}
        {nudge('end', 'End', end)}
      </div>
    </div>
  )
}

export default Trimmer
