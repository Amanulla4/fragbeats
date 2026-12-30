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
import { isPushOn, pushSupport, turnOffPush, turnOnPush } from '../lib/push'
import { supabase } from '../lib/supabase'
import { makeAvatar } from '../lib/video'

const SECTIONS = ['Account', 'Notifications', 'Privacy', 'Appearance']
const INPUT = 'field disabled:opacity-60'
const LABEL = 'label'
const BUTTON = 'btn btn-primary self-start'

function Row({ title, text, children }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 border-b border-line last:border-0">
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-muted text-sm mt-0.5">{text}</div>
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
      className={`w-12 h-6 rounded-full relative flex-shrink-0 disabled:opacity-50 ${
        value ? 'bg-accent' : 'bg-muted'
      }`}
    >
      <span className={`absolute top-1 w-4 h-4 rounded-full bg-white ${value ? 'left-7' : 'left-1'}`} />
    </button>
  )
}

function Panel({ title, children }) {
  return (
    <div>
      <h2 className="text-2xl mb-4">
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
    <Panel title="Account">
      <div className="flex items-center gap-4 mb-6 pb-6 border-b border-line">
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
          className="btn flex-shrink-0"
        >
          Change picture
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
          <p className="text-muted text-sm mt-1">{USERNAME_HELP}. Changing it changes your profile link.</p>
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
          <p className="text-muted text-sm mt-1 text-right">{bio.length}/160</p>
        </div>
        <button type="button" onClick={save} disabled={busy || !changed} className={BUTTON}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </div>

      <Link to="/reset-password" className="inline-block mt-6 py-2 text-accent text-sm font-bold hover:underline">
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
  const toast = useToast()
  const [support, setSupport] = useState(pushSupport)
  const [on, setOn] = useState(isPushOn)
  const [busy, setBusy] = useState(false)

  async function change(next) {
    setBusy(true)
    try {
      if (next) {
        setOn(await turnOnPush())
        setSupport(pushSupport())
      } else {
        await turnOffPush()
        setOn(false)
      }
    } catch (error) {
      console.error('Push error:', error)
      toast.error('Could not change alerts. Try again.')
      setOn(isPushOn())
    }
    setBusy(false)
  }

  return (
    <Row
      title="Alerts on this device"
      text={
        {
          blocked: 'Blocked. Allow notifications for FragBeats in your browser settings, then open this page again.',
          'needs-install': 'On an iPhone, first add FragBeats to your Home Screen: tap Share, then Add to Home Screen.',
          unsupported: 'This browser does not support alerts.',
        }[support] || 'Get an alert on this phone or computer, also when FragBeats is closed.'
      }
    >
      {support === 'ready' && <Toggle label="Alerts on this device" value={on} onChange={change} disabled={busy} />}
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
      <div className="text-danger font-semibold">Delete account</div>
      <p className="text-muted text-sm mt-0.5 mb-3">
        Deletes your profile, clips, comments and likes for good. This cannot be undone.
      </p>
      {open ? (
        <div className="flex flex-col gap-3 max-w-sm">
          <label htmlFor="confirm" className="text-muted text-sm">
            Type <b className="text-ink">{profile.username}</b> to confirm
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
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className="btn">
              Cancel
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busy || typed.trim() !== profile.username}
              className="btn btn-danger"
            >
              {busy ? 'Deleting...' : 'Delete for good'}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn text-danger"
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

      <div className="max-w-4xl mx-auto px-4 md:px-8 pt-24 pb-16">
        <h1 className="text-4xl mb-6">
          Settings
        </h1>

        <div className="grid md:grid-cols-[11rem_1fr] gap-8 md:gap-14">
          <div className="flex flex-wrap md:flex-col gap-2 self-start">
            {SECTIONS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setSection(name)}
                aria-pressed={section === name}
                className="chip md:text-left"
              >
                {name}
              </button>
            ))}
          </div>

          <div className="max-w-xl">
            {section === 'Account' && <Account />}

            {section === 'Notifications' && (
              <Panel title="Notifications">
                <ProfileToggle field="notify_likes" title="Likes" text="When someone likes your clip" />
                <ProfileToggle field="notify_comments" title="Comments" text="When someone comments on your clip" />
                <ProfileToggle field="notify_follows" title="New followers" text="When someone follows you" />
                <DeviceAlerts />
              </Panel>
            )}

            {section === 'Privacy' && (
              <Panel title="Privacy">
                <ProfileToggle field="allow_comments" title="Allow comments" text="Let others comment on your clips" />
                <DeleteAccount />
              </Panel>
            )}

            {section === 'Appearance' && (
              <Panel title="Appearance">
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
