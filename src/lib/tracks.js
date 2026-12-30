// Original loops made for FragBeats. The name is what a clip stores.
// wave: the loudness of the real audio in 56 steps, 1 to f.
export const TRACKS = [
  { id: 'chill-lofi', wave: 'f49ab74f4aab73f4aab75f4a9b73f49ab74f5aab73f4aab75f4a9b73', name: 'Chill Lo-fi Vol.3', genre: 'Lo-fi', duration: 49 },
  { id: 'midnight-vibes', wave: 'e489b64e59ab63f59ac75f5a9b63e59ab75e59ab63f59ac75f5a9b63', name: 'Midnight Vibes', genre: 'Lo-fi', duration: 53 },
  { id: 'synthwave-dreams', wave: 'a9cabd9dcabdfbddcabc8fecbcd8ccecddadcaacfadccabc9ffbbcd8', name: 'Synthwave Dreams', genre: 'Synthwave', duration: 55 },
  { id: 'rain-and-bass', wave: 'f49ac63e499b74f49ac63e499b74f49ac63e499b74f49ac63e499b74', name: 'Rain & Bass', genre: 'Lo-fi', duration: 55 },
  { id: 'urban-lofi', wave: 'e58c6987978d46f68b58a8a67d65e57b8997b87c46e78b69b7a57c66', name: 'Urban Lo-fi', genre: 'Lo-fi', duration: 55 },
  { id: 'deep-focus', wave: 'beff8dfee7fffabffe8dffe7effabfff8dffe7fffabffe8dffe7eefa', name: 'Deep Focus', genre: 'Ambient', duration: 48 },
  { id: 'gaming-mode', wave: 'e6e5e6c5f6f5f6c5e7e6e6c5f6f5f6c5e7e6e6c5f6e5f6c5e7e6e6c5', name: 'Gaming Mode', genre: 'Gaming', duration: 48 },
  { id: 'night-drive', wave: 'cbb8c8af8b8ababac9d88b8ebaabdcc8b7ae8cacbaa9a9e99f9eb997', name: 'Night Drive', genre: 'Synthwave', duration: 50 },
]

export const GENRES = [...new Set(TRACKS.map((track) => track.genre))]

export const trackUrl = (track) => `/audio/${track.id}.mp3`

export const findTrack = (name) => TRACKS.find((track) => track.name === name)

export function formatDuration(seconds) {
  const whole = Math.floor(seconds || 0)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
