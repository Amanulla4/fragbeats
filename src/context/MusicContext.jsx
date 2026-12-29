import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { TRACKS, findTrack, trackUrl } from '../lib/tracks'

const MusicContext = createContext()

export function MusicProvider({ children }) {
  const audioRef = useRef(null)
  const [track, setTrack] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)

  const play = useCallback((next) => {
    const audio = audioRef.current
    const url = trackUrl(next)
    if (audio.getAttribute('src') !== url) {
      audio.src = url
      setTime(0)
    }
    setTrack(next)
    audio.play().catch(() => setPlaying(false))
  }, [])

  const pause = useCallback(() => audioRef.current?.pause(), [])

  const toggle = useCallback(
    (next) => {
      if (next.id === track?.id && playing) pause()
      else play(next)
    },
    [track, playing, play, pause]
  )

  const step = useCallback(
    (by) => {
      const index = TRACKS.findIndex((item) => item.id === track?.id)
      play(TRACKS[(index + by + TRACKS.length) % TRACKS.length])
    },
    [track, play]
  )

  const seek = useCallback((seconds) => {
    audioRef.current.currentTime = seconds
    setTime(seconds)
  }, [])

  const close = useCallback(() => {
    pause()
    setTrack(null)
  }, [pause])

  return (
    <MusicContext.Provider value={{ track, playing, time, play, pause, toggle, step, seek, close }}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => step(1)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
      />
    </MusicContext.Provider>
  )
}

export function useMusic() {
  return useContext(MusicContext)
}

// Plays the clip's own beat under its video: starts, stops and mutes with it.
export function useClipBeat(trackName) {
  const audioRef = useRef(null)
  const { pause } = useMusic()

  useEffect(() => {
    const track = findTrack(trackName)
    if (!track) return undefined

    const audio = new Audio(trackUrl(track))
    audio.loop = true
    audio.volume = 0.45
    audio.preload = 'none'
    audioRef.current = audio

    return () => {
      audio.pause()
      audioRef.current = null
    }
  }, [trackName])

  return useCallback(
    (video) => {
      const silent = !video || video.paused || video.muted || video.volume === 0
      if (!silent) pause()

      const audio = audioRef.current
      if (!audio) return
      if (silent) {
        audio.pause()
      } else {
        audio.volume = 0.45 * video.volume
        audio.play().catch(() => {})
      }
    },
    [pause]
  )
}
