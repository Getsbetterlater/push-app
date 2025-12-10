'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

export async function logSet({
  trainerId,
  clientId,
  sessionId,
  exerciseName,
  exerciseOrder,
  setNumber,
  weight,
  reps,
  sessionDate,
}: {
  trainerId: string
  clientId: string
  sessionId: string | null
  exerciseName: string
  exerciseOrder: number
  setNumber: number
  weight: string
  reps: string
  sessionDate?: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  try {
    let currentSessionId = sessionId

    // Create session if doesn't exist
    if (!currentSessionId) {
      // Store with noon time to avoid timezone boundary issues
      const dateToStore = sessionDate
        ? `${sessionDate}T12:00:00`
        : new Date().toISOString()

      const { data: newSession, error: sessionError } = await serviceRole
        .from('sessions')
        .insert({
          client_id: clientId,
          trainer_id: trainerId,
          date: dateToStore,
        })
        .select('id')
        .single()

      if (sessionError || !newSession) {
        console.error('Failed to create session:', sessionError)
        return { error: 'Failed to create session' }
      }

      currentSessionId = newSession.id
    }

    // Find or create exercise
    let exerciseId: string

    const { data: existingExercise } = await serviceRole
      .from('exercises')
      .select('id')
      .eq('session_id', currentSessionId)
      .eq('name', exerciseName)
      .single()

    if (existingExercise) {
      exerciseId = existingExercise.id
    } else {
      const { data: newExercise, error: exerciseError } = await serviceRole
        .from('exercises')
        .insert({
          session_id: currentSessionId,
          name: exerciseName,
          order_index: exerciseOrder,
        })
        .select('id')
        .single()

      if (exerciseError || !newExercise) {
        console.error('Failed to create exercise:', exerciseError)
        return { error: 'Failed to create exercise' }
      }

      exerciseId = newExercise.id
    }

    // Log the set
    const { error: setError } = await serviceRole
      .from('sets')
      .insert({
        exercise_id: exerciseId,
        set_number: setNumber,
        weight,
        reps,
      })

    if (setError) {
      console.error('Failed to log set:', setError)
      return { error: 'Failed to log set' }
    }

    return { success: true, sessionId: currentSessionId }
  } catch (error) {
    console.error('Log set error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to log set' }
  }
}

export async function finishSession({
  sessionId,
  clientId,
}: {
  sessionId: string
  clientId: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  try {
    // Get current sessions remaining
    const { data: client } = await serviceRole
      .from('clients')
      .select('sessions_remaining')
      .eq('id', clientId)
      .single()

    let sessionsRemaining: number | null = null

    if (client?.sessions_remaining !== null && client?.sessions_remaining !== undefined) {
      sessionsRemaining = Math.max(0, client.sessions_remaining - 1)

      // Update sessions remaining
      await serviceRole
        .from('clients')
        .update({ sessions_remaining: sessionsRemaining })
        .eq('id', clientId)
    }

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/session')

    return { success: true, sessionsRemaining }
  } catch (error) {
    console.error('Finish session error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to finish session' }
  }
}

export async function logSetsBatch({
  trainerId,
  clientId,
  sessionId,
  sessionDate,
  sets,
}: {
  trainerId: string
  clientId: string
  sessionId: string | null
  sessionDate?: string
  sets: {
    exerciseName: string
    exerciseOrder: number
    setNumber: number
    weight: string
    reps: string
  }[]
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  if (sets.length === 0) {
    return { success: true, sessionId }
  }

  try {
    let currentSessionId = sessionId

    // Create session if doesn't exist
    if (!currentSessionId) {
      // Store with noon time to avoid timezone boundary issues
      const dateToStore = sessionDate
        ? `${sessionDate}T12:00:00`
        : new Date().toISOString()

      const { data: newSession, error: sessionError } = await serviceRole
        .from('sessions')
        .insert({
          client_id: clientId,
          trainer_id: trainerId,
          date: dateToStore,
        })
        .select('id')
        .single()

      if (sessionError || !newSession) {
        console.error('Failed to create session:', sessionError)
        return { error: 'Failed to create session' }
      }

      currentSessionId = newSession.id
    }

    // Group sets by exercise
    const exerciseGroups = new Map<string, typeof sets>()
    for (const set of sets) {
      const key = set.exerciseName
      if (!exerciseGroups.has(key)) {
        exerciseGroups.set(key, [])
      }
      exerciseGroups.get(key)!.push(set)
    }

    // Process each exercise group
    for (const [exerciseName, exerciseSets] of exerciseGroups) {
      // Find or create exercise
      let exerciseId: string
      const exerciseOrder = exerciseSets[0].exerciseOrder

      const { data: existingExercise } = await serviceRole
        .from('exercises')
        .select('id')
        .eq('session_id', currentSessionId)
        .eq('name', exerciseName)
        .single()

      if (existingExercise) {
        exerciseId = existingExercise.id
      } else {
        const { data: newExercise, error: exerciseError } = await serviceRole
          .from('exercises')
          .insert({
            session_id: currentSessionId,
            name: exerciseName,
            order_index: exerciseOrder,
          })
          .select('id')
          .single()

        if (exerciseError || !newExercise) {
          console.error('Failed to create exercise:', exerciseError)
          return { error: 'Failed to create exercise' }
        }

        exerciseId = newExercise.id
      }

      // Batch insert all sets for this exercise
      const setsToInsert = exerciseSets.map(s => ({
        exercise_id: exerciseId,
        set_number: s.setNumber,
        weight: s.weight,
        reps: s.reps,
      }))

      const { error: setsError } = await serviceRole
        .from('sets')
        .insert(setsToInsert)

      if (setsError) {
        console.error('Failed to insert sets:', setsError)
        return { error: 'Failed to log sets' }
      }
    }

    return { success: true, sessionId: currentSessionId }
  } catch (error) {
    console.error('Batch log sets error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to log sets' }
  }
}

export async function deleteSession({
  sessionId,
}: {
  sessionId: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  try {
    // Delete the session (cascade will delete exercises and sets)
    const { error } = await serviceRole
      .from('sessions')
      .delete()
      .eq('id', sessionId)

    if (error) {
      console.error('Failed to delete session:', error)
      return { error: 'Failed to delete session' }
    }

    revalidatePath('/dashboard/session')

    return { success: true }
  } catch (error) {
    console.error('Delete session error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to delete session' }
  }
}
