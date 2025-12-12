'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { logSet, logSetsBatch, finishSession, deleteSession } from './actions'

interface Client {
  id: string
  name: string
  sessions_remaining: number | null
}

interface SetData {
  id: string
  set_number: number
  weight: string | null
  reps: string | null
}

interface Exercise {
  id: string
  name: string
  order_index: number
  sets: SetData[]
}

interface PastSession {
  id: string
  date: string
  exercises: Exercise[]
}

interface SessionLoggerProps {
  trainerId: string
  clients: Client[]
  selectedClientId?: string
  selectedClient?: Client | null
  pastSessions: PastSession[]
}

interface ActiveSet {
  weight: string
  reps: string
}

interface LoggedSet {
  exerciseIndex: number
  setIndex: number
  weight: string
  reps: string
}

// Draft state for a client's in-progress session
interface ClientDraft {
  clientId: string
  selectedRoutine: PastSession | null
  currentExerciseIndex: number
  currentSetIndex: number
  activeSet: ActiveSet
  loggedSets: LoggedSet[]
  sessionId: string | null
  sessionDate: string
  showExerciseSelector: boolean
}

const DRAFTS_STORAGE_KEY = 'push-session-drafts'

// Helper to load drafts from localStorage
function loadDraftsFromStorage(): Map<string, ClientDraft> {
  if (typeof window === 'undefined') return new Map()
  try {
    const stored = localStorage.getItem(DRAFTS_STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      return new Map(Object.entries(parsed))
    }
  } catch (e) {
    console.error('Failed to load drafts from storage:', e)
  }
  return new Map()
}

// Helper to save drafts to localStorage
function saveDraftsToStorage(drafts: Map<string, ClientDraft>) {
  if (typeof window === 'undefined') return
  try {
    const obj = Object.fromEntries(drafts)
    localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(obj))
  } catch (e) {
    console.error('Failed to save drafts to storage:', e)
  }
}

// Export function to check if a client has an active session
export function getActiveSessionForClient(clientId: string): ClientDraft | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = localStorage.getItem(DRAFTS_STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      const draft = parsed[clientId]
      if (draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)) {
        return draft
      }
    }
  } catch (e) {
    console.error('Failed to check active session:', e)
  }
  return null
}

