// Makes a video smaller on the player's own phone or computer: 720p, 30 frames
// a second, H.264. That saves mobile data for everyone and plays everywhere,
// also when the original is an iPhone HEVC video.

const SHORT_SIDE = 720
const FRAME_RATE = 30
const BITRATE = 2_500_000
const STUCK_AFTER = 20_000

export const canShrink = () => 'VideoEncoder' in window && 'VideoDecoder' in window

const even = (value) => Math.round(value / 2) * 2

// The bitrate for the new file. Never much more than the original has.
const targetBitrate = (sourceBitrate) => Math.round(Math.min(BITRATE, sourceBitrate * 1.2))

// How many seconds of this video fit in a file of maxBytes. Leaves some room,
// because phones do not hit the bitrate exactly.
export const secondsThatFit = (file, duration, maxBytes) =>
  Math.floor((maxBytes * 8 * 0.9) / (targetBitrate((file.size * 8) / duration) + 128_000))

// Returns a smaller file, or null when the original is the better choice or
// this device cannot do it. With trim ({ start, end } in seconds) null only
// means that it failed.
export async function shrinkVideo(file, { trim, onProgress, signal }) {
  if (!canShrink()) return null

  let conversion
  let watch
  const stop = () => conversion?.cancel().catch(() => {})
  signal.addEventListener('abort', stop)

  try {
    const {
      BlobSource, BufferTarget, Conversion, Input, MATROSKA, MP4, Mp4OutputFormat, Output, QTFF, Quality, WEBM,
    } = await import('mediabunny')

    const input = new Input({ source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA] })
    const track = await input.getPrimaryVideoTrack()
    if (!track) return null

    const [width, height, codec, seconds, stats] = await Promise.all([
      track.getDisplayWidth(),
      track.getDisplayHeight(),
      track.getCodec(),
      track.computeDuration(),
      track.computePacketStats(120),
    ])
    const scale = Math.min(1, SHORT_SIDE / Math.min(width, height))
    const sourceBitrate = (file.size * 8) / seconds
    if (!trim && codec === 'avc' && scale === 1 && sourceBitrate < BITRATE * 1.3) return null

    const output = new Output({
      // The index goes first, so a clip starts before it is fully loaded.
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      target: new BufferTarget(),
    })
    conversion = await Conversion.init({
      input,
      output,
      tracks: 'primary',
      tags: {},
      showWarnings: false,
      ...(trim ? { trim } : {}),
      video: {
        codec: 'avc',
        width: even(width * scale),
        height: even(height * scale),
        fit: 'contain',
        quality: new Quality({ bitrate: targetBitrate(sourceBitrate) }),
        keyFrameInterval: 2,
        allowTransformationMetadata: false,
        ...(stats.averagePacketRate > FRAME_RATE + 2 ? { frameRate: FRAME_RATE } : {}),
      },
      // AAC sound is copied as it is. Asking for a quality here would force a new
      // encoding, which iPhones before iOS 26 cannot do.
      audio: { codec: 'aac' },
    })

    // Never upload a clip that lost its picture or its sound on the way.
    if (!conversion.isValid || conversion.discardedTracks.some(({ reason }) => reason !== 'max_track_count_of_type_reached')) {
      return null
    }
    if (signal.aborted) return null

    const restart = () => {
      clearTimeout(watch)
      watch = setTimeout(stop, STUCK_AFTER)
    }
    conversion.onProgress = (part) => {
      restart()
      onProgress(Math.round(part * 100))
    }
    restart()
    await conversion.execute()

    const { buffer } = output.target
    if (signal.aborted || !buffer?.byteLength) return null
    if (!trim && codec === 'avc' && buffer.byteLength > file.size * 0.9) return null

    const name = file.name.replace(/\.[a-z0-9]{2,5}$/i, '')
    return new File([buffer], `${name}.mp4`, { type: 'video/mp4' })
  } catch (error) {
    if (!signal.aborted) console.warn('Could not make the video smaller:', error)
    return null
  } finally {
    clearTimeout(watch)
    signal.removeEventListener('abort', stop)
  }
}
