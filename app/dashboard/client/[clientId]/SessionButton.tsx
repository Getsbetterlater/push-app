'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface SessionButtonProps {
  clientId: string
}

const DRAFTS_STORAGE_KEY = 'push-session-drafts'

export function SessionButton({ clientId }: SessionButtonProps) {
  const [hasActiveSession, setHasActiveSession] = useState(false)

  useEffect(() => {
    const checkActiveSession = () => {
      try {
        const stored = localStorage.getItem(DRAFTS_STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored)
          const draft = parsed[clientId]
          if (draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)) {
            setHasActiveSession(true)
            return
          }
        }
      } catch (e) {
        console.error('Failed to check active session:', e)
      }
      setHasActiveSession(false)
    }

    checkActiveSession()

    // Listen for storage changes
    window.addEventListener('storage', checkActiveSession)

    // Also check periodically in case session was updated in same tab
    const interval = setInterval(checkActiveSession, 1000)

    return () => {
      window.removeEventListener('storage', checkActiveSession)
      clearInterval(interval)
    }
  }, [clientId])

  return (
    <Link
      href={`/dashboard/session?clientId=${clientId}`}
      className={`rounded-md px-4 py-2 text-sm font-semibold text-white shadow-sm ${
        hasActiveSession
          ? 'bg-yellow-600 hover:bg-yellow-500'
          : 'bg-indigo-600 hover:bg-indigo-500'
      }`}
    >
      {hasActiveSession ? 'Resume Session' : 'Start Session'}
    </Link>
  )
}
