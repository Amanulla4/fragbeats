import { useState } from 'react'
import { BellRing, X } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { isPushOn, pushSupport, turnOnPush } from '../lib/push'

const CLOSED = 'fragbeats-alerts-prompt-closed'

const wasClosed = () => {
  try {
    return localStorage.getItem(CLOSED) === '1'
  } catch {
    return false
  }
}

// Offers alerts on this phone, until they are on or the player closes it.
function AlertsPrompt() {
  const toast = useToast()
  const [open, setOpen] = useState(() => pushSupport() === 'ready' && !isPushOn() && !wasClosed())
  const [busy, setBusy] = useState(false)

  if (!open) return null

  function close() {
    try {
      localStorage.setItem(CLOSED, '1')
    } catch {
      // Private mode: it shows again next time.
    }
    setOpen(false)
  }

  async function turnOn() {
    setBusy(true)
    try {
      if (await turnOnPush()) toast.success('Alerts are on')
      else toast.show('You can turn alerts on later in Settings')
      close()
    } catch (error) {
      console.error('Push error:', error)
      toast.error('Could not turn on alerts. Try again.')
    }
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-card pl-4 pr-1 py-2.5 mb-5">
      <BellRing className="w-6 h-6 text-accent flex-shrink-0" aria-hidden="true" />
      <p className="flex-1 min-w-0">
        <span className="block font-semibold">Get alerts on this device</span>
        <span className="block text-muted text-sm">Also when FragBeats is closed.</span>
      </p>
      <button type="button" onClick={turnOn} disabled={busy} className="btn btn-primary !px-3.5">
        {busy ? 'Wait…' : 'Turn on'}
      </button>
      <button type="button" onClick={close} aria-label="No alerts" className="icon-btn">
        <X className="w-5 h-5" />
      </button>
    </div>
  )
}

export default AlertsPrompt
