// Original loops made for FragBeats. The name is what a clip stores.
export const TRACKS = [
  { id: 'chill-lofi', name: 'Chill Lo-fi Vol.3', genre: 'Lo-fi', duration: 49 },
  { id: 'midnight-vibes', name: 'Midnight Vibes', genre: 'Lo-fi', duration: 53 },
  { id: 'synthwave-dreams', name: 'Synthwave Dreams', genre: 'Synthwave', duration: 55 },
  { id: 'rain-and-bass', name: 'Rain & Bass', genre: 'Lo-fi', duration: 55 },
  { id: 'urban-lofi', name: 'Urban Lo-fi', genre: 'Lo-fi', duration: 55 },
  { id: 'deep-focus', name: 'Deep Focus', genre: 'Ambient', duration: 48 },
  { id: 'gaming-mode', name: 'Gaming Mode', genre: 'Gaming', duration: 48 },
  { id: 'night-drive', name: 'Night Drive', genre: 'Synthwave', duration: 50 },
]

export const GENRE_COLORS = {
  'Lo-fi': '#00f5ff',
  Synthwave: '#bf00ff',
  Ambient: '#ff6b35',
  Gaming: '#ff2d55',
}

export const trackUrl = (track) => `/audio/${track.id}.mp3`

export const findTrack = (name) => TRACKS.find((track) => track.name === name)

export function formatDuration(seconds) {
  const whole = Math.floor(seconds || 0)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}
