import { useState } from 'react'
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { shareOnWhatsApp } from '../lib/social'
import Modal from './Modal'

function ShareModal({ clip, onClose }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const url = `${window.location.origin}/clip/${clip.id}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Could not copy. Press and hold the link instead.')
    }
  }

  return (
    <Modal title="Share this clip" onClose={onClose}>
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => shareOnWhatsApp(clip)} className="btn btn-primary">
          <MessageCircle className="w-5 h-5" /> Send on WhatsApp
        </button>
        {navigator.share && (
          <button
            type="button"
            onClick={() => navigator.share({ title: clip.title, url }).catch(() => {})}
            className="btn"
          >
            <Share2 className="w-5 h-5" /> Other apps
          </button>
        )}
        <div className="flex gap-2">
          <input readOnly value={url} aria-label="Link" onFocus={(event) => event.target.select()} className="field min-w-0 flex-1" />
          <button type="button" onClick={copy} className="btn">
            {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

export default ShareModal
