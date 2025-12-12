'use client'

import { useState, useMemo } from 'react'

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

interface Session {
  id: string
  date: string
  notes?: string
  exercises: Exercise[]
}

interface Client {
  id: string
  name: string
  sessions_remaining?: number | null
}

interface ClientProgressDashboardProps {
  client: Client
  sessions: Session[]
}

interface ExerciseStats {
  name: string
  totalSets: number
  totalReps: number
  totalVolume: number
  maxWeight: number
  avgWeight: number
  lastWeight: number
  lastReps: number
  lastDate: string
  progressData: { date: string; volume: number; cumulativeVolume: number; maxWeight: number }[]
}

// Parse weight string to number (e.g., "135 lbs" -> 135)
function parseWeight(weight: string | null): number {
  if (!weight) return 0
  const num = parseFloat(weight)
  return isNaN(num) ? 0 : num
}

// Safely parse date string to avoid timezone issues
function parseDate(dateStr: string): Date {
  // If already has time component, use as-is
  if (dateStr.includes('T')) {
    return new Date(dateStr)
  }
  // Add noon time to avoid timezone boundary issues
  return new Date(dateStr + 'T12:00:00')
}

// Parse reps string to number
function parseReps(reps: string | null): number {
  if (!reps) return 0
  const num = parseInt(reps, 10)
  return isNaN(num) ? 0 : num
}

