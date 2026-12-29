// src/pages/Settings.jsx
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from '../components/Avatar'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { USERNAME_HELP, cleanUsername, isValidUsername, removeFiles, updateProfile } from '../lib/profile'
import { supabase } from '../lib/supabase'
import { makeAvatar } from '../lib/video'

const SECTIONS = ['Account', 'Notifications', 'Privacy', 'Appearance']
const INPUT =
  'w-full bg-[#040810] border border-cyan-500/20 rounded-lg px-4 py-3 text-white text-sm outline-none focus:border-cyan-400 disabled:opacity-60'
const LABEL = 'text-slate-400 text-xs tracking-widest uppercase mb-2 block'
const BUTTON =
  'bg-gradient-to-r from-cyan-400 to-purple-500 text-black px-6 py-3 rounded-lg font-black text-sm tracking-widest hover:brightness-110 disabled:opacity-50 self-start'

function Row({ title, text, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 border-b border-cyan-500/10 last:border-0">
      <div>
        <div className="text-white text-sm font-bold">{title}</div>
        <div className="text-slate-500 text-xs mt-0.5">{text}</div>
      </div>
      {children}
    </div>
  )
}

function Toggle({ label, value, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!value)}
      className={`w-12 h-6 rounded-full transition-all duration-300 relative flex-shrink-0 disabled:opacity-50 ${
        value ? 'bg-gradient-to-r from-cyan-400 to-purple-500' : 'bg-slate-700'
      }`}
    >
      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all duration-300 ${value ? 'left-7' : 'left-1'}`} />
    </button>
  )
}

function Panel({ title, children }) {
  return (
    <div className="bg-[#0b1425] border border-cyan-500/10 rounded-xl p-6">
      <h2 className="font-black text-white tracking-widest mb-4" style={{ fontFamily: 'monospace' }}>
        {title}
      </h2>
      {children}
    </div>
  )
}

function Account() {
  const { user, profile, refreshProfile } = useAuth()
  const toast = useToast()
  const fileRef = useRef(null)
  const [username, setUsername] = useState(profile.username)
  const [bio, setBio] = useState(profile.bio || '')
  const [busy, setBusy] = useState(false)

  const changed = cleanUsername(username) !== profile.username || bio.trim() !== (profile.bio || '')

  async function save() {
    const name = cleanUsername(username)
    if (name !== profile.username && !isValidUsername(name)) {
      toast.error(USERNAME_HELP)
      return
    }

    setBusy(true)
    const error = await updateProfile(user.id, { username: name, bio: bio.trim() })
    if (error) {
      toast.error(error)
    } else {
      await refreshProfile()
      setUsername(name)
      toast.success('Profile saved')
    }
    setBusy(false)
  }

  async function changeAvatar(file) {
    if (!file) return
    setBusy(true)

    try {
      const picture = await makeAvatar(file)
      const path = `${user.id}_avatar_${Date.now()}.jpg`
      const { error } = await supabase.storage
        .from('clips')
        .upload(path, picture, { contentType: 'image/jpeg' })
      if (error) throw error

      const { publicUrl } = supabase.storage.from('clips').getPublicUrl(path).data
      const failed = await updateProfile(user.id, { avatar_url: publicUrl })
      if (failed) throw new Error(failed)

      await removeFiles([profile.avatar_url])
      await refreshProfile()
      toast.success('Picture updated')
    } catch (error) {
      console.error('Avatar error:', error.message)
      toast.error('Could not use that picture. Try a JPG or PNG.')
    }
    setBusy(false)
  }

  return (
    <Panel title="ACCOUNT">
      <div className="flex items-center gap-4 mb-6 pb-6 border-b border-cyan-500/10">
        <Avatar url={profile.avatar_url} name={profile.username} className="w-16 h-16 text-2xl" />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            changeAvatar(event.target.files[0])
            event.target.value = ''
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current.click()}
          className="border border-cyan-500/30 text-cyan-400 px-4 py-3 rounded-lg text-xs font-black tracking-widest disabled:opacity-50"
          style={{ fontFamily: 'monospace' }}
        >
          CHANGE PICTURE
        </button>
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="username" className={LABEL}>Username</label>
          <input
            id="username"
            value={username}
            maxLength={20}
            autoCapitalize="none"
            onChange={(event) => setUsername(event.target.value)}
            className={INPUT}
          />
          <p className="text-slate-500 text-xs mt-1">{USERNAME_HELP}. Changing it changes your profile link.</p>
        </div>
        <div>
          <label htmlFor="email" className={LABEL}>Email (only you can see this)</label>
          <input id="email" value={user.email} disabled className={INPUT} />
        </div>
        <div>
          <label htmlFor="bio" className={LABEL}>Bio</label>
          <textarea
            id="bio"
            value={bio}
            maxLength={160}
            rows={3}
            onChange={(event) => setBio(event.target.value)}
            className={`${INPUT} resize-none`}
          />
          <p className="text-slate-500 text-xs mt-1 text-right">{bio.length}/160</p>
        </div>
        <button type="button" onClick={save} disabled={busy || !changed} className={BUTTON} style={{ fontFamily: 'monospace' }}>
          {busy ? 'SAVING...' : 'SAVE CHANGES'}
        </button>
      </div>

      <Link to="/reset-password" className="inline-block mt-6 py-2 text-cyan-400 text-sm font-bold hover:underline">
        Change password
      </Link>
    </Panel>
  )
}

// A switch that is saved in the player's profile as soon as it is tapped.
function ProfileToggle({ field, title, text }) {
  const { user, profile, refreshProfile } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  async function change(value) {
    setBusy(true)
    const error = await updateProfile(user.id, { [field]: value })
    if (error) toast.error(error)
    else await refreshProfile()
    setBusy(false)
  }

  return (
    <Row title={title} text={text}>
      <Toggle label={title} value={profile[field] !== false} onChange={change} disabled={busy} />
    </Row>
  )
}

function DeviceAlerts() {
  const supported = 'Notification' in window && 'serviceWorker' in navigator
  const [permission, setPermission] = useState(supported ? Notification.permission : 'unsupported')

  return (
    <Row
      title="Alerts on this device"
      text={
        {
          granted: 'On. You get an alert while FragBeats is open in a tab or in the background.',
          denied: 'Blocked. Allow notifications for this site in your browser settings.',
          unsupported: 'This browser does not support alerts.',
        }[permission] || 'Shows a system alert while FragBeats is open in a tab or in the background.'
      }
    >
      {permission === 'default' && (
        <button
          type="button"
          onClick={async () => setPermission(await Notification.requestPermission())}
          className="border border-cyan-500/30 text-cyan-400 px-4 py-2 rounded-lg text-xs font-black flex-shrink-0"
        >
          TURN ON
        </button>
      )}
    </Row>
  )
}

function DeleteAccount() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)

  async function remove() {
    setBusy(true)

    const { data: files } = await supabase.storage.from('clips').list('', { search: user.id, limit: 1000 })
    const mine = (files || []).map((file) => file.name).filter((name) => name.startsWith(user.id))
    if (mine.length > 0) await supabase.storage.from('clips').remove(mine)

    const { error } = await supabase.rpc('delete_account')
    if (error) {
      toast.error('Could not delete the account. Try again.')
      setBusy(false)
      return
    }

    navigate('/')
    await signOut()
    toast.show('Your account was deleted')
  }

  return (
    <div className="pt-4">
      <div className="text-red-400 text-sm font-bold">Delete account</div>
      <p className="text-slate-500 text-xs mt-0.5 mb-3">
        Deletes your profile, clips, comments and likes for good. This cannot be undone.
      </p>
      {open ? (
        <div className="flex flex-col gap-3 max-w-sm">
          <label htmlFor="confirm" className="text-slate-400 text-xs">
            Type <b className="text-white">{profile.username}</b> to confirm
          </label>
          <input
            id="confirm"
            value={typed}
            autoCapitalize="none"
            autoComplete="off"
            onChange={(event) => setTyped(event.target.value)}
            className={INPUT}
          />
          <div className="flex gap-3">
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className="px-4 py-3 text-slate-400 text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy || typed.trim() !== profile.username}
              className="keep-dark bg-red-600 text-white px-4 py-3 rounded-lg text-sm font-bold disabled:opacity-40"
            >
              {busy ? 'Deleting...' : 'Delete for good'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="border border-red-500/30 text-red-400 px-4 py-3 rounded-lg text-xs font-bold"
        >
          Delete my account
        </button>
      )}
    </div>
  )
}

function Settings() {
  const [section, setSection] = useState('Account')
  const { isDark, toggleTheme } = useTheme()

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      <SEO title="Settings" url="/settings" />
      <Navbar />

      <div className="max-w-4xl mx-auto px-5 md:px-8 pt-32 pb-16">
        <p className="text-cyan-400 text-xs tracking-widest uppercase mb-3">// SETTINGS</p>
        <h1 className="font-black text-4xl text-white mb-8" style={{ fontFamily: 'monospace' }}>
          Settings ⚙️
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <div className="bg-[#0b1425] border border-cyan-500/10 rounded-xl overflow-hidden self-start grid grid-cols-2 md:grid-cols-1">
            {SECTIONS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSection(name)}
                className={`text-left px-4 py-3 text-sm ${
                  section === name ? 'text-cyan-400 bg-cyan-500/10 font-bold' : 'text-slate-400 hover:text-cyan-400'
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            {section === 'Account' && <Account />}

            {section === 'Notifications' && (
              <Panel title="NOTIFICATIONS">
                <ProfileToggle field="notify_likes" title="Likes" text="When someone likes your clip" />
                <ProfileToggle field="notify_comments" title="Comments" text="When someone comments on your clip" />
                <ProfileToggle field="notify_follows" title="New followers" text="When someone follows you" />
                <DeviceAlerts />
              </Panel>
            )}

            {section === 'Privacy' && (
              <Panel title="PRIVACY">
                <ProfileToggle field="allow_comments" title="Allow comments" text="Let others comment on your clips" />
                <DeleteAccount />
              </Panel>
            )}

            {section === 'Appearance' && (
              <Panel title="APPEARANCE">
                <Row title="Dark mode" text="Saved on this device">
                  <Toggle label="Dark mode" value={isDark} onChange={toggleTheme} />
                </Row>
              </Panel>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  )
}

export default Settings
