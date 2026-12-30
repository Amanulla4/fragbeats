import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, HandCoins, ShieldOff, WifiOff, X } from 'lucide-react'
import Empty from '../components/Empty'
import Footer from '../components/Footer'
import Modal from '../components/Modal'
import Navbar from '../components/Navbar'
import SEO from '../components/SEO'
import { useToast } from '../context/ToastContext'
import { isUpiId, rupees, showsPhoneNumber } from '../lib/clipcash'
import { weekLabel } from '../lib/challenge'
import { timeAgo } from '../lib/format'
import { supabase } from '../lib/supabase'

function AccountForm({ account, onSaved, onCancel }) {
  const toast = useToast()
  const [upi, setUpi] = useState(account?.upi_id || '')
  const [name, setName] = useState(account?.payee_name || '')
  const [adult, setAdult] = useState(false)
  const [busy, setBusy] = useState(false)
  const wrong = upi.trim() !== '' && !isUpiId(upi)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('save_clipcash', { p_upi: upi, p_name: name, p_adult: adult })
    setBusy(false)
    if (error) {
      toast.error('Could not save. Check your UPI ID and try again.')
      return
    }
    toast.success('ClipCash is on')
    onSaved()
  }

  return (
    <form onSubmit={save} className="bg-card border border-line rounded-xl p-5 md:p-6">
      <label className="label" htmlFor="upi">Your UPI ID</label>
      <input
        id="upi"
        required
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="name@okaxis"
        value={upi}
        onChange={(event) => setUpi(event.target.value)}
        aria-invalid={wrong}
        aria-describedby="upi-help"
        className="field"
      />
      <p id="upi-help" className={`text-sm mt-1.5 ${wrong ? 'text-danger' : 'text-muted'}`}>
        {wrong
          ? 'This does not look like a UPI ID. It has an @ in the middle.'
          : showsPhoneNumber(upi)
            ? 'This UPI ID contains your phone number, so fans will see your number. Most UPI apps let you make another ID.'
            : 'You find it in your UPI app, under your profile. Never enter a PIN here.'}
      </p>

      <label className="label mt-4" htmlFor="payee">Your name, as in your UPI app</label>
      <input id="payee" required minLength={2} maxLength={50} value={name} onChange={(event) => setName(event.target.value)} className="field" />

      <p className="mt-4">
        Logged-in fans who tap Support see this name and UPI ID.
      </p>
      <label className="flex items-start gap-3 mt-3 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={adult}
          onChange={(event) => setAdult(event.target.checked)}
          className="w-6 h-6 accent-accent flex-shrink-0"
        />
        <span>I am 18 or older, and this is my own UPI ID.</span>
      </label>

      <div className="flex gap-3 mt-5">
        {onCancel && <button type="button" onClick={onCancel} className="btn">Cancel</button>}
        <button type="submit" disabled={busy || !isUpiId(upi) || name.trim().length < 2 || !adult} className="btn btn-primary flex-1">
          {account ? 'Save' : 'Turn on ClipCash'}
        </button>
      </div>
    </form>
  )
}

