import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// A box in the middle on a computer. On a phone it slides up from the bottom.
// Without onClose it stays until the player answers.
function Modal({ title, onClose, children, className = 'max-w-md p-5 md:p-6' }) {
  const boxRef = useRef(null)
  const closeRef = useRef(onClose)

  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    const before = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    boxRef.current?.focus()

    const onKey = (event) => event.key === 'Escape' && closeRef.current?.()
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      before?.focus?.()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-[60] flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`animate-sheet-in relative w-full bg-card text-ink rounded-t-2xl md:rounded-xl outline-none max-h-[88dvh] overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))] ${className}`}
      >
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-xl">{title}</h2>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Close" className="icon-btn -mr-2">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  )
}

export default Modal
