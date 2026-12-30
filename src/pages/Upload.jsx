// src/pages/Upload.jsx
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, Film, Swords, UploadCloud } from 'lucide-react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import TrackRow from '../components/TrackRow'
import Trimmer from '../components/Trimmer'
import { useAuth } from '../context/AuthContext'
import { useMusic } from '../context/MusicContext'
import { useToast } from '../context/ToastContext'
import { loadChallenge } from '../lib/challenge'
import { canShrink, secondsThatFit, shrinkVideo } from '../lib/compress'
import { GAMES } from '../lib/games'
import { removeFiles } from '../lib/profile'
import { supabase } from '../lib/supabase'
import { TRACKS, formatDuration } from '../lib/tracks'
import { readVideo } from '../lib/video'

// The limit of the Supabase free plan.
const MAX_FILE_SIZE_MB = 50
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024
const inMB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`

const STEPS = ['Video', 'Details', 'Beat']

function Upload() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const toast = useToast()
  const { pause } = useMusic()
  const fileInputRef = useRef(null)
  const fileRef = useRef(null)

  const [step, setStep] = useState(1)
  const [dragging, setDragging] = useState(false)
  const [videoFile, setVideoFile] = useState(null)
  // What the browser could read from the file: { picture, duration, url }
  const [info, setInfo] = useState(null)
  const [range, setRange] = useState(null)
  const [selectedGame, setSelectedGame] = useState('')
  const [selectedTrack, setSelectedTrack] = useState(null)
  const [title, setTitle] = useState('')

  // The challenge of the week, when this player can still join it.
  const [params] = useSearchParams()
  const [challenge, setChallenge] = useState(null)
  const [joining, setJoining] = useState(params.get('join') === '1')

  useEffect(() => {
    let active = true
    loadChallenge()
      .then(({ current }) => active && current && !current.my_clip_id && setChallenge(current))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const [saving, setSaving] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadStage, setUploadStage] = useState('')
  const [error, setError] = useState('')
  const [fileTooLarge, setFileTooLarge] = useState(false)

  // Cutting and making smaller goes on while the player fills in the rest.
  // result is a promise of { file, picture, duration } or { error }.
  const jobRef = useRef(null)
  const [progress, setProgress] = useState(null)
  const [ready, setReady] = useState(null)

  function dropJob() {
    jobRef.current?.abort.abort()
    jobRef.current = null
    setProgress(null)
    setReady(null)
  }

  useEffect(() => () => jobRef.current?.abort.abort(), [])

  const previewUrl = info?.url
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl])

  const tooBig = videoFile?.size > MAX_FILE_SIZE_BYTES
  const maxSeconds = tooBig && info?.duration ? secondsThatFit(videoFile, info.duration, MAX_FILE_SIZE_BYTES) : Infinity

  async function handleFileSelect(file) {
    if (!file) return

    setFileTooLarge(false)
    setError('')

    if (!file.type.startsWith('video/')) {
      setError('That is not a video. Choose an MP4 or MOV file.')
      return
    }

    dropJob()
    setInfo(null)
    setRange(null)

    if (file.size > MAX_FILE_SIZE_BYTES && !canShrink()) {
      setVideoFile(null)
      setFileTooLarge(true)
      setError(`This file is ${inMB(file.size)}. The limit is ${MAX_FILE_SIZE_MB} MB.`)
      return
    }

    setVideoFile(file)
    fileRef.current = file

    const { picture, duration } = await readVideo(file)
    if (fileRef.current !== file) return

    setInfo({ picture, duration, url: picture && URL.createObjectURL(file) })
    if (picture && duration >= 2 && canShrink()) {
      const fits = file.size > MAX_FILE_SIZE_BYTES ? secondsThatFit(file, duration, MAX_FILE_SIZE_BYTES) : duration
      setRange({ start: 0, end: Math.min(duration, fits) })
    }
  }

  async function prepare(signal) {
    const trim = range && (range.start > 0 || range.end < info.duration) ? range : null
    const made = await shrinkVideo(videoFile, {
      trim,
      signal,
      onProgress: (part) => !signal.aborted && setProgress(part),
    })
    if (trim && !made) {
      return { error: 'This device could not cut the video. Cut it in CapCut or VN first, or upload all of it.' }
    }

    const file = made || videoFile
    if (file.size > MAX_FILE_SIZE_BYTES) return { error: `This video is too big for the ${MAX_FILE_SIZE_MB} MB limit.` }

    // Read the new file when it is a different piece, or when the browser
    // could not show the original.
    const { picture, duration } = made && (trim || !info.picture) ? await readVideo(made) : info
    return { file, picture, duration }
  }

  function startJob() {
    setError('')
    setFileTooLarge(false)
    setStep(2)
    if (jobRef.current) return

    const abort = new AbortController()
    const job = { abort, result: prepare(abort.signal) }
    jobRef.current = job
    setProgress(0)

    job.result.then((result) => {
      if (jobRef.current !== job) return
      setProgress(null)
      if (result.error) {
        jobRef.current = null
        setSaving(false)
        setStep(1)
        setError(result.error)
      } else {
        setReady(result)
      }
    })
  }

  function changeRange(next) {
    dropJob()
    setRange(next)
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
    if (!jobRef.current) return

    pause()
    setSaving(true)
    setError('')
    setFileTooLarge(false)
    setUploadProgress(5)
    setUploadStage('Getting the video ready…')

    try {
      const { file, picture, duration, error: failed } = await jobRef.current.result
      if (failed) return // startJob shows it and goes back to step 1

      const fileExt = file.name.match(/\.([a-z0-9]{2,5})$/i)?.[1].toLowerCase() || 'mp4'
      const baseName = `${user.id}_${Date.now()}`

      let thumbnailUrl = null
      if (picture) {
        setUploadProgress(15)
        setUploadStage('Uploading the picture…')

        const { error: thumbError } = await supabase.storage
          .from('clips')
          .upload(`${baseName}_thumb.jpg`, picture, {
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

      const joins = Boolean(challenge && joining)
      const row = {
        title: title.trim() || 'Untitled clip',
        game: selectedGame,
        music: selectedTrack || null,
        duration: duration && Math.round(duration),
        video_url: videoUrl,
        thumbnail_url: thumbnailUrl,
        user_id: user.id,
      }
      const save = (extra) => supabase.from('clips').insert({ ...row, ...extra }).select('id').single()

      let { data: saved, error: dbError } = await save(joins ? { challenge_id: challenge.id } : {})
      // The week ended meanwhile, or another clip of theirs is already in.
      const missedIt = joins && ['42501', '23505', '23503'].includes(dbError?.code)
      if (missedIt) ({ data: saved, error: dbError } = await save({}))

      if (dbError) {
        // Do not leave files behind that no clip points to.
        await removeFiles([videoUrl, thumbnailUrl])
        throw new Error('Could not save the clip. Please try again.')
      }

      setUploadProgress(100)
      setUploadStage('Done')
      if (missedIt) toast.show('Your clip is live, but it could not join the challenge')
      else toast.success(joins ? 'Your clip is live and in the challenge' : 'Your clip is live')
      navigate(`/clip/${saved.id}`)

    } catch (err) {
      console.error('Upload error:', err)
      setError(err.message || 'Upload failed. Please try again.')
      setSaving(false)
      setUploadProgress(0)
      setUploadStage('')
    }
  }

  const videoStatus = !videoFile || saving ? null : (
    <p className="text-muted text-sm mb-5" role="status">
      {ready
        ? `Video ready: ${ready.duration ? `${formatDuration(ready.duration)}, ` : ''}${inMB(ready.file.size)}${ready.file === videoFile ? '' : `, was ${inMB(videoFile.size)}`}`
        : `Getting the video ready: ${progress ?? 0}%. You can go on while this runs.`}
    </p>
  )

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
            {videoFile ? (
              <>
                {!info ? (
                  <div className="aspect-video rounded-xl bg-raised flex items-center justify-center text-muted" role="status">
                    Opening the video…
                  </div>
                ) : range ? (
                  <Trimmer src={info.url} duration={info.duration} range={range} max={maxSeconds} onChange={changeRange} />
                ) : info.url ? (
                  <video src={info.url} controls playsInline className="w-full aspect-video rounded-xl bg-black" />
                ) : (
                  <div className="aspect-video rounded-xl bg-raised flex flex-col items-center justify-center gap-3 px-6 text-center text-muted">
                    <Film className="w-10 h-10" />
                    This browser cannot preview the video. You can still upload it.
                  </div>
                )}
                {tooBig && range && info.duration > maxSeconds && (
                  <p className="text-muted text-sm mt-3">This is a long video. Choose the best part, up to {formatDuration(maxSeconds)}.</p>
                )}
                <div className="flex items-center gap-3 mt-4">
                  <Film className="w-5 h-5 text-muted flex-shrink-0" />
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{videoFile.name}</span>
                    <span className="block text-muted text-sm">
                      {info?.duration ? `${formatDuration(info.duration)}, ` : ''}{inMB(videoFile.size)}
                    </span>
                  </span>
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="btn">Change</button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full rounded-xl border-2 border-dashed ${dragging ? 'border-accent bg-card' : 'border-line hover:border-accent'}`}
              >
                <span className="flex flex-col items-center py-14 px-4">
                  <UploadCloud className="w-10 h-10 text-accent mb-4" strokeWidth={1.5} />
                  <span className="text-lg font-semibold">Choose a video</span>
                  <span className="text-muted mt-1">
                    <span className="hidden md:inline">Or drop it here. </span>
                    MP4 or MOV. {canShrink() ? 'You can cut out the best part next.' : `Up to ${MAX_FILE_SIZE_MB} MB.`}
                  </span>
                </span>
              </button>
            )}
            <button type="button" onClick={startJob} disabled={!info} className="btn btn-primary w-full mt-6">
              Next: details
            </button>
          </>
        )}

        {step === 2 && (
          <form onSubmit={(event) => { event.preventDefault(); if (title.trim() && selectedGame) setStep(3) }}>
            {videoStatus}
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

            {challenge && (
              <label className="flex items-center gap-3 mt-6 rounded-xl border border-line bg-card px-4 py-3 cursor-pointer">
                <Swords className="w-6 h-6 text-accent flex-shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold">Join this challenge</span>
                  <span className="block text-muted text-sm break-words">{challenge.title}. One clip each week.</span>
                </span>
                <input
                  type="checkbox"
                  checked={joining}
                  onChange={(event) => setJoining(event.target.checked)}
                  className="w-6 h-6 accent-accent flex-shrink-0"
                />
              </label>
            )}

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
            {videoStatus}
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
                  <span className="tabular-nums">{progress ?? uploadProgress}%</span>
                </div>
                <div className="h-2 rounded-full bg-raised overflow-hidden">
                  <div className="h-full bg-accent transition-[width] duration-500" style={{ width: `${progress ?? uploadProgress}%` }} />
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
