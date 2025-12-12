'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { saveReviewedData, deleteImportAndRescan } from './actions'

interface SetData {
  set_number: number
  weight: string | null
  reps: string | null
  notes: string | null
}

interface ExerciseData {
  name: string
  sets: SetData[]
}

interface SessionData {
  client_name: string | null
  date: string | null
  notes: string | null
  exercises: ExerciseData[]
}

interface ReviewFormProps {
  importId: string
  trainerId: string
  gymId: string
  sessions: SessionData[]
  photoUrl: string
}

export function ReviewForm({ importId, trainerId, gymId, sessions: initialSessions, photoUrl }: ReviewFormProps) {
  const [sessions, setSessions] = useState<SessionData[]>(initialSessions)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [expandedExercises, setExpandedExercises] = useState<Set<string>>(new Set())
  const [showIncompleteWarning, setShowIncompleteWarning] = useState(false)
  const router = useRouter()

  const hasIncompleteSets = () => {
    for (const session of sessions) {
      for (const exercise of session.exercises) {
        for (const set of exercise.sets) {
          if (!set.weight || !set.reps) {
            return true
          }
        }
      }
    }
    return false
  }

  const isSetIncomplete = (set: SetData) => !set.weight || !set.reps

  const updateSession = (sessionIndex: number, field: keyof SessionData, value: string) => {
    setSessions(prev => {
      const updated = [...prev]
      updated[sessionIndex] = { ...updated[sessionIndex], [field]: value }
      return updated
    })
  }

  const updateExercise = (sessionIndex: number, exerciseIndex: number, name: string) => {
    setSessions(prev => {
      const updated = [...prev]
      updated[sessionIndex] = {
        ...updated[sessionIndex],
        exercises: updated[sessionIndex].exercises.map((ex, i) =>
          i === exerciseIndex ? { ...ex, name } : ex
        )
      }
      return updated
    })
  }

  const updateSet = (
    sessionIndex: number,
    exerciseIndex: number,
    setIndex: number,
    field: keyof SetData,
    value: string
  ) => {
    setSessions(prev => {
      const updated = [...prev]
      updated[sessionIndex] = {
        ...updated[sessionIndex],
        exercises: updated[sessionIndex].exercises.map((ex, eIdx) =>
          eIdx === exerciseIndex
            ? {
                ...ex,
                sets: ex.sets.map((s, sIdx) =>
                  sIdx === setIndex ? { ...s, [field]: value } : s
                )
              }
            : ex
        )
      }
      return updated
    })
  }

  const applySetMultiplier = (targetSetCount: number) => {
    setSessions(prev => {
      return prev.map(session => ({
        ...session,
        exercises: session.exercises.map(exercise => {
          const currentSets = exercise.sets

          // If we need more sets, add them
          if (currentSets.length < targetSetCount) {
            const newSets = [...currentSets]
            while (newSets.length < targetSetCount) {
              const lastSet = newSets[newSets.length - 1]
              const newSetNumber = newSets.length > 0
                ? Math.max(...newSets.map(s => s.set_number)) + 1
                : 1
              newSets.push({
                set_number: newSetNumber,
                weight: lastSet?.weight || null,
                reps: lastSet?.reps || null,
                notes: null
              })
            }
            return { ...exercise, sets: newSets }
          }

          // If we need fewer sets, remove them
          if (currentSets.length > targetSetCount) {
            return { ...exercise, sets: currentSets.slice(0, targetSetCount) }
          }

          // Already at target count
          return exercise
        })
      }))
    })
  }

  const addSet = (sessionIndex: number, exerciseIndex: number) => {
    setSessions(prev => {
      const updated = [...prev]
      const exercise = updated[sessionIndex].exercises[exerciseIndex]
      const lastSet = exercise.sets[exercise.sets.length - 1]
      const newSetNumber = exercise.sets.length > 0
        ? Math.max(...exercise.sets.map(s => s.set_number)) + 1
        : 1
      updated[sessionIndex] = {
        ...updated[sessionIndex],
        exercises: updated[sessionIndex].exercises.map((ex, eIdx) =>
          eIdx === exerciseIndex
            ? {
                ...ex,
                sets: [...ex.sets, {
                  set_number: newSetNumber,
                  weight: lastSet?.weight || null,
                  reps: lastSet?.reps || null,
                  notes: null
                }]
              }
            : ex
        )
      }
      return updated
    })
  }

  const removeSet = (sessionIndex: number, exerciseIndex: number, setIndex: number) => {
    setSessions(prev => {
      const updated = [...prev]
      updated[sessionIndex] = {
        ...updated[sessionIndex],
        exercises: updated[sessionIndex].exercises.map((ex, eIdx) =>
          eIdx === exerciseIndex
            ? {
                ...ex,
                sets: ex.sets.filter((_, sIdx) => sIdx !== setIndex)
              }
            : ex
        )
      }
      return updated
    })
  }

  const toggleExercise = (key: string) => {
    setExpandedExercises(prev => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  const handleSave = async () => {
    // Check for incomplete sets first
    if (hasIncompleteSets()) {
      setShowIncompleteWarning(true)
      return
    }
    await performSave()
  }

  const performSave = async () => {
    console.log('performSave called')
    console.log('Sessions to save:', JSON.stringify(sessions, null, 2))
    console.log('importId:', importId, 'trainerId:', trainerId, 'gymId:', gymId)

    setShowIncompleteWarning(false)
    setSaving(true)
    try {
      console.log('Calling saveReviewedData...')
      const result = await saveReviewedData({
        importId,
        trainerId,
        gymId,
        sessions,
      })
      console.log('saveReviewedData result:', result)

      if (result.error) {
        console.error('Save error:', result.error)
        alert(result.error)
        setSaving(false)
        return
      }

      console.log('Save successful, redirecting...')
      // Redirect to client dashboard if clientId exists, otherwise trainer dashboard
      if (result.clientId) {
        router.push(`/dashboard/client/${result.clientId}`)
      } else {
        router.push('/dashboard')
      }
      router.refresh()
    } catch (error) {
      console.error('Save exception:', error)
      alert(error instanceof Error ? error.message : 'Failed to save')
      setSaving(false)
    }
  }

  const handleRescan = async () => {
    if (!confirm('Delete this extraction and upload a new photo?')) return

    setDeleting(true)
    try {
      const result = await deleteImportAndRescan(importId)

      if (result.error) {
        alert(result.error)
        return
      }

      router.push('/dashboard')
      router.refresh()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to delete')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Photo reference and Quick add sets - side by side */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Photo reference */}
        <div className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-medium text-gray-700 mb-2">Original Photo</h3>
          <img
            src={photoUrl}
            alt="Original workout sheet"
            className="w-full max-h-48 rounded border object-contain"
          />
        </div>

        {/* Global set multiplier */}
        <div className="rounded-lg bg-white p-4 shadow">
          <h3 className="text-sm font-medium text-gray-900 mb-2">Quick Sets</h3>
          <p className="text-sm text-gray-600 mb-4">
            Apply to all exercises at once
          </p>
          <div className="grid grid-cols-4 gap-2">
            {[2, 3, 4, 5].map(count => (
              <button
                key={count}
                type="button"
                onClick={() => applySetMultiplier(count)}
                className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                {count} sets
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500">
            Copies weight/reps from last set
          </p>
        </div>
      </div>

      {/* Sessions */}
      {sessions.map((session, sessionIndex) => (
        <div key={sessionIndex} className="rounded-lg bg-white p-6 shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Session {sessionIndex + 1}
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-6">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Client Name
              </label>
              <input
                type="text"
                value={session.client_name || ''}
                onChange={(e) => updateSession(sessionIndex, 'client_name', e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm text-gray-900"
                placeholder="Client name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Date
              </label>
              <input
                type="date"
                value={session.date || ''}
                onChange={(e) => updateSession(sessionIndex, 'date', e.target.value)}
                className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm text-gray-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Session Notes
            </label>
            <input
              type="text"
              value={session.notes || ''}
              onChange={(e) => updateSession(sessionIndex, 'notes', e.target.value)}
              className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm text-gray-900"
              placeholder="Optional notes"
            />
          </div>

          {/* Exercises */}
          <div className="mt-6">
            <h4 className="text-sm font-medium text-gray-700 mb-3">Exercises</h4>
            <div className="space-y-3">
              {session.exercises.map((exercise, exerciseIndex) => {
                const exerciseKey = `${sessionIndex}-${exerciseIndex}`
                const isExpanded = expandedExercises.has(exerciseKey)

                return (
                  <div key={exerciseIndex} className="border rounded-md">
                    <div
                      className="flex items-center justify-between p-3 cursor-pointer hover:bg-gray-50"
                      onClick={() => toggleExercise(exerciseKey)}
                    >
                      <div className="flex-1 mr-3">
                        <input
                          type="text"
                          value={exercise.name}
                          onChange={(e) => {
                            e.stopPropagation()
                            updateExercise(sessionIndex, exerciseIndex, e.target.value)
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm text-gray-900 font-medium"
                          placeholder="Exercise name"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">
                          {exercise.sets.length} set{exercise.sets.length !== 1 ? 's' : ''}
                        </span>
                        <svg
                          className={`h-5 w-5 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t bg-gray-50 p-3">
                        <table className="min-w-full text-sm">
                          <thead>
                            <tr className="text-left text-gray-500">
                              <th className="pb-2 pr-2 w-12">Set</th>
                              <th className="pb-2 pr-2">Weight</th>
                              <th className="pb-2 pr-2">Reps</th>
                              <th className="pb-2 pr-2">Notes</th>
                              <th className="pb-2 w-8"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {exercise.sets.map((set, setIndex) => (
                              <tr key={setIndex} className={isSetIncomplete(set) ? 'bg-yellow-50' : ''}>
                                <td className="py-1 pr-2 text-gray-600 flex items-center gap-1">
                                  {isSetIncomplete(set) && (
                                    <svg className="h-4 w-4 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                  )}
                                  {set.set_number}
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={set.weight || ''}
                                    onChange={(e) => updateSet(sessionIndex, exerciseIndex, setIndex, 'weight', e.target.value)}
                                    className="block w-full rounded border-gray-300 px-2 py-1 text-sm text-gray-900 focus:border-indigo-500 focus:ring-indigo-500"
                                    placeholder="Weight"
                                  />
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={set.reps || ''}
                                    onChange={(e) => updateSet(sessionIndex, exerciseIndex, setIndex, 'reps', e.target.value)}
                                    className="block w-full rounded border-gray-300 px-2 py-1 text-sm text-gray-900 focus:border-indigo-500 focus:ring-indigo-500"
                                    placeholder="Reps"
                                  />
                                </td>
                                <td className="py-1 pr-2">
                                  <input
                                    type="text"
                                    value={set.notes || ''}
                                    onChange={(e) => updateSet(sessionIndex, exerciseIndex, setIndex, 'notes', e.target.value)}
                                    className="block w-full rounded border-gray-300 px-2 py-1 text-sm text-gray-900 focus:border-indigo-500 focus:ring-indigo-500"
                                    placeholder="Notes"
                                  />
                                </td>
                                <td className="py-1">
                                  {setIndex > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => removeSet(sessionIndex, exerciseIndex, setIndex)}
                                      className="text-red-500 hover:text-red-700 p-1"
                                      title="Remove set"
                                    >
                                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                      </svg>
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <button
                          type="button"
                          onClick={() => addSet(sessionIndex, exerciseIndex)}
                          className="mt-2 text-sm text-indigo-600 hover:text-indigo-500 font-medium"
                        >
                          + Add Set
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ))}

      {/* Action buttons */}
      <div className="flex gap-4">
        <button
          onClick={handleSave}
          disabled={saving || deleting}
          className="flex-1 rounded-md bg-green-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-green-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:bg-gray-400"
        >
          {saving ? 'Saving...' : 'Looks Good - Save'}
        </button>
        <button
          onClick={handleRescan}
          disabled={saving || deleting}
          className="rounded-md bg-gray-100 px-4 py-3 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-200 disabled:bg-gray-100 disabled:text-gray-400"
        >
          {deleting ? 'Deleting...' : 'Re-scan'}
        </button>
      </div>

      {/* Incomplete data warning modal */}
      {showIncompleteWarning && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowIncompleteWarning(false)} />
            <div className="relative bg-white rounded-lg p-6 shadow-xl max-w-md w-full">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex-shrink-0">
                  <svg className="h-10 w-10 text-yellow-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Incomplete Data</h3>
                  <p className="text-sm text-gray-600">
                    Some sets are missing weight or reps data. Save anyway?
                  </p>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowIncompleteWarning(false)}
                  className="flex-1 rounded-md bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200"
                >
                  Go Back and Fix
                </button>
                <button
                  onClick={performSave}
                  disabled={saving}
                  className="flex-1 rounded-md bg-yellow-500 px-4 py-2 text-sm font-semibold text-white hover:bg-yellow-400 disabled:bg-gray-400"
                >
                  {saving ? 'Saving...' : 'Save Incomplete Data'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
