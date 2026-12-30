// Picks a picture from the video, skipping black frames, and reads its length:
// { picture, duration }. Either can be null.
export function readVideo(file) {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const spots = [0.3, 0.55, 0.8, 0.1]
    let done = false

    const finish = (blob) => {
      if (done) return
      done = true
      clearTimeout(timer)
      const duration = Number.isFinite(video.duration) ? Math.round(video.duration) : null
      URL.revokeObjectURL(url)
      resolve({ picture: blob, duration })
    }
    const save = () => canvas.toBlob(finish, 'image/jpeg', 0.82)
    const next = () => {
      video.currentTime = (Number.isFinite(video.duration) ? video.duration : 1) * spots.shift()
    }
    const timer = setTimeout(() => (canvas.width > 300 ? save() : finish(null)), 10000)

    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onerror = () => finish(null)
    video.onloadeddata = () => {
      const scale = Math.min(1, 720 / (video.videoWidth || 720))
      canvas.width = Math.round((video.videoWidth || 720) * scale)
      canvas.height = Math.round((video.videoHeight || 405) * scale)
      next()
    }
    video.onseeked = () => {
      if (done) return
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      if (spots.length === 0 || brightness(context, canvas) > 24) save()
      else next()
    }
    video.src = url
  })
}

function brightness(context, canvas) {
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height)
  let total = 0
  let count = 0
  for (let i = 0; i < data.length; i += 4 * 97) {
    total += (data[i] + data[i + 1] + data[i + 2]) / 3
    count += 1
  }
  return total / count
}

// A square picture for a profile.
export async function makeAvatar(file) {
  const image = await createImageBitmap(file)
  const side = Math.min(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  canvas
    .getContext('2d')
    .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256)

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
}
