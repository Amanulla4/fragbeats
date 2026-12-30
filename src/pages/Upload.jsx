// src/pages/Upload.jsx
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Film, UploadCloud } from 'lucide-react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import TrackRow from '../components/TrackRow'
import { useAuth } from '../context/AuthContext'
import { useMusic } from '../context/MusicContext'
import { useToast } from '../context/ToastContext'
import { canShrink, shrinkVideo } from '../lib/compress'
import { GAMES } from '../lib/games'
import { removeFiles } from '../lib/profile'
import { supabase } from '../lib/supabase'
import { TRACKS, formatDuration } from '../lib/tracks'
import { readVideo } from '../lib/video'

// The limit of the Supabase free plan.
const MAX_FILE_SIZE_MB = 50
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
// A longer video does not fit in that limit, even after making it smaller.
const MAX_BIG_VIDEO_SECONDS = 140

const inMB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const STEPS = ['Video', 'Details', 'Beat']

function Upload() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const { pause } = useMusic()
  const fileInputRef = useRef(null)

  const [step, setStep] = useState(1)
  const [dragging, setDragging] = useState(false)
  const [videoFile, setVideoFile] = useState(null)
  const [thumbnail, setThumbnail] = useState(null)
  const [duration, setDuration] = useState(null)
  const [thumbnailPreview, setThumbnailPreview] = useState(null)
  const [selectedGame, setSelectedGame] = useState('')
  const [selectedTrack, setSelectedTrack] = useState(null)
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStage, setUploadStage] = useState('')
  const [error, setError] = useState('')
  const [fileTooLarge, setFileTooLarge] = useState(false)

  // Making the video smaller starts right away and goes on while the player
  // fills in the rest: { abort, result } where result is a promise of a file.
  const jobRef = useRef(null)
  const [shrinking, setShrinking] = useState(null)
  const [smallFile, setSmallFile] = useState(null)

  useEffect(() => () => jobRef.current?.abort.abort(), [])

  async function handleFileSelect(file) {
    if (!file) return

    setFileTooLarge(false)
    setError('')

    if (!file.type.startsWith('video/')) {
      setError('That is not a video. Choose an MP4 or MOV file.')
      return
    }

    const tooBig = file.size > MAX_FILE_SIZE_BYTES
    const refuse = (message) => {
      setVideoFile(null)
      setFileTooLarge(true)
      setError(message)
    }

    jobRef.current?.abort.abort()
    setShrinking(null)
    setSmallFile(null)

    if (tooBig && !canShrink()) {
      refuse(`This file is ${inMB(file.size)}. The limit is ${MAX_FILE_SIZE_MB} MB.`)
      return
    }

    const abort = new AbortController()
    const job = { abort, result: null }
    jobRef.current = job

    setVideoFile(file)
    setThumbnail(null)
    setThumbnailPreview(null)
    setDuration(null)

    const show = ({ picture, duration: seconds }) => {
      if (seconds) setDuration(seconds)
      if (picture) {
        setThumbnail(picture)
        setThumbnailPreview(URL.createObjectURL(picture))
      }
      return Boolean(picture)
    }

    setShrinking(0)
    const reading = readVideo(file)
    job.result = reading.then(({ duration: seconds }) =>
      abort.signal.aborted || (tooBig && seconds > MAX_BIG_VIDEO_SECONDS)
        ? null
        : shrinkVideo(file, { signal: abort.signal, onProgress: (part) => jobRef.current === job && setShrinking(part) })
    )

    const info = await reading
    if (jobRef.current !== job) return
    const hasPicture = show(info)

    const smaller = await job.result
    if (jobRef.current !== job) return
    setShrinking(null)
    setSmallFile(smaller)

    if ((smaller || file).size > MAX_FILE_SIZE_BYTES) {
      setStep(1)
      refuse(
        info.duration > MAX_BIG_VIDEO_SECONDS
          ? `This video is too long: ${formatDuration(info.duration)}.`
          : `This video is still too big for the ${MAX_FILE_SIZE_MB} MB limit.`
      )
      return
    }

    // The browser could not show the original, but it can show the new file.
    if (!hasPicture && smaller) {
      const again = await readVideo(smaller)
      if (jobRef.current === job) show(again)
    }
  }

  function handleDrop(e) {
    e.preventDefault()
    setDragging(false)
    handleFileSelect(e.dataTransfer.files[0])
  }

  function handleFileInput(e) {
    handleFileSelect(e.target.files[0])
    e.target.value = ''
  }

  async function handleSubmit() {
    if (!videoFile) { setError('No video file selected.'); return }
    if (!videoFile.type.startsWith('video/')) { setError('Invalid file type.'); return }

    pause()
    setSaving(true)
    setError('')
    setFileTooLarge(false)
    setUploadProgress(5)
    setUploadStage('Making the video smaller…')

    try {
      const file = (await jobRef.current?.result) || videoFile
      const fileExt = file.name.match(/\.([a-z0-9]{2,5})$/i)?.[1].toLowerCase() || 'mp4'
      const baseName = `${user.id}_${Date.now()}`

      let thumbnailUrl = null
      if (thumbnail) {
        setUploadProgress(15)
        setUploadStage('Uploading the picture…')

        const { error: thumbError } = await supabase.storage
          .from('clips')
          .upload(`${baseName}_thumb.jpg`, thumbnail, {
            contentType: 'image/jpeg',
            cacheControl: '3600',
            upsert: false,
          })

        if (!thumbError) {
          const { data: thumbUrlData } = supabase.storage
            .from('clips')
            .getPublicUrl(`${baseName}_thumb.jpg`)
          thumbnailUrl = thumbUrlData?.publicUrl || null
        }
      }

      setUploadProgress(30)
      setUploadStage('Uploading the video…')

      const videoPath = `${baseName}.${fileExt}`

      const { error: storageError } = await supabase.storage
        .from('clips')
        .upload(videoPath, file, { contentType: file.type, cacheControl: '31536000', upsert: false })

      if (storageError) {
        // Friendly message for size errors from Supabase
        await removeFiles([thumbnailUrl])
        if (storageError.message?.toLowerCase().includes('size') ||
            storageError.message?.toLowerCase().includes('limit') ||
            storageError.message?.toLowerCase().includes('exceeded')) {
          setFileTooLarge(true)
          throw new Error(`This video is too big. The limit is ${MAX_FILE_SIZE_MB} MB.`)
        }
        throw new Error(`Upload failed: ${storageError.message}`)
      }

      setUploadProgress(80)
      setUploadStage('Almost done…')

      const { data: urlData } = supabase.storage.from('clips').getPublicUrl(videoPath)

      if (!urlData?.publicUrl) {
        throw new Error('Could not get video URL. Please try again.')
      }

      const videoUrl = urlData.publicUrl
      setUploadProgress(90)
      setUploadStage('Saving…')

      const { data: saved, error: dbError } = await supabase.from('clips').insert({
        title: title.trim() || 'Untitled clip',
        game: selectedGame,
        music: selectedTrack || null,
        duration,
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl,
        user_id: user.id,
      }).select('id').single()

      if (dbError) {
        // Do not leave files behind that no clip points to.
        await removeFiles([videoUrl, thumbnailUrl])
        throw new Error('Could not save the clip. Please try again.')
      }

      setUploadProgress(100)
      setUploadStage('Done')
      toast.success('Your clip is live')
      navigate(`/clip/${saved.id}`)

    } catch (err) {
      console.error('Upload error:', err)
      setError(err.message || 'Upload failed. Please try again.')
      setSaving(false)
      setUploadProgress(0)
      setUploadStage('')
    }
  }

  const size = videoFile && (smallFile ? `${inMB(smallFile.size)}, was ${inMB(videoFile.size)}` : inMB(videoFile.size))
  const mustWait = shrinking !== null && videoFile?.size > MAX_FILE_SIZE_BYTES

  return (
    <div className="min-h-screen">
      <SEO title="Upload a clip" description="Share your best gaming moment on FragBeats." url="/upload" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl">Upload a clip</h1>

        <ol className="flex gap-2 mt-5 mb-8" aria-label="Steps">
          {STEPS.map((name, index) => (
            <li
              key={name}
              aria-current={step === index + 1 ? 'step' : undefined}
              className={`flex-1 border-t-4 pt-2 font-medium ${step > index ? 'border-accent' : 'border-line text-muted'}`}
            >
              {index + 1}. {name}
            </li>
          ))}
        </ol>

        {error && (
          <div className="border-l-4 border-danger bg-card rounded-r-lg px-4 py-3 mb-6" role="alert">
            <p className="font-semibold">{error}</p>
            {fileTooLarge && (
              <p className="text-muted mt-1">
                Cut it to the best 30 to 45 seconds, or export it in 720p. CapCut and VN can do both on your phone.
              </p>
            )}
          </div>
        )}

        {step === 1 && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              aria-label="Video file"
              onChange={handleFileInput}
              className="hidden"
            />
            <button
              type="button"
              onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`w-full rounded-xl border-2 border-dashed overflow-hidden ${dragging ? 'border-accent bg-card' : 'border-line hover:border-accent'}`}
            >
              {videoFile ? (
                <>
                  {thumbnailPreview ? (
                    <img src={thumbnailPreview} alt="Picture of your clip" className="w-full aspect-video object-contain bg-black" />
                  ) : (
                    <span className="flex items-center justify-center aspect-video bg-raised text-muted">
                      <Film className="w-10 h-10" />
                    </span>
                  )}
                  <span className="flex items-center gap-3 px-4 py-3 text-left">
                    <Check className="w-5 h-5 text-good flex-shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold truncate">{videoFile.name}</span>
                      <span className="block text-muted text-sm">
                        {duration ? `${formatDuration(duration)}, ` : ''}{size}
                      </span>
                    </span>
                    <span className="text-accent font-medium">Change</span>
                  </span>
                </>
              ) : (
                <span className="flex flex-col items-center py-14 px-4">
                  <UploadCloud className="w-10 h-10 text-accent mb-4" strokeWidth={1.5} />
                  <span className="text-lg font-semibold">Choose a video</span>
                  <span className="text-muted mt-1">
                    <span className="hidden md:inline">Or drop it here. </span>
                    MP4 or MOV, up to 2 minutes. Under a minute works best.
                  </span>
                </span>
              )}
            </button>
            {shrinking !== null && (
              <p className="text-muted text-sm mt-3" role="status">
                Making the video smaller: {shrinking}%.{' '}
                {mustWait ? 'Keep this page open.' : 'You can go on while this runs.'}
              </p>
            )}
            <button type="button" onClick={() => setStep(2)} disabled={!videoFile || fileTooLarge || mustWait} className="btn btn-primary w-full mt-6">
              Next: details
            </button>
          </>
        )}

        {step === 2 && (
          <form onSubmit={(event) => { event.preventDefault(); if (title.trim() && selectedGame) setStep(3) }}>
            <label className="label" htmlFor="title">Title</label>
            <input
              id="title"
              placeholder="1v4 with 10 HP left"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              autoFocus
              className="field"
            />

            <p className="label mt-6">Game</p>
            <div className="flex flex-wrap gap-2">
              {GAMES.map((game) => (
                <button
                  key={game}
                  type="button"
                  onClick={() => setSelectedGame(game)}
                  aria-pressed={selectedGame === game}
                  className="chip"
                >
                  {game}
                </button>
              ))}
            </div>

            <div className="flex gap-3 mt-8">
              <button type="button" onClick={() => setStep(1)} className="btn">Back</button>
              <button type="submit" disabled={!title.trim() || !selectedGame} className="btn btn-primary flex-1">
                Next: beat
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <>
            <p className="text-muted mb-2">Choose a beat to play with your clip, or upload without one.</p>
            <div className="divide-y divide-line">
              {TRACKS.map((track) => {
                const chosen = selectedTrack === track.name
                return (
                  <TrackRow key={track.id} track={track}>
                    <button
                      type="button"
                      onClick={() => setSelectedTrack(chosen ? null : track.name)}
                      aria-pressed={chosen}
                      aria-label={`${chosen ? 'Remove' : 'Use'} ${track.name}`}
                      disabled={saving}
                      className={`btn !px-3 min-w-16 ${chosen ? 'btn-primary' : ''}`}
                    >
                      {chosen ? <Check className="w-5 h-5" /> : 'Use'}
                    </button>
                  </TrackRow>
                )
              })}
            </div>

            {saving && (
              <div className="mt-6" role="status">
                <div className="flex justify-between text-sm text-muted mb-1.5">
                  <span>{uploadStage}</span>
                  <span className="tabular-nums">{shrinking ?? uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-raised overflow-hidden">
                  <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${shrinking ?? uploadProgress}%` }} />
                </div>
              </div>
            )}

            <div className="flex gap-3 mt-6">
              <button type="button" onClick={() => setStep(2)} disabled={saving} className="btn">Back</button>
              <button type="button" onClick={handleSubmit} disabled={saving} className="btn btn-primary flex-1">
                {saving ? 'Uploading…' : selectedTrack ? 'Upload clip' : 'Upload without a beat'}
              </button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Upload