export function ClientProgressDashboard({ client, sessions }: ClientProgressDashboardProps) {
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null)
  const [showAllRecords, setShowAllRecords] = useState(false)

  // Calculate overall stats
  const overallStats = useMemo(() => {
    const totalSessions = sessions.length
    const totalExercises = sessions.reduce((acc, s) => acc + s.exercises.length, 0)
    const totalSets = sessions.reduce((acc, s) =>
      acc + s.exercises.reduce((eAcc, e) => eAcc + e.sets.length, 0), 0
    )

    // Calculate session frequency (sessions per week over the period)
    let sessionsPerWeek = 0
    if (sessions.length >= 2) {
      const firstDate = new Date(sessions[0].date)
      const lastDate = new Date(sessions[sessions.length - 1].date)
      const weeks = Math.max(1, (lastDate.getTime() - firstDate.getTime()) / (7 * 24 * 60 * 60 * 1000))
      sessionsPerWeek = Math.round((totalSessions / weeks) * 10) / 10
    }

    // Get unique exercise names
    const exerciseNames = new Set<string>()
    sessions.forEach(s => s.exercises.forEach(e => exerciseNames.add(e.name)))

    return {
      totalSessions,
      totalExercises,
      totalSets,
      sessionsPerWeek,
      uniqueExercises: exerciseNames.size,
      firstSession: sessions[0]?.date,
      lastSession: sessions[sessions.length - 1]?.date,
    }
  }, [sessions])

  // Calculate per-exercise stats
  const exerciseStats = useMemo(() => {
    const stats: Record<string, ExerciseStats> = {}

    sessions.forEach(session => {
      session.exercises.forEach(exercise => {
        if (!stats[exercise.name]) {
          stats[exercise.name] = {
            name: exercise.name,
            totalSets: 0,
            totalReps: 0,
            totalVolume: 0,
            maxWeight: 0,
            avgWeight: 0,
            lastWeight: 0,
            lastReps: 0,
            lastDate: '',
            progressData: [],
          }
        }

        const stat = stats[exercise.name]
        let sessionMaxWeight = 0
        let sessionVolume = 0

        exercise.sets.forEach(set => {
          const weight = parseWeight(set.weight)
          const reps = parseReps(set.reps)

          stat.totalSets++
          stat.totalReps += reps
          stat.totalVolume += weight * reps
          sessionVolume += weight * reps

          if (weight > stat.maxWeight) {
            stat.maxWeight = weight
          }
          if (weight > sessionMaxWeight) {
            sessionMaxWeight = weight
          }

          stat.lastWeight = weight
          stat.lastReps = reps
          stat.lastDate = session.date
        })

        // Add to progress data (track volume per session)
        stat.progressData.push({
          date: session.date,
          volume: sessionVolume,
          cumulativeVolume: 0, // Will calculate after all sessions are processed
          maxWeight: sessionMaxWeight,
        })
      })
    })

    // Calculate averages and cumulative volumes
    Object.values(stats).forEach(stat => {
      if (stat.totalSets > 0) {
        stat.avgWeight = Math.round(stat.totalVolume / stat.totalReps)
      }

      // Calculate cumulative volume for progress data
      let cumulative = 0
      stat.progressData.forEach(dataPoint => {
        cumulative += dataPoint.volume
        dataPoint.cumulativeVolume = cumulative
      })
    })

    return Object.values(stats).sort((a, b) => b.totalSets - a.totalSets)
  }, [sessions])

  // Get personal records (max weight for each exercise)
  const personalRecords = useMemo(() => {
    return exerciseStats
      .filter(e => e.maxWeight > 0)
      .sort((a, b) => b.maxWeight - a.maxWeight)
      .slice(0, 10)
  }, [exerciseStats])

  // Recent sessions (last 5)
  const recentSessions = useMemo(() => {
    return [...sessions].reverse().slice(0, 5)
  }, [sessions])

  // Selected exercise details
  const selectedExerciseStats = selectedExercise
    ? exerciseStats.find(e => e.name === selectedExercise)
    : null

  if (sessions.length === 0) {
    return (
      <div className="rounded-lg bg-white p-12 text-center shadow">
        <div className="text-6xl mb-4">📊</div>
        <h2 className="text-xl font-semibold text-gray-900">No Session Data Yet</h2>
        <p className="mt-2 text-gray-500">
          Start logging workouts to see progress stats and trends.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg bg-white p-4 shadow">
          <p className="text-sm text-gray-500">Total Sessions</p>
          <p className="text-3xl font-bold text-gray-900">{overallStats.totalSessions}</p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow">
          <p className="text-sm text-gray-500">Sessions/Week</p>
          <p className="text-3xl font-bold text-gray-900">{overallStats.sessionsPerWeek || '-'}</p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow">
          <p className="text-sm text-gray-500">Exercises Tracked</p>
          <p className="text-3xl font-bold text-gray-900">{overallStats.uniqueExercises}</p>
        </div>
        <div className="rounded-lg bg-white p-4 shadow">
          <p className="text-sm text-gray-500">Total Sets</p>
          <p className="text-3xl font-bold text-gray-900">{overallStats.totalSets}</p>
        </div>
      </div>

      {/* Personal Records */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Personal Records</h2>
        {personalRecords.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(showAllRecords ? personalRecords : personalRecords.slice(0, 3)).map((pr, index) => (
                <div
                  key={pr.name}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-3 hover:bg-gray-50 cursor-pointer"
                  onClick={() => setSelectedExercise(pr.name)}
                >
                  <div className="flex items-center gap-3">
                    {index < 3 && (
                      <span className="text-xl">
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉'}
                      </span>
                    )}
                    <div>
                      <p className="font-medium text-gray-900">{pr.name}</p>
                      <p className="text-xs text-gray-500">{pr.totalSets} sets total</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-indigo-600">{pr.maxWeight} lbs</p>
                  </div>
                </div>
              ))}
            </div>
            {personalRecords.length > 3 && (
              <button
                onClick={() => setShowAllRecords(!showAllRecords)}
                className="mt-3 text-sm text-indigo-600 hover:text-indigo-500 font-medium"
              >
                {showAllRecords ? 'Show less' : 'More...'}
              </button>
            )}
          </>
        ) : (
          <p className="text-gray-500">No weight data recorded yet.</p>
        )}
      </div>

      {/* Exercise Progress */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          {selectedExercise ? `${selectedExercise} - Progress` : 'Exercise Progress'}
        </h2>

        {selectedExerciseStats ? (
          <div className="space-y-4">
            {/* Exercise stats */}
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div className="rounded-lg bg-indigo-50 p-3">
                <p className="text-xs text-indigo-600">Max Weight</p>
                <p className="text-xl font-bold text-indigo-900">{selectedExerciseStats.maxWeight} lbs</p>
              </div>
              <div className="rounded-lg bg-green-50 p-3">
                <p className="text-xs text-green-600">Total Volume</p>
                <p className="text-xl font-bold text-green-900">{selectedExerciseStats.totalVolume.toLocaleString()} lbs</p>
              </div>
              <div className="rounded-lg bg-yellow-50 p-3">
                <p className="text-xs text-yellow-600">Total Sets</p>
                <p className="text-xl font-bold text-yellow-900">{selectedExerciseStats.totalSets}</p>
              </div>
              <div className="rounded-lg bg-purple-50 p-3">
                <p className="text-xs text-purple-600">Total Reps</p>
                <p className="text-xl font-bold text-purple-900">{selectedExerciseStats.totalReps}</p>
              </div>
            </div>

            {/* Progress chart (simple bar chart) */}
            {selectedExerciseStats.progressData.length >= 1 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Cumulative Volume Progress</h3>
                <p className="text-xs text-gray-500 mb-2">Total weight moved across all sessions</p>
                <div className="flex items-end gap-2 h-40 overflow-x-auto pb-2 border-b border-l border-gray-300 pl-1">
                  {selectedExerciseStats.progressData.map((data, index) => {
                    const maxCumulativeVolume = Math.max(...selectedExerciseStats.progressData.map(d => d.cumulativeVolume))
                    const heightPercent = maxCumulativeVolume > 0 ? (data.cumulativeVolume / maxCumulativeVolume) * 100 : 10
                    const isLatest = index === selectedExerciseStats.progressData.length - 1

                    return (
                      <div key={index} className="flex flex-col items-center min-w-[50px]">
                        <div className="relative w-10" style={{ height: '152px' }}>
                          <div
                            className={`absolute bottom-0 w-full rounded-t transition-all border border-gray-400 ${
                              isLatest ? 'bg-indigo-600' : 'bg-indigo-400'
                            }`}
                            style={{
                              height: `${Math.max(heightPercent, 10)}%`,
                              minHeight: '20px'
                            }}
                            title={`${data.cumulativeVolume.toLocaleString()} lbs total (${data.volume.toLocaleString()} lbs this session) on ${parseDate(data.date).toLocaleDateString()}`}
                          >
                            {data.cumulativeVolume > 0 && (
                              <div className="text-[8px] text-white text-center pt-0.5 font-semibold">
                                {data.cumulativeVolume.toLocaleString()}
                              </div>
                            )}
                          </div>
                        </div>
                        <span className="text-[10px] text-gray-500 mt-1 font-medium">
                          {parseDate(data.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {selectedExerciseStats.progressData.length > 0 && selectedExerciseStats.progressData.every(d => d.cumulativeVolume === 0) && (
                  <p className="text-xs text-red-500 mt-2">No volume data recorded - sets may be missing weight/reps</p>
                )}
              </div>
            )}

            {/* Last workout */}
            <div className="mt-4 rounded-lg bg-gray-50 p-3">
              <p className="text-sm text-gray-600">
                Last performed on{' '}
                <span className="font-medium">
                  {parseDate(selectedExerciseStats.lastDate).toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </span>
                {' '}at {selectedExerciseStats.lastWeight} lbs x {selectedExerciseStats.lastReps} reps
              </p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Click a Personal Record for detailed progress</p>
        )}
      </div>

      {/* Recent Sessions */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Sessions</h2>
        <div className="space-y-4">
          {recentSessions.map(session => (
            <div key={session.id} className="rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-gray-900">
                  {parseDate(session.date).toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </h3>
                <span className="text-sm text-gray-500">
                  {session.exercises.length} exercises
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {session.exercises.map(exercise => {
                  const totalSets = exercise.sets.length
                  const maxWeight = Math.max(...exercise.sets.map(s => parseWeight(s.weight)))

                  return (
                    <span
                      key={exercise.id}
                      className="inline-flex items-center rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-700"
                    >
                      {exercise.name}
                      {maxWeight > 0 && (
                        <span className="ml-1 text-gray-500">({maxWeight} lbs)</span>
                      )}
                    </span>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* All Exercises Summary */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">All Exercises</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                  Exercise
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Max Weight
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Total Sets
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Total Volume
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
                  Last Performed
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 bg-white">
              {exerciseStats.map(exercise => (
                <tr
                  key={exercise.name}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => setSelectedExercise(exercise.name)}
                >
                  <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">
                    {exercise.name}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-900">
                    {exercise.maxWeight > 0 ? `${exercise.maxWeight} lbs` : '-'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-500">
                    {exercise.totalSets}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-500">
                    {exercise.totalVolume > 0 ? `${exercise.totalVolume.toLocaleString()} lbs` : '-'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right text-sm text-gray-500">
                    {parseDate(exercise.lastDate).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