function Weeks({ weeks }) {
  const most = Math.max(...weeks.map((week) => week.amount), 1)
  return (
    <ol className="flex items-end gap-2 h-40" aria-label="Support in the last 8 weeks">
      {weeks.map((week) => (
        <li key={week.starts_on} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center">
          <span className="sr-only">{weekLabel(week.starts_on)}: {rupees(week.amount)}</span>
          <span className="text-xs tabular-nums mb-1" aria-hidden="true">{week.amount > 0 && rupees(week.amount)}</span>
          <span
            aria-hidden="true"
            className={`w-full rounded-t ${week.amount > 0 ? 'bg-accent' : 'bg-raised'}`}
            style={{ height: `${Math.max(3, (week.amount / most) * 70)}%` }}
          />
          <span className="text-muted text-[11px] mt-1.5 whitespace-nowrap" aria-hidden="true">
            {weekLabel(week.starts_on).split(' to ')[0]}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Support({ item, busy, onDecide }) {
  const waiting = item.status === 'waiting'
  return (
    <li className="py-4">
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 break-words">
          {item.username
            ? <Link to={`/u/${item.username}`} className="font-semibold hover:text-accent">@{item.username}</Link>
            : <span className="font-semibold">Deleted account</span>}
          {item.hidden && <span className="text-muted"> (name hidden)</span>}
        </span>
        <span className="text-xl font-bold tabular-nums">{rupees(item.amount)}</span>
      </p>
      {item.message && <p className="mt-1 break-words">{item.message}</p>}
      <p className="text-muted text-sm mt-1">
        {item.clip_id ? <Link to={`/clip/${item.clip_id}`} className="hover:text-ink">{item.title}</Link> : 'Deleted clip'}, {timeAgo(item.created_at)}
      </p>
      {waiting ? (
        <div className="flex flex-wrap gap-2 mt-3">
          <button type="button" disabled={busy} onClick={() => onDecide(item, true)} className="btn btn-primary">
            <Check className="w-5 h-5" /> It arrived
          </button>
          <button type="button" disabled={busy} onClick={() => onDecide(item, false)} className="btn">
            <X className="w-5 h-5" /> Not found
          </button>
        </div>
      ) : (
        <p className="text-sm mt-1.5">
          <span className={item.status === 'confirmed' ? 'text-good font-semibold' : 'text-muted'}>
            {item.status === 'confirmed' ? 'Arrived' : 'Not found'}
          </span>
          {item.can_change && (
            <button type="button" disabled={busy} onClick={() => onDecide(item, item.status !== 'confirmed')} className="text-accent font-medium ml-3 min-h-9">
              Change to {item.status === 'confirmed' ? 'not found' : 'arrived'}
            </button>
          )}
        </p>
      )}
    </li>
  )
}

function ClipCash() {
  const toast = useToast()
  const [data, setData] = useState(null)
  const [failed, setFailed] = useState(false)
  const [editing, setEditing] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_my_clipcash')
    setFailed(Boolean(error))
    if (data) setData(data)
  }, [])

  useEffect(() => {
    // State is only set after the answer arrives.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load()
    const onReturn = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [load])

  async function run(name, args, done) {
    setBusy(true)
    const { error } = await supabase.rpc(name, args)
    if (error) toast.error('Could not save. Try again.')
    else toast.success(done)
    await load()
    setBusy(false)
    return !error
  }

  const decide = (item, arrived) =>
    run('decide_support', { p_id: item.id, p_arrived: arrived }, arrived ? 'Confirmed. The fan gets a thank you.' : 'Marked as not found')

  const account = data?.account
  const waiting = data?.supports.filter((item) => item.status === 'waiting') || []
  const decided = data?.supports.filter((item) => item.status !== 'waiting') || []

  return (
    <div className="min-h-screen">
      <SEO title="ClipCash" description="Fans can support the gaming clips they love." url="/clipcash" />
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 md:px-8 pt-24 pb-20">
        <h1 className="text-4xl">ClipCash</h1>
        <p className="text-muted text-lg mt-2">
          Fans pay you directly in their UPI app. FragBeats never touches the money and takes no cut.
        </p>

        {failed && !data && (
          <Empty icon={WifiOff} title="ClipCash could not be loaded" text="Check your connection.">
            <button type="button" onClick={load} className="btn btn-primary">Try again</button>
          </Empty>
        )}
        {!data && !failed && <div className="h-64 rounded-xl bg-card animate-pulse mt-8" aria-hidden="true" />}

        {data?.blocked && (
          <div className="mt-8 flex gap-3 bg-card border border-line rounded-xl p-5">
            <ShieldOff className="w-6 h-6 text-danger flex-shrink-0" aria-hidden="true" />
            <p>ClipCash is switched off for your account. Write to us on the <Link to="/about#contact" className="text-accent">About page</Link> if you think this is a mistake.</p>
          </div>
        )}

        {data && !data.blocked && (!account || editing) && (
          <div className="mt-8">
            {!account && (
              <ol className="list-decimal pl-5 mb-6 flex flex-col gap-1.5 marker:text-muted">
                <li>Add your UPI ID. Your clips get a Support button.</li>
                <li>A fan pays you in their UPI app and tells you here.</li>
                <li>You check your UPI app and confirm. Then the fan's name shows on the clip.</li>
              </ol>
            )}
            <AccountForm
              account={account}
              onCancel={account && (() => setEditing(false))}
              onSaved={() => { setEditing(false); load() }}
            />
          </div>
        )}

        {data && !data.blocked && account && !editing && (
          <div className="mt-8 bg-card border border-line rounded-xl p-5">
            <p className="flex items-center gap-2 font-semibold">
              <HandCoins className={`w-5 h-5 ${account.is_on ? 'text-accent' : 'text-muted'}`} aria-hidden="true" />
              {account.is_on ? 'ClipCash is on' : 'ClipCash is paused'}
            </p>
            <p className="text-muted mt-1 break-all">{account.payee_name}, {account.upi_id}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => run('set_clipcash', { p_on: !account.is_on }, account.is_on ? 'Paused' : 'ClipCash is on')}
                className={`btn ${account.is_on ? '' : 'btn-primary'}`}
              >
                {account.is_on ? 'Pause' : 'Turn on'}
              </button>
              <button type="button" onClick={() => setEditing(true)} className="btn">Change</button>
              <button type="button" onClick={() => setRemoving(true)} className="btn text-danger">Delete UPI ID</button>
            </div>
          </div>
        )}

        {waiting.length > 0 && (
          <section className="mt-10">
            <h2 className="text-2xl">Check these payments</h2>
            <p className="text-muted">Look in your UPI app or bank messages first. A screenshot from a fan is not proof.</p>
            <ul className="divide-y divide-line mt-1">
              {waiting.map((item) => <Support key={item.id} item={item} busy={busy} onDecide={decide} />)}
            </ul>
          </section>
        )}

        {data && (account || data.supports.length > 0) && (
          <>
            <section className="mt-10">
              <h2 className="text-2xl">Your support</h2>
              <p className="mt-1 mb-6"><span className="text-4xl font-bold tabular-nums">{rupees(data.total)}</span> <span className="text-muted">confirmed by you</span></p>
              <Weeks weeks={data.weeks} />
              {waiting.length === 0 && (
                <p className="text-muted mt-6">
                  Money arrived but nothing shows here? FragBeats cannot see your bank. Ask the fan to open your clip, tap Support and then "I paid". They do not pay again.
                </p>
              )}
            </section>

            {data.clips.length > 0 && (
              <section className="mt-10">
                <h2 className="text-2xl mb-1">By clip</h2>
                <ul className="divide-y divide-line">
                  {data.clips.map((clip) => (
                    <li key={clip.id} className="py-3 flex items-baseline justify-between gap-4">
                      <Link to={`/clip/${clip.id}`} className="min-w-0 truncate hover:text-accent">{clip.title}</Link>
                      <span className="font-semibold tabular-nums">{rupees(clip.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {decided.length > 0 && (
              <section className="mt-10">
                <h2 className="text-2xl mb-1">History</h2>
                <ul className="divide-y divide-line">
                  {decided.map((item) => <Support key={item.id} item={item} busy={busy} onDecide={decide} />)}
                </ul>
              </section>
            )}

            <p className="text-muted text-sm mt-10">
              Money from fans can count as income. Ask a tax advisor if you are not sure what to declare.
            </p>
          </>
        )}
      </main>
      <Footer />

      {removing && (
        <Modal title="Delete your UPI ID" onClose={() => setRemoving(false)}>
          <p className="text-muted">The Support button goes away from your clips. Your history stays here.</p>
          <button
            type="button"
            disabled={busy}
            onClick={async () => { if (await run('delete_clipcash', {}, 'UPI ID deleted')) setRemoving(false) }}
            className="btn btn-danger w-full mt-5"
          >
            Delete UPI ID
          </button>
        </Modal>
      )}
    </div>
  )
}

export default ClipCash
