// src/context/ToastContext.jsx
import { createContext, useContext, useState, useCallback, useMemo, useRef } from 'react'
import { CircleAlert, CircleCheck } from 'lucide-react'

const ToastContext = createContext()

let idCounter = 0

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const timersRef = useRef({})

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id])
      delete timersRef.current[id]
    }
  }, [])

  const showToast = useCallback((message, options = {}) => {
    const id = ++idCounter
    const type = options.type || 'default'
    const duration = options.duration ?? 3000

    setToasts((prev) => {
      const next = [...prev, { id, message, type }]
      // Cap at 3 visible toasts — oldest gets pushed out
      return next.length > 3 ? next.slice(next.length - 3) : next
    })

    if (duration > 0) {
      timersRef.current[id] = setTimeout(() => removeToast(id), duration)
    }

    return id
  }, [removeToast])

  // Stays the same object, so pages can depend on it in effects.
  const toast = useMemo(() => ({
    show: showToast,
    success: (message, options) => showToast(message, { ...options, type: 'success' }),
    error: (message, options) => showToast(message, { ...options, type: 'error' }),
    dismiss: removeToast,
  }), [showToast, removeToast])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  )
}

function ToastViewport({ toasts, onDismiss }) {
  if (toasts.length === 0) return null

  return (
    <div
      className="keep-dark fixed z-[1000] flex flex-col gap-2 pointer-events-none"
      style={{
        bottom: 'calc(88px + env(safe-area-inset-bottom))',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(92vw, 380px)',
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          onClick={() => onDismiss(t.id)}
          className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg cursor-pointer animate-toast-in bg-raised border border-line shadow-xl"
        >
          {t.type === 'success' && <CircleCheck className="w-5 h-5 text-good flex-shrink-0" />}
          {t.type === 'error' && <CircleAlert className="w-5 h-5 text-danger flex-shrink-0" />}
          <span className="font-medium flex-1">{t.message}</span>
        </div>
      ))}
    </div>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return ctx
}
