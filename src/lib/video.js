// Picks a picture from the video, skipping black frames, and reads its length
// in seconds: { picture, duration }. Either can be null.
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
      const duration = Number.isFinite(video.duration) ? video.duration : null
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
      // It can play the sound, but not show the picture.
      if (!video.videoWidth) {
        finish(null)
        return
      }
      const scale = Math.min(1, 720 / video.videoWidth)
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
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

// Draws frames from the whole video side by side on the canvas.
// Returns a function that stops it.
export function drawFrames(src, duration, canvas) {
  const video = document.createElement('video')
  const context = canvas.getContext('2d')
  const total = 8
  const width = canvas.width / total
  let index = 0

  const next = () => {
    video.currentTime = (duration * (index + 0.5)) / total
  }
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.onloadeddata = next
  video.onseeked = () => {
    const scale = Math.max(width / video.videoWidth, canvas.height / video.videoHeight)
    const cropWidth = width / scale
    const cropHeight = canvas.height / scale
    context.drawImage(
      video,
      (video.videoWidth - cropWidth) / 2, (video.videoHeight - cropHeight) / 2, cropWidth, cropHeight,
      index * width, 0, width, canvas.height
    )
    index += 1
    if (index < total) next()
  }
  video.src = src

  return () => {
    video.onloadeddata = null
    video.onseeked = null
    video.removeAttribute('src')
    video.load()
  }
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
