// src/pages/Profile.jsx
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Clapperboard, Pencil, Plus, Trash2, VideoOff } from 'lucide-react'
import ClipCard, { ClipGridSkeleton } from '../components/ClipCard'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Modal from '../components/Modal'
import Navbar from '../components/Navbar'
import ProfileHeader from '../components/ProfileHeader'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { USERNAME_HELP, cleanUsername, isValidUsername, removeFiles, updateProfile } from '../lib/profile'
import { supabase } from '../lib/supabase'

const GRID = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-6'

function EditProfileModal({ username, bio, onClose, onSave }) {
  const [newUsername, setNewUsername] = useState(username || '')
  const [newBio, setNewBio] = useState(bio || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSave(event) {
    event.preventDefault()
    const name = cleanUsername(newUsername)

    if (name !== username && !isValidUsername(name)) {
      setError(USERNAME_HELP)
      return
    }

    setSaving(true)
    setError('')

    const failed = await onSave(name, newBio.trim())
    if (!failed) return
    setError(failed)
    setSaving(false)
  }

  return (
    <Modal title="Edit profile" onClose={onClose}>
      <form onSubmit={handleSave} className="flex flex-col gap-4">
        <div>
          <label className="label" htmlFor="edit-username">Username</label>
          <input
            id="edit-username"
            value={newUsername}
            onChange={(event) => setNewUsername(event.target.value)}
            maxLength={20}
            autoCapitalize="none"
            className="field"
          />
          <p className="text-muted text-sm mt-1">{USERNAME_HELP}</p>
        </div>
        <div>
          <label className="label" htmlFor="edit-bio">Bio</label>
          <textarea
            id="edit-bio"
            value={newBio}
            onChange={(event) => setNewBio(event.target.value)}
            rows={3}
            maxLength={160}
            className="field resize-none"
          />
          <p className="text-muted text-sm mt-1">{newBio.length} of 160 letters</p>
        </div>
        {error && <p className="text-danger" role="alert">{error}</p>}
        <button type="submit" disabled={saving} className="btn btn-primary">
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </Modal>
  )
}

function DeleteClipModal({ clip, onClose, onConfirm }) {
  const [deleting, setDeleting] = useState(false)

  return (
    <Modal title="Delete this clip?" onClose={onClose}>
      <p className="text-muted">
        “{clip.title}” goes away for good, with its likes and comments.
      </p>
      <div className="flex gap-3 mt-5">
        <button type="button" onClick={onClose} className="btn flex-1">Keep it</button>
        <button
          type="button"
          onClick={() => { setDeleting(true); onConfirm(clip) }}
          disabled={deleting}
          className="btn btn-danger flex-1"
        >
          {deleting ? 'Deleting…' : 'Delete clip'}
        </button>
      </div>
    </Modal>
  )
}

function Profile() {
  const { user, profile, refreshProfile } = useAuth()
  const toast = useToast()
  const userId = user.id

  const [clips, setClips] = useState([])
  const [savedClips, setSavedClips] = useState([])
  const [followerCount, setFollowerCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('myClips')
  const [editOpen, setEditOpen] = useState(false)
  const [deleteClip, setDeleteClip] = useState(null)

  useEffect(() => {
    let active = true

    Promise.all([
      supabase.from('clips').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
      supabase
        .from('bookmarks')
        .select('clip_id, clips(*)')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase.from('follows').select('id', { count: 'exact', head: true }).eq('following_id', userId),
    ]).then(([mine, saved, followers]) => {
      if (!active) return
      if (mine.error) toast.error('Could not load your clips. Please refresh.')
      setClips(mine.data || [])
      setSavedClips((saved.data || []).map((row) => row.clips).filter((clip) => clip?.video_url))
      setFollowerCount(followers.count || 0)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [userId, toast])

  // Returns an error text for the form, or nothing when saved.
  async function handleSaveProfile(username, bio) {
    const error = await updateProfile(userId, { username, bio })
    if (error) return error

    await refreshProfile()
    setEditOpen(false)
    toast.success('Profile saved')
    return null
  }

  async function handleDeleteClip(clip) {
    const { data, error } = await supabase.from('clips').delete().eq('id', clip.id).select('id')
    setDeleteClip(null)

    if (error || data.length === 0) {
      toast.error('Could not delete clip. Try again.')
      return
    }

    await removeFiles([clip.video_url, clip.thumbnail_url])
    setClips((prev) => prev.filter((item) => item.id !== clip.id))
    setSavedClips((prev) => prev.filter((item) => item.id !== clip.id))
    toast.show('Clip deleted')
  }

  const total = (key) => clips.reduce((sum, clip) => sum + (clip[key] || 0), 0)
  const plural = (count, word) => (count === 1 ? word : `${word}s`)
  const playable = clips.filter((clip) => clip.video_url)
  const lost = clips.filter((clip) => !clip.video_url)

  return (
    <div className="min-h-screen">
      <SEO title="Your profile" url="/profile" />
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <ProfileHeader
          userId={user.id}
          profile={profile}
          note={user.email}
          stats={[
            [playable.length, plural(playable.length, 'clip')],
            [followerCount, plural(followerCount, 'follower')],
            [total('views'), plural(total('views'), 'view')],
            [total('likes'), plural(total('likes'), 'like')],
          ]}
        >
          <Link to="/upload" className="btn btn-primary">
            <Plus className="w-5 h-5" /> Upload a clip
          </Link>
          <button type="button" onClick={() => setEditOpen(true)} className="btn">
            <Pencil className="w-4 h-4" /> Edit profile
          </button>
        </ProfileHeader>

        <div className="flex gap-2 mb-6">
          <button type="button" onClick={() => setActiveTab('myClips')} aria-pressed={activeTab === 'myClips'} className="chip">
            Your clips ({playable.length})
          </button>
          <button type="button" onClick={() => setActiveTab('saved')} aria-pressed={activeTab === 'saved'} className="chip">
            Saved ({savedClips.length})
          </button>
        </div>

        {loading ? (
          <ClipGridSkeleton />
        ) : activeTab === 'saved' ? (
          savedClips.length === 0 ? (
            <Empty icon={Bookmark} title="Nothing saved yet" text="Tap Save on a clip to keep it here. Only you can see this list.">
              <Link to="/feed" className="btn btn-primary">Watch the feed</Link>
            </Empty>
          ) : (
            <div className={GRID}>
              {savedClips.map((clip) => <ClipCard key={clip.id} clip={clip} />)}
            </div>
          )
        ) : (
          <>
            {playable.length === 0 ? (
              <Empty icon={Clapperboard} title="No clips yet" text="Your uploads show up here.">
                <Link to="/upload" className="btn btn-primary">Upload your first clip</Link>
              </Empty>
            ) : (
              <div className={GRID}>
                {playable.map((clip) => (
                  <div key={clip.id} className="relative">
                    <ClipCard clip={clip} />
                    <button
                      type="button"
                      onClick={() => setDeleteClip(clip)}
                      aria-label="Delete clip"
                      className="keep-dark icon-btn absolute top-1.5 right-1.5 !bg-black/70 !text-white"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {lost.length > 0 && (
              <section className="mt-12 max-w-2xl">
                <h2 className="text-xl">Clips without a video</h2>
                <p className="text-muted mt-1 mb-3">
                  The video files of these clips are missing from the server. Only you can see them. Upload the video
                  again as a new clip.
                </p>
                <ul className="divide-y divide-line border-y border-line">
                  {lost.map((clip) => (
                    <li key={clip.id} className="flex items-center gap-3 py-1.5">
                      <VideoOff className="w-5 h-5 text-muted flex-shrink-0" />
                      <span className="flex-1 truncate">{clip.title || 'Untitled clip'}</span>
                      <button type="button" onClick={() => setDeleteClip(clip)} aria-label="Delete clip" className="icon-btn">
                        <Trash2 className="w-4.5 h-4.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />

      {editOpen && (
        <EditProfileModal
          username={profile.username}
          bio={profile.bio}
          onClose={() => setEditOpen(false)}
          onSave={handleSaveProfile}
        />
      )}
      {deleteClip && (
        <DeleteClipModal clip={deleteClip} onClose={() => setDeleteClip(null)} onConfirm={handleDeleteClip} />
      )}
    </div>
  )
}

export default Profile
