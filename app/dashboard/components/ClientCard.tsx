'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

interface Client {
  id: string
  name: string
  email?: string | null
  phone?: string | null
  sessions_remaining: number | null
}

interface ClientCardProps {
  client: Client
}

const DRAFTS_STORAGE_KEY = 'push-session-drafts'

export function ClientCard({ client }: ClientCardProps) {
  const router = useRouter()
  const [hasActiveSession, setHasActiveSession] = useState(false)

  // Check for active session on mount and when storage changes
  useEffect(() => {
    const checkActiveSession = () => {
      try {
        const stored = localStorage.getItem(DRAFTS_STORAGE_KEY)
        if (stored) {
          const parsed = JSON.parse(stored)
          const draft = parsed[client.id]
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

    // Listen for storage changes (in case session is started in another tab)
    window.addEventListener('storage', checkActiveSession)
    return () => window.removeEventListener('storage', checkActiveSession)
  }, [client.id])

  const handleClick = () => {
    if (hasActiveSession) {
      // Go to session page with this client
      router.push(`/dashboard/session?clientId=${client.id}`)
    } else {
      // Go to client progress page
      router.push(`/dashboard/client/${client.id}`)
    }
  }

  return (
    <div
      onClick={handleClick}
      className={`block rounded-lg border p-4 cursor-pointer transition-colors ${
        hasActiveSession
          ? 'border-yellow-400 bg-yellow-50 hover:bg-yellow-100'
          : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-gray-900">{client.name}</span>
            {hasActiveSession && (
              <span className="inline-flex items-center rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-semibold text-yellow-800">
                Session Active
              </span>
            )}
          </div>
          <div className="text-sm text-gray-500">
            {client.email || client.phone || 'No contact info'}
          </div>
        </div>
        <div className="text-right">
          {client.sessions_remaining !== null && client.sessions_remaining !== undefined ? (
            <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
              client.sessions_remaining <= 3
                ? 'bg-red-100 text-red-800'
                : 'bg-green-100 text-green-800'
            }`}>
              {client.sessions_remaining} sessions
            </span>
          ) : (
            <span className="text-sm text-gray-400">Unlimited</span>
          )}
        </div>
      </div>
    </div>
  )
}
