import { useEffect, useState } from 'react'
import { Copy, Download } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { AMOUNTS, MAX_AMOUNT, qrPicture, rupees, upiLink } from '../lib/clipcash'
import { supabase } from '../lib/supabase'
import Modal from './Modal'

// Three steps: how much, pay in a UPI app, tell the creator.
function SupportModal({ clip, creatorName, onClose }) {
  const toast = useToast()
  const [details, setDetails] = useState(null)
  const [failed, setFailed] = useState(false)
  const [step, setStep] = useState('amount')
  const [amount, setAmount] = useState('20')
  const [picture, setPicture] = useState(null)
  const [message, setMessage] = useState('')
  const [hidden, setHidden] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    supabase.rpc('get_support_details', { p_clip: clip.id }).then(({ data, error }) => {
      if (!active) return
      setDetails(data)
      setFailed(Boolean(error))
    })
    return () => {
      active = false
    }
  }, [clip.id])

  const value = Number(amount)
  const valid = Number.isInteger(value) && value >= 1 && value <= MAX_AMOUNT

  async function showQr(event) {
    event.preventDefault()
    setPicture(await qrPicture(upiLink(details, value)))
    setStep('pay')
  }

  async function copyId() {
    try {
      await navigator.clipboard.writeText(details.upi_id)
      toast.success('UPI ID copied')
    } catch {
      toast.error('Could not copy. Press and hold the UPI ID instead.')
    }
  }

  async function tell(event) {
    event.preventDefault()
    setBusy(true)
    const { error } = await supabase.rpc('claim_support', {
      p_clip: clip.id, p_amount: value, p_message: message, p_hidden: hidden,
    })
    setBusy(false)

    if (!error) setStep('done')
    else if (error.message === 'Too many today') toast.error('You sent many today. Try again tomorrow.')
    else toast.error('Could not tell the creator. Try again.')
  }

  const title = step === 'done' ? 'Thank you' : `Support @${creatorName}`

  return (
    <Modal title={title} onClose={onClose}>
      {failed && <p className="text-muted">Support is not open right now. Close this and try again.</p>}
      {!failed && !details && <p className="text-muted">Loading…</p>}

      {details?.waiting && step !== 'done' && (
        <p className="text-muted">
          You already told @{creatorName} about a payment for this clip. When they have checked it, you can support it again.
        </p>
      )}

      {details && !details.waiting && step === 'amount' && (
        <form onSubmit={showQr}>
          <p className="text-muted mb-4">
            You pay @{creatorName} directly in your UPI app. FragBeats takes nothing.
          </p>
          <div className="flex flex-wrap gap-2">
            {AMOUNTS.map((item) => (
              <button key={item} type="button" onClick={() => setAmount(String(item))} aria-pressed={value === item} className="chip">
                {rupees(item)}
              </button>
            ))}
          </div>
          <label className="label mt-4" htmlFor="support-amount">Or another amount, up to {rupees(MAX_AMOUNT)}</label>
          <input
            id="support-amount"
            type="number"
            inputMode="numeric"
            required
            min={1}
            max={MAX_AMOUNT}
            step={1}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="field"
          />
          <button type="submit" disabled={!valid} className="btn btn-primary w-full mt-5">
            {valid ? `Pay ${rupees(value)}` : 'Pay'}
          </button>
        </form>
      )}

      {step === 'pay' && (
        <div>
          <div className="flex flex-col items-center text-center">
            <img src={picture} alt={`UPI QR code for ${details.payee_name}`} className="w-52 rounded-lg" />
            <p className="mt-3 text-2xl font-bold">{rupees(value)}</p>
            <p className="max-w-full break-all">to <span className="font-semibold">{details.payee_name}</span></p>
            <p className="max-w-full text-muted break-all select-all">{details.upi_id}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <button type="button" onClick={copyId} className="btn">
              <Copy className="w-5 h-5" /> Copy UPI ID
            </button>
            <a href={picture} download={`FragBeats-${creatorName}.png`} className="btn">
              <Download className="w-5 h-5" /> Save QR
            </a>
          </div>
          <p className="text-muted text-sm mt-4">
            On this phone: save the QR and open it in your UPI app from the gallery, or paste the UPI ID there.
          </p>
          <p className="text-sm mt-2">
            <span className="font-semibold">Before you pay,</span> check that your UPI app shows a name you expect.
            FragBeats cannot give money back.
          </p>
          <div className="flex gap-3 mt-5">
            <button type="button" onClick={() => setStep('amount')} className="btn">Back</button>
            <button type="button" onClick={() => setStep('tell')} className="btn btn-primary flex-1">I paid</button>
          </div>
        </div>
      )}

      {step === 'tell' && (
        <form onSubmit={tell}>
          <p className="text-muted mb-4">
            @{creatorName} checks their UPI app and confirms your {rupees(value)}. Then your name shows on this clip, without the amount.
          </p>
          <label className="label" htmlFor="support-message">Message (optional)</label>
          <input
            id="support-message"
            maxLength={140}
            placeholder="Mast clip!"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            className="field"
          />
          <label className="flex items-center gap-3 mt-4 cursor-pointer min-h-11">
            <input
              type="checkbox"
              checked={hidden}
              onChange={(event) => setHidden(event.target.checked)}
              className="w-6 h-6 accent-accent flex-shrink-0"
            />
            <span>Hide my name on the clip. Only @{creatorName} sees it.</span>
          </label>
          <div className="flex gap-3 mt-5">
            <button type="button" onClick={() => setStep('pay')} className="btn">Back</button>
            <button type="submit" disabled={busy} className="btn btn-primary flex-1">
              {busy ? 'Sending…' : 'Tell the creator'}
            </button>
          </div>
        </form>
      )}

      {step === 'done' && (
        <>
          <p className="text-muted">
            @{creatorName} got your message. You see it in your activity when they have checked the payment.
          </p>
          <button type="button" onClick={onClose} className="btn btn-primary w-full mt-5">Back to the clip</button>
        </>
      )}
    </Modal>
  )
}

export default SupportModal
