import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { startedSupport } from '../lib/clipcash'
import SupportModal from './SupportModal'

// Phones often close the page while the fan pays in the UPI app. When the fan
// opens FragBeats again, on any page, this asks whether the payment was made.
function PaidQuestion() {
  const { user } = useAuth()
  const [started, setStarted] = useState(null)
  const userId = user?.id

  useEffect(() => {
    if (!userId) return
    const look = () => {
      if (document.visibilityState !== 'visible' || document.querySelector('[role="dialog"]')) return
      setStarted(startedSupport(userId))
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [userId])

  if (!started || started.userId !== userId) return null

  return (
    <SupportModal
      clipId={started.clipId}
      creatorName={started.creatorName}
      paidAmount={started.amount}
      onClose={() => setStarted(null)}
    />
  )
}

export default PaidQuestion
