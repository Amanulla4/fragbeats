import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, Heart, Plus, Swords, Trophy, WifiOff } from 'lucide-react'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Modal from '../components/Modal'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import Thumb from '../components/Thumb'
import Verified from '../components/Verified'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { loadChallenge, timeLeft, weekLabel } from '../lib/challenge'
import { formatNum } from '../lib/format'
import { supabase } from '../lib/supabase'

function Entry({ clip, place, onTakeOut }) {
  return (
    <li className="py-4 flex items-center gap-3 sm:gap-4">
      <span className="w-7 text-center text-xl font-bold tabular-nums flex-shrink-0">{place}</span>
      <Link
        to={`/clip/${clip.id}`}
        aria-label={`Watch ${clip.title}`}
        className="w-28 sm:w-40 aspect-video rounded-lg overflow-hidden bg-raised flex-shrink-0"
      >
        <Thumb clip={clip} />
      </Link>
      <div className="flex-1 min-w-0">
        <Link to={`/clip/${clip.id}`} className="font-semibold line-clamp-2 break-words hover:text-accent">{clip.title}</Link>
        {clip.username && (
          <Link to={`/u/${clip.username}`} className="block text-muted text-sm truncate hover:text-ink">
            @{clip.username} {clip.verified && <Verified />}
          </Link>
        )}
        {onTakeOut && (
          <button type="button" onClick={() => onTakeOut(clip)} className="text-danger text-sm font-medium min-h-9">
            Take out
          </button>
        )}
      </div>
      <span className="flex items-center gap-1.5 font-semibold tabular-nums" title="Likes that count">
        <Heart className="icon text-like" aria-hidden="true" /> {formatNum(clip.votes)}
      </span>
    </li>
  )
}

function Challenge() {
  const { user, isAdmin } = useAuth()
  const toast = useToast()
  const userId = user?.id
  const [data, setData] = useState(null)
  const [entries, setEntries] = useState([])
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [takingOut, setTakingOut] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const challenge = await loadChallenge()
        const list = challenge.current
          ? await supabase.rpc('get_challenge_entries', { p_challenge: challenge.current.id })
          : { data: [] }
        if (list.error) throw list.error
        if (!active) return
        setEntries(list.data)
        setData(challenge)
        setFailed(false)
      } catch (error) {
        console.error('Challenge error:', error.message)
        if (active) setFailed(true)
      }
    }

    load()
    return () => {
      active = false
    }
  }, [userId, attempt])

  async function takeOut() {
    setBusy(true)
    const { error } = await supabase.rpc('admin_take_out', { p_clip: takingOut.id })
    setBusy(false)
    if (error) {
      toast.error('Could not take the clip out. Try again.')
      return
    }
    setTakingOut(null)
    toast.success('Clip taken out of the challenge')
    setAttempt((value) => value + 1)
  }

  const current = data?.current

  return (
    <div className="min-h-screen">
      <SEO
        title="Challenge of the week"
        description="One gaming challenge every week. Upload your clip, collect likes and win the badge."
        url="/challenge"
      />
      <Navbar />

      <main className="max-w-3xl mx-auto px-4 md:px-8 pt-24 pb-20">
        {failed ? (
          <Empty icon={WifiOff} title="The challenge could not be loaded" text="Check your connection.">
            <button type="button" onClick={() => setAttempt((value) => value + 1)} className="btn btn-primary">Try again</button>
          </Empty>
        ) : !data ? (
          <div className="animate-pulse" aria-hidden="true">
            <div className="h-12 w-2/3 rounded bg-raised" />
            <div className="h-5 w-1/2 rounded bg-raised mt-4" />
            <div className="h-24 rounded-lg bg-card mt-10" />
          </div>
        ) : (
          <>
            {current ? (
              <>
                <p className="text-muted flex items-center gap-2">
                  <Swords className="w-5 h-5 text-accent" aria-hidden="true" /> Challenge of the week
                </p>
                <h1 className="text-5xl sm:text-6xl mt-2 break-words" style={{ lineHeight: 1 }}>{current.title}</h1>
                {current.description && <p className="text-lg mt-4 max-w-xl break-words">{current.description}</p>}
                <p className="text-muted mt-3 max-w-xl">
                  {timeLeft(current.ends_at)}. The clip with the most likes on Sunday night wins the Weekly winner badge.
                  Likes on your own clip do not count.
                </p>
                <div className="mt-6">
                  {current.my_clip_id ? (
                    <Link to={`/clip/${current.my_clip_id}`} className="btn">You are in. See your clip</Link>
                  ) : (
                    <Link to="/upload?join=1" className="btn btn-primary !min-h-12 !px-6">
                      <Plus className="w-5 h-5" /> Join with a new clip
                    </Link>
                  )}
                </div>

                <h2 className="text-2xl mt-12 mb-1">Entries</h2>
                {entries.length === 0 ? (
                  <Empty icon={Clapperboard} title="No entries yet" text="The first clip takes the lead." />
                ) : (
                  <ol className="divide-y divide-line">
                    {entries.map((clip, index) => (
                      <Entry key={clip.id} clip={clip} place={index + 1} onTakeOut={isAdmin ? setTakingOut : null} />
                    ))}
                  </ol>
                )}
              </>
            ) : (
              <Empty icon={Swords} title="No challenge this week" text="A new challenge starts on a Monday.">
                <Link to="/feed" className="btn btn-primary">Watch the feed</Link>
              </Empty>
            )}

            {data.past.length > 0 && (
              <>
                <h2 className="text-2xl mt-14 mb-1">Past winners</h2>
                <ul className="divide-y divide-line">
                  {data.past.map((item) => (
                    <li key={item.id} className="py-3.5 flex items-center gap-4">
                      <Trophy className={`w-5 h-5 flex-shrink-0 ${item.username ? 'text-accent' : 'text-muted'}`} aria-hidden="true" />
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold break-words">{item.title}</span>
                        <span className="block text-muted text-sm">{weekLabel(item.starts_on)}</span>
                      </span>
                      <span className="text-right min-w-0">
                        {item.username ? (
                          <Link to={`/u/${item.username}`} className="block font-semibold truncate hover:text-accent">@{item.username}</Link>
                        ) : (
                          <span className="text-muted">No winner</span>
                        )}
                        {item.winner_clip_id && (
                          <Link to={`/clip/${item.winner_clip_id}`} className="text-accent text-sm font-medium">Watch the clip</Link>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </main>
      <Footer />

      {takingOut && (
        <Modal title="Take this clip out" onClose={() => setTakingOut(null)}>
          <p className="text-muted break-words">
            "{takingOut.title}" leaves the challenge but stays on FragBeats. The creator gets a message.
          </p>
          <button type="button" onClick={takeOut} disabled={busy} className="btn btn-danger w-full mt-5">
            Take out of the challenge
          </button>
        </Modal>
      )}
    </div>
  )
}

export default Challenge