export function SessionLogger({
  trainerId,
  clients,
  selectedClientId,
  selectedClient,
  pastSessions,
}: SessionLoggerProps) {
  const router = useRouter()

  // Multi-client session drafts - initialized from localStorage
  const [clientDrafts, setClientDrafts] = useState<Map<string, ClientDraft>>(() => loadDraftsFromStorage())
  const [showClientPicker, setShowClientPicker] = useState(false)

  // Current session state
  const [selectedRoutine, setSelectedRoutine] = useState<PastSession | null>(null)
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0)
  const [currentSetIndex, setCurrentSetIndex] = useState(0)
  const [activeSet, setActiveSet] = useState<ActiveSet>({ weight: '', reps: '' })
  const [loggedSets, setLoggedSets] = useState<LoggedSet[]>([])
  const [logging, setLogging] = useState(false)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [sessionComplete, setSessionComplete] = useState(false)
  const [showExerciseSelector, setShowExerciseSelector] = useState(false)
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().split('T')[0])
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null)
  const [finishingExercise, setFinishingExercise] = useState(false)
  const [localPastSessions, setLocalPastSessions] = useState<PastSession[]>(pastSessions)

  const justLoggedRef = useRef(false)
  const justSavedDraftRef = useRef(false)

  // Update local sessions when props change
  useEffect(() => {
    setLocalPastSessions(pastSessions)
  }, [pastSessions])

  // Load draft when client changes
  useEffect(() => {
    // Skip if we just saved the draft ourselves
    if (justSavedDraftRef.current) {
      justSavedDraftRef.current = false
      return
    }

    if (selectedClientId) {
      const draft = clientDrafts.get(selectedClientId)
      if (draft) {
        setSelectedRoutine(draft.selectedRoutine)
        setCurrentExerciseIndex(draft.currentExerciseIndex)
        setCurrentSetIndex(draft.currentSetIndex)
        setActiveSet(draft.activeSet)
        setLoggedSets(draft.loggedSets)
        setSessionId(draft.sessionId)
        setSessionDate(draft.sessionDate)
        setShowExerciseSelector(draft.showExerciseSelector)
      } else {
        // Reset to initial state for new client
        setSelectedRoutine(null)
        setCurrentExerciseIndex(0)
        setCurrentSetIndex(0)
        setActiveSet({ weight: '', reps: '' })
        setLoggedSets([])
        setSessionId(null)
        setSessionDate(new Date().toISOString().split('T')[0])
        setShowExerciseSelector(false)
      }
      setSessionComplete(false)
    }
  }, [selectedClientId, clientDrafts])

  // Parse numeric value from weight string (e.g., "135 lbs" -> "135")
  const parseWeight = (weight: string | null): string => {
    if (!weight) return ''
    const num = parseFloat(weight)
    return isNaN(num) ? '' : num.toString()
  }

  // Initialize active set when exercise or set changes
  // Skip if we just logged a set (keep the weight/reps we just used)
  useEffect(() => {
    if (justLoggedRef.current) {
      justLoggedRef.current = false
      return
    }
    if (selectedRoutine && !showExerciseSelector) {
      const exercise = selectedRoutine.exercises[currentExerciseIndex]
      if (exercise) {
        const set = exercise.sets[currentSetIndex]
        if (set) {
          setActiveSet({
            weight: parseWeight(set.weight),
            reps: set.reps || '',
          })
        }
      }
    }
  }, [selectedRoutine, currentExerciseIndex, currentSetIndex, showExerciseSelector])

  // Save current session as draft (also persists to localStorage)
  const saveCurrentDraft = () => {
    if (!selectedClientId || !selectedRoutine) return

    const draft: ClientDraft = {
      clientId: selectedClientId,
      selectedRoutine,
      currentExerciseIndex,
      currentSetIndex,
      activeSet,
      loggedSets,
      sessionId,
      sessionDate,
      showExerciseSelector,
    }

    // Set flag to prevent reloading our own save
    justSavedDraftRef.current = true

    setClientDrafts(prev => {
      const newDrafts = new Map(prev)
      newDrafts.set(selectedClientId, draft)
      saveDraftsToStorage(newDrafts)
      return newDrafts
    })
  }

  // Get active client sessions count
  const getActiveSessionsCount = () => {
    return Array.from(clientDrafts.values()).filter(d => d.loggedSets?.length > 0 || d.sessionId || d.selectedRoutine).length
  }

  // Step 1: Client Selection
  if (!selectedClientId || !selectedClient) {
    return (
      <div className="p-4">
        <div className="mx-auto max-w-lg">
          <h1 className="text-2xl font-bold text-gray-900 mb-6">Start Session</h1>
          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Select Client</h2>
            {clients.length === 0 ? (
              <p className="text-gray-500">No clients yet. Add a client first.</p>
            ) : (
              <div className="space-y-2">
                {clients.map((client) => {
                  const draft = clientDrafts.get(client.id)
                  const hasActiveDraft = draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)

                  return (
                    <button
                      key={client.id}
                      onClick={() => router.push(`/dashboard/session?clientId=${client.id}`)}
                      className={`w-full text-left p-4 rounded-lg border transition-colors ${
                        hasActiveDraft
                          ? 'border-yellow-500 bg-yellow-50 hover:border-yellow-600'
                          : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-medium text-gray-900">{client.name}</div>
                        {hasActiveDraft && (
                          <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full">
                            Session Active
                          </span>
                        )}
                      </div>
                      {client.sessions_remaining !== null && (
                        <div className="text-sm text-gray-500">
                          {client.sessions_remaining} sessions remaining
                        </div>
                      )}
                      {hasActiveDraft && draft && (
                        <div className="text-sm text-yellow-700 mt-1">
                          {draft.loggedSets.length} sets logged
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="mt-4 text-sm text-gray-500 hover:text-gray-700"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    )
  }

  // Initialize active set when exercise changes
  const initializeSetForExercise = (exerciseIdx: number, setIdx: number = 0) => {
    if (selectedRoutine && selectedRoutine.exercises[exerciseIdx]) {
      const exercise = selectedRoutine.exercises[exerciseIdx]
      const set = exercise.sets[setIdx]
      if (set) {
        setActiveSet({
          weight: parseWeight(set.weight),
          reps: set.reps || '',
        })
      }
    }
  }

  const selectExercise = (exerciseIdx: number) => {
    setCurrentExerciseIndex(exerciseIdx)
    setCurrentSetIndex(0)
    initializeSetForExercise(exerciseIdx, 0)
  }

  const handleSwitchClient = () => {
    saveCurrentDraft()
    setShowClientPicker(true)
  }

  const handleSelectClientFromPicker = (clientId: string) => {
    setShowClientPicker(false)
    router.push(`/dashboard/session?clientId=${clientId}`)
  }

  const handleFinishSession = async () => {
    if (!selectedRoutine) return

    setFinishing(true)

    // STEP 1: Instantly compute all remaining sets (no API calls)
    const setsToAdd: LoggedSet[] = []
    const batchSets: {
      exerciseName: string
      exerciseOrder: number
      setNumber: number
      weight: string
      reps: string
    }[] = []

    for (let exerciseIdx = 0; exerciseIdx < selectedRoutine.exercises.length; exerciseIdx++) {
      const exercise = selectedRoutine.exercises[exerciseIdx]
      const exerciseLoggedSets = loggedSets.filter(s => s.exerciseIndex === exerciseIdx)
      const setsAlreadyLogged = exerciseLoggedSets.length
      const totalSets = exercise.sets.length

      // Skip if all sets already logged for this exercise
      if (setsAlreadyLogged >= totalSets) continue

      // Determine weight/reps to use for this exercise
      let weightToUse: string
      let repsToUse: string

      if (exerciseLoggedSets.length > 0) {
        // Use most recent logged set's values
        const lastSet = exerciseLoggedSets[exerciseLoggedSets.length - 1]
        weightToUse = lastSet.weight
        repsToUse = lastSet.reps
      } else {
        // Use prepopulated values from the routine
        const firstSet = exercise.sets[0]
        weightToUse = parseWeight(firstSet?.weight) || '0'
        repsToUse = firstSet?.reps || '0'
      }

      // Add all remaining sets for this exercise
      for (let setIdx = setsAlreadyLogged; setIdx < totalSets; setIdx++) {
        setsToAdd.push({
          exerciseIndex: exerciseIdx,
          setIndex: setIdx,
          weight: weightToUse,
          reps: repsToUse,
        })

        batchSets.push({
          exerciseName: exercise.name,
          exerciseOrder: exerciseIdx,
          setNumber: setIdx + 1,
          weight: weightToUse,
          reps: repsToUse,
        })
      }
    }

    // STEP 2: Update local state instantly (user sees filled sets immediately)
    if (setsToAdd.length > 0) {
      setLoggedSets(prev => [...prev, ...setsToAdd])
    }

    try {
      // STEP 3: Single batch API call to save all new sets
      let currentSessionIdLocal = sessionId

      if (batchSets.length > 0) {
        const batchResult = await logSetsBatch({
          trainerId,
          clientId: selectedClient!.id,
          sessionId: currentSessionIdLocal,
          sessionDate,
          sets: batchSets,
        })

        if (batchResult.error) {
          alert(batchResult.error)
          // Revert local state on error
          setLoggedSets(prev => prev.slice(0, prev.length - setsToAdd.length))
          setFinishing(false)
          return
        }

        if (batchResult.sessionId) {
          currentSessionIdLocal = batchResult.sessionId
          setSessionId(batchResult.sessionId)
        }
      }

      // STEP 4: Finish the session
      if (!currentSessionIdLocal) {
        alert('No session to finish')
        setFinishing(false)
        return
      }

      const result = await finishSession({
        sessionId: currentSessionIdLocal,
        clientId: selectedClient!.id,
      })

      if (result.error) {
        alert(result.error)
        return
      }

      if (result.sessionsRemaining !== undefined && result.sessionsRemaining !== null && result.sessionsRemaining <= 3) {
        alert(`${selectedClient!.name} has ${result.sessionsRemaining} sessions remaining!`)
      }

      // Remove draft for this client (and persist to localStorage)
      setClientDrafts(prev => {
        const newDrafts = new Map(prev)
        newDrafts.delete(selectedClient!.id)
        saveDraftsToStorage(newDrafts)
        return newDrafts
      })

      setSessionComplete(true)
    } catch (error) {
      // Revert local state on error
      setLoggedSets(prev => prev.slice(0, prev.length - setsToAdd.length))
      alert('Failed to finish session')
    } finally {
      setFinishing(false)
    }
  }

  const handleDeleteSession = async (sessionIdToDelete: string) => {
    if (!confirm('Delete this workout pattern? This cannot be undone.')) {
      return
    }

    setDeletingSessionId(sessionIdToDelete)
    try {
      const result = await deleteSession({ sessionId: sessionIdToDelete })

      if (result.error) {
        alert(result.error)
        return
      }

      // Remove from local state immediately
      setLocalPastSessions(prev => prev.filter(s => s.id !== sessionIdToDelete))
    } finally {
      setDeletingSessionId(null)
    }
  }

  // Step 2: Routine Selection
  if (!selectedRoutine) {
    return (
      <div className="p-4">
        <div className="mx-auto max-w-lg">
          {/* Header with Switch Client */}
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-bold text-gray-900">
              {selectedClient.name}
            </h1>
            <button
              onClick={handleSwitchClient}
              className="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
            >
              Switch Client
            </button>
          </div>

          {selectedClient.sessions_remaining !== null && (
            <p className={`text-sm mb-4 ${selectedClient.sessions_remaining <= 3 ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
              {selectedClient.sessions_remaining} sessions remaining
            </p>
          )}

          {/* Date Selection */}
          <div className="bg-white rounded-lg shadow p-4 mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Session Date</label>
            <input
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-gray-900"
            />
          </div>

          <div className="bg-white rounded-lg shadow p-4">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Select Workout Pattern</h2>
            {localPastSessions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500 mb-4">No past workouts found for this client.</p>
                <p className="text-sm text-gray-400">
                  Import a paper workout first to create a routine.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {localPastSessions.map((session) => (
                  <div
                    key={session.id}
                    className="relative"
                  >
                    <button
                      onClick={() => {
                        setSelectedRoutine(session)
                        setShowExerciseSelector(true)
                        // Save draft after selecting routine
                        setTimeout(() => saveCurrentDraft(), 0)
                      }}
                      disabled={deletingSessionId === session.id}
                      className="w-full text-left p-4 rounded-lg border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50 transition-colors disabled:opacity-50 pr-12"
                    >
                      <div className="font-medium text-gray-900">
                        {new Date(session.date + 'T12:00:00').toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                      <div className="text-sm text-gray-500 mt-1">
                        {session.exercises.map(e => e.name).join(', ')}
                      </div>
                    </button>
                    {/* Delete button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleDeleteSession(session.id)
                      }}
                      disabled={deletingSessionId === session.id}
                      className="absolute top-2 right-2 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors disabled:opacity-50"
                      title="Delete workout pattern"
                    >
                      {deletingSessionId === session.id ? (
                        <span className="text-xs">...</span>
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            onClick={() => router.push('/dashboard')}
            className="mt-4 text-sm text-gray-500 hover:text-gray-700"
          >
            ← Back to Dashboard
          </button>
        </div>

        {/* Client Picker Overlay */}
        {showClientPicker && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Switch Client</h2>
                <button
                  onClick={() => setShowClientPicker(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[60vh]">
                <div className="space-y-2">
                  {clients.map((client) => {
                    const draft = clientDrafts.get(client.id)
                    const hasActiveDraft = draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)
                    const isCurrentClient = client.id === selectedClientId

                    return (
                      <button
                        key={client.id}
                        onClick={() => handleSelectClientFromPicker(client.id)}
                        disabled={isCurrentClient}
                        className={`w-full text-left p-4 rounded-lg border transition-colors ${
                          isCurrentClient
                            ? 'border-indigo-500 bg-indigo-50 cursor-default'
                            : hasActiveDraft
                              ? 'border-yellow-500 bg-yellow-50 hover:border-yellow-600'
                              : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium text-gray-900">{client.name}</div>
                          <div className="flex items-center gap-2">
                            {isCurrentClient ? (
                              <span className="text-xs bg-indigo-200 text-indigo-800 px-2 py-1 rounded-full">
                                Current
                              </span>
                            ) : hasActiveDraft ? (
                              <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full">
                                Session Active
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Session Complete
  if (sessionComplete) {
    return (
      <div className="p-4">
        <div className="mx-auto max-w-lg text-center py-12">
          <div className="text-6xl mb-4">🎉</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Session Complete!</h1>
          <p className="text-gray-600 mb-8">
            Great workout with {selectedClient.name}
          </p>
          <div className="space-y-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="block w-full rounded-md bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
            >
              Back to Dashboard
            </button>
            {getActiveSessionsCount() > 0 && (
              <button
                onClick={() => router.push('/dashboard/session')}
                className="block w-full rounded-md bg-gray-100 px-6 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-200"
              >
                Continue with Other Clients ({getActiveSessionsCount()} active)
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Step 3: Exercise Selection
  if (showExerciseSelector) {
    const getExerciseStatus = (exerciseIdx: number) => {
      const setsLogged = loggedSets.filter(s => s.exerciseIndex === exerciseIdx).length
      const totalSets = selectedRoutine.exercises[exerciseIdx].sets.length
      if (setsLogged === 0) return 'pending'
      if (setsLogged >= totalSets) return 'complete'
      return 'in-progress'
    }

    return (
      <div className="p-4">
        <div className="mx-auto max-w-lg">
          {/* Header with Switch Client */}
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-2xl font-bold text-gray-900">
              {selectedClient.name}
            </h1>
            <div className="flex items-center gap-3">
              <button
                onClick={() => router.push(`/dashboard/client/${selectedClient.id}`)}
                className="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
              >
                View Progress
              </button>
              <button
                onClick={handleSwitchClient}
                className="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
              >
                Switch Client
              </button>
              <button
                onClick={handleFinishSession}
                disabled={finishing}
                className="rounded-md bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-500 disabled:bg-gray-400"
              >
                {finishing ? 'Finishing...' : 'Finish Session'}
              </button>
            </div>
          </div>

          {/* Date display */}
          <p className="text-sm text-gray-500 mb-6">
            {new Date(sessionDate + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>

          <div className="bg-white rounded-lg shadow p-4 mb-4">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Select Exercise</h2>
            <div className="space-y-2">
              {selectedRoutine.exercises.map((exercise, idx) => {
                const status = getExerciseStatus(idx)
                const setsLogged = loggedSets.filter(s => s.exerciseIndex === idx).length

                return (
                  <button
                    key={exercise.id}
                    onClick={() => {
                      selectExercise(idx)
                      setShowExerciseSelector(false)
                    }}
                    className={`w-full text-left p-4 rounded-lg border-2 transition-colors ${
                      status === 'complete'
                        ? 'border-green-500 bg-green-50'
                        : status === 'in-progress'
                        ? 'border-yellow-500 bg-yellow-50'
                        : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="font-medium text-gray-900">{exercise.name}</div>
                      <div className="flex items-center gap-2">
                        {status === 'complete' && (
                          <span className="text-green-600 text-sm font-semibold">✓ Done</span>
                        )}
                        {status === 'in-progress' && (
                          <span className="text-yellow-600 text-sm font-semibold">
                            {setsLogged}/{exercise.sets.length}
                          </span>
                        )}
                        {status === 'pending' && (
                          <span className="text-gray-400 text-sm">
                            {exercise.sets.length} sets
                          </span>
                        )}
                      </div>
                    </div>
                    {exercise.sets[0] && (
                      <div className="text-sm text-gray-500 mt-1">
                        Last: {parseWeight(exercise.sets[0].weight) || '?'} lbs × {exercise.sets[0].reps || '?'} reps
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {loggedSets.length > 0 && (
            <div className="text-center text-sm text-gray-500">
              {loggedSets.length} sets logged this session
            </div>
          )}
        </div>

        {/* Client Picker Overlay */}
        {showClientPicker && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[80vh] overflow-hidden">
              <div className="p-4 border-b flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900">Switch Client</h2>
                <button
                  onClick={() => setShowClientPicker(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              <div className="p-4 overflow-y-auto max-h-[60vh]">
                <div className="space-y-2">
                  {clients.map((client) => {
                    const draft = clientDrafts.get(client.id)
                    const hasActiveDraft = draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)
                    const isCurrentClient = client.id === selectedClientId

                    return (
                      <button
                        key={client.id}
                        onClick={() => handleSelectClientFromPicker(client.id)}
                        disabled={isCurrentClient}
                        className={`w-full text-left p-4 rounded-lg border transition-colors ${
                          isCurrentClient
                            ? 'border-indigo-500 bg-indigo-50 cursor-default'
                            : hasActiveDraft
                              ? 'border-yellow-500 bg-yellow-50 hover:border-yellow-600'
                              : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="font-medium text-gray-900">{client.name}</div>
                          <div className="flex items-center gap-2">
                            {isCurrentClient ? (
                              <span className="text-xs bg-indigo-200 text-indigo-800 px-2 py-1 rounded-full">
                                Current
                              </span>
                            ) : hasActiveDraft ? (
                              <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full">
                                Session Active
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // Step 4: Exercise Logging
  const currentExercise = selectedRoutine.exercises[currentExerciseIndex]
  const totalSetsForExercise = currentExercise?.sets.length || 1
  const isLastSet = currentSetIndex === totalSetsForExercise - 1
  const setsLoggedForCurrentExercise = loggedSets.filter(
    s => s.exerciseIndex === currentExerciseIndex
  ).length
  const remainingSetsCount = totalSetsForExercise - setsLoggedForCurrentExercise

  const adjustWeight = (amount: number) => {
    const currentWeight = parseFloat(activeSet.weight) || 0
    const newWeight = Math.max(0, currentWeight + amount)
    setActiveSet(prev => ({ ...prev, weight: newWeight.toString() }))
  }

  const handleLogSet = async () => {
    if (!activeSet.weight || !activeSet.reps) {
      alert('Please enter weight and reps')
      return
    }

    setLogging(true)
    try {
      const result = await logSet({
        trainerId,
        clientId: selectedClient.id,
        sessionId,
        exerciseName: currentExercise.name,
        exerciseOrder: currentExerciseIndex,
        setNumber: currentSetIndex + 1,
        weight: activeSet.weight,
        reps: activeSet.reps,
        sessionDate,
      })

      if (result.error) {
        alert(result.error)
        return
      }

      // Store session ID for subsequent sets
      if (result.sessionId) {
        setSessionId(result.sessionId)
      }

      // Check if we're editing an existing set or logging a new one
      const existingSetIndex = loggedSets.findIndex(
        s => s.exerciseIndex === currentExerciseIndex && s.setIndex === currentSetIndex
      )

      if (existingSetIndex !== -1) {
        // Update existing set
        setLoggedSets(prev => {
          const updated = [...prev]
          updated[existingSetIndex] = {
            exerciseIndex: currentExerciseIndex,
            setIndex: currentSetIndex,
            weight: activeSet.weight,
            reps: activeSet.reps,
          }
          return updated
        })
      } else {
        // Add new logged set
        setLoggedSets(prev => [...prev, {
          exerciseIndex: currentExerciseIndex,
          setIndex: currentSetIndex,
          weight: activeSet.weight,
          reps: activeSet.reps,
        }])
      }

      // Auto-advance to next set or back to exercise selector
      if (!isLastSet) {
        // Next set of same exercise - keep same weight/reps
        justLoggedRef.current = true
        setCurrentSetIndex(prev => prev + 1)
      } else {
        // Finished all sets for this exercise - go back to exercise selector
        setShowExerciseSelector(true)
      }

      // Save draft after logging
      setTimeout(() => saveCurrentDraft(), 0)
    } finally {
      setLogging(false)
    }
  }

  // Finish all remaining sets for the current exercise
  const handleFinishExercise = async () => {
    // Determine weight/reps to use
    let weightToUse = activeSet.weight
    let repsToUse = activeSet.reps

    // If we have logged sets for this exercise, use the most recent one
    const exerciseLoggedSets = loggedSets.filter(s => s.exerciseIndex === currentExerciseIndex)
    if (exerciseLoggedSets.length > 0) {
      const lastSet = exerciseLoggedSets[exerciseLoggedSets.length - 1]
      weightToUse = lastSet.weight
      repsToUse = lastSet.reps
    } else if (!weightToUse || !repsToUse) {
      // Use prepopulated values from the routine
      const set = currentExercise.sets[0]
      if (set) {
        weightToUse = weightToUse || parseWeight(set.weight) || '0'
        repsToUse = repsToUse || set.reps || '0'
      }
    }

    if (!weightToUse || !repsToUse) {
      alert('Please enter weight and reps')
      return
    }

    setFinishingExercise(true)

    // STEP 1: Compute all remaining sets instantly
    const setsToAdd: LoggedSet[] = []
    const batchSets: {
      exerciseName: string
      exerciseOrder: number
      setNumber: number
      weight: string
      reps: string
    }[] = []

    for (let setIdx = setsLoggedForCurrentExercise; setIdx < totalSetsForExercise; setIdx++) {
      setsToAdd.push({
        exerciseIndex: currentExerciseIndex,
        setIndex: setIdx,
        weight: weightToUse,
        reps: repsToUse,
      })

      batchSets.push({
        exerciseName: currentExercise.name,
        exerciseOrder: currentExerciseIndex,
        setNumber: setIdx + 1,
        weight: weightToUse,
        reps: repsToUse,
      })
    }

    // STEP 2: Update local state instantly
    setLoggedSets(prev => [...prev, ...setsToAdd])

    try {
      // STEP 3: Single batch API call
      const batchResult = await logSetsBatch({
        trainerId,
        clientId: selectedClient.id,
        sessionId,
        sessionDate,
        sets: batchSets,
      })

      if (batchResult.error) {
        alert(batchResult.error)
        // Revert local state on error
        setLoggedSets(prev => prev.slice(0, prev.length - setsToAdd.length))
        setFinishingExercise(false)
        return
      }

      if (batchResult.sessionId) {
        setSessionId(batchResult.sessionId)
      }

      // Go back to exercise selector
      setShowExerciseSelector(true)

      // Save draft after finishing exercise
      setTimeout(() => saveCurrentDraft(), 0)
    } catch (error) {
      // Revert local state on error
      setLoggedSets(prev => prev.slice(0, prev.length - setsToAdd.length))
      alert('Failed to finish exercise')
    } finally {
      setFinishingExercise(false)
    }
  }

  return (
    <div className="p-4 pb-40">
      <div className="mx-auto max-w-lg">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold text-gray-900">{selectedClient.name}</h1>
            <div className="flex items-center gap-3">
              <button
                onClick={handleSwitchClient}
                className="text-sm text-indigo-600 hover:text-indigo-500 font-medium"
              >
                Switch Client
              </button>
              <button
                onClick={() => setShowExerciseSelector(true)}
                className="text-sm text-gray-600 hover:text-gray-500 font-medium"
              >
                Exercises →
              </button>
            </div>
          </div>
          <div className="mt-2 h-2 bg-gray-200 rounded-full">
            <div
              className="h-2 bg-indigo-600 rounded-full transition-all"
              style={{
                width: `${(loggedSets.length / (selectedRoutine.exercises.reduce((acc, e) => acc + e.sets.length, 0))) * 100}%`
              }}
            />
          </div>
          <div className="text-xs text-gray-500 mt-1 text-right">
            {loggedSets.length} / {selectedRoutine.exercises.reduce((acc, e) => acc + e.sets.length, 0)} sets
          </div>
        </div>

        {/* Current Exercise */}
        <div className="bg-white rounded-lg shadow p-6 mb-4">
          <h2 className="text-2xl font-bold text-gray-900 mb-1">{currentExercise.name}</h2>
          <p className="text-gray-500 mb-6">
            Set {currentSetIndex + 1} of {totalSetsForExercise}
            {setsLoggedForCurrentExercise > 0 && (
              <span className="ml-2 text-green-600">
                ({setsLoggedForCurrentExercise} logged)
              </span>
            )}
          </p>

          {/* Weight Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Weight (lbs)</label>
            <input
              type="number"
              value={activeSet.weight}
              onChange={(e) => setActiveSet(prev => ({ ...prev, weight: e.target.value }))}
              className="block w-full text-center text-3xl font-bold rounded-lg border-gray-300 py-4 text-gray-900 focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="0"
            />
            {/* Weight Adjustment Buttons */}
            <div className="flex justify-center gap-2 mt-3">
              {[-20, -10, -5].map(amt => (
                <button
                  key={amt}
                  onClick={() => adjustWeight(amt)}
                  className="px-4 py-2 rounded-lg bg-red-100 text-red-700 font-semibold hover:bg-red-200 transition-colors"
                >
                  {amt}
                </button>
              ))}
              {[5, 10, 20].map(amt => (
                <button
                  key={amt}
                  onClick={() => adjustWeight(amt)}
                  className="px-4 py-2 rounded-lg bg-green-100 text-green-700 font-semibold hover:bg-green-200 transition-colors"
                >
                  +{amt}
                </button>
              ))}
            </div>
          </div>

          {/* Reps Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">Reps</label>
            <input
              type="number"
              value={activeSet.reps}
              onChange={(e) => setActiveSet(prev => ({ ...prev, reps: e.target.value }))}
              className="block w-full text-center text-3xl font-bold rounded-lg border-gray-300 py-4 text-gray-900 focus:border-indigo-500 focus:ring-indigo-500"
              placeholder="0"
            />
          </div>
        </div>

        {/* Logged Sets Summary */}
        {setsLoggedForCurrentExercise > 0 && (
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Logged Sets (click to edit)</h3>
            <div className="flex flex-wrap gap-2">
              {loggedSets
                .filter(s => s.exerciseIndex === currentExerciseIndex)
                .map((s, i) => {
                  const isCurrentSet = s.setIndex === currentSetIndex
                  return (
                    <button
                      key={i}
                      onClick={() => {
                        // Get original reps from the routine for this set
                        const originalSet = selectedRoutine.exercises[currentExerciseIndex].sets[s.setIndex]
                        setCurrentSetIndex(s.setIndex)
                        setActiveSet({
                          weight: s.weight,
                          reps: originalSet?.reps || s.reps,
                        })
                      }}
                      className={`inline-flex items-center px-3 py-1 rounded-full text-sm transition-colors ${
                        isCurrentSet
                          ? 'bg-indigo-600 text-white ring-2 ring-indigo-600 ring-offset-2'
                          : 'bg-green-100 text-green-800 hover:bg-green-200'
                      }`}
                    >
                      {s.weight} × {s.reps}
                    </button>
                  )
                })}
            </div>
          </div>
        )}
      </div>

      {/* Fixed Bottom Buttons */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 shadow-lg">
        <div className="mx-auto max-w-lg space-y-3">
          {/* Main action row */}
          <button
            onClick={handleLogSet}
            disabled={logging || !activeSet.weight || !activeSet.reps}
            className="w-full rounded-lg bg-indigo-600 py-4 text-lg font-bold text-white shadow-sm hover:bg-indigo-500 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {logging ? 'Logging...' : 'Log Set'}
          </button>

          {/* Finish Exercise button - only show if there are remaining sets */}
          {remainingSetsCount > 0 && (
            <button
              onClick={handleFinishExercise}
              disabled={finishingExercise || (!activeSet.weight && setsLoggedForCurrentExercise === 0)}
              className="w-full rounded-lg bg-yellow-500 py-3 text-sm font-bold text-white shadow-sm hover:bg-yellow-400 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              {finishingExercise
                ? 'Finishing...'
                : `Finish Exercise (${remainingSetsCount} sets @ ${activeSet.weight || '?'} × ${activeSet.reps || '?'})`
              }
            </button>
          )}
        </div>
      </div>

      {/* Client Picker Overlay */}
      {showClientPicker && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[80vh] overflow-hidden">
            <div className="p-4 border-b flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Switch Client</h2>
              <button
                onClick={() => setShowClientPicker(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              <div className="space-y-2">
                {clients.map((client) => {
                  const draft = clientDrafts.get(client.id)
                  const hasActiveDraft = draft && (draft.loggedSets?.length > 0 || draft.sessionId || draft.selectedRoutine)
                  const isCurrentClient = client.id === selectedClientId

                  return (
                    <button
                      key={client.id}
                      onClick={() => handleSelectClientFromPicker(client.id)}
                      disabled={isCurrentClient}
                      className={`w-full text-left p-4 rounded-lg border transition-colors ${
                        isCurrentClient
                          ? 'border-indigo-500 bg-indigo-50 cursor-default'
                          : hasActiveDraft
                            ? 'border-yellow-500 bg-yellow-50 hover:border-yellow-600'
                            : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="font-medium text-gray-900">{client.name}</div>
                        <div className="flex items-center gap-2">
                          {isCurrentClient && (
                            <span className="text-xs bg-indigo-200 text-indigo-800 px-2 py-1 rounded-full">
                              Current
                            </span>
                          )}
                          {hasActiveDraft && !isCurrentClient && (
                            <span className="text-xs bg-yellow-200 text-yellow-800 px-2 py-1 rounded-full">
                              In Progress
                            </span>
                          )}
                        </div>
                      </div>
                      {hasActiveDraft && draft && (
                        <div className="text-sm text-yellow-700 mt-1">
                          {draft.loggedSets.length} sets logged
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
