'use server'

import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { revalidatePath } from 'next/cache'

interface ExtractedExercise {
  name: string
  sets: { weight: string; reps: string }[]
}

interface ExtractedWorkout {
  date: string
  exercises: ExtractedExercise[]
}

export async function addClient({
  name,
  email,
  phone,
  sessionsRemaining,
  trainerId,
  gymId,
}: {
  name: string
  email?: string
  phone?: string
  sessionsRemaining?: number | null
  trainerId: string
  gymId: string
}) {
  const serviceRole = createServiceRoleClient()

  const { data, error } = await serviceRole
    .from('clients')
    .insert({
      name,
      email: email || null,
      phone: phone || null,
      sessions_remaining: sessionsRemaining ?? null,
      trainer_id: trainerId,
      gym_id: gymId,
    })
    .select()
    .single()

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/dashboard')
  return { success: true, client: data }
}

export async function addClientWithWorkout({
  name,
  email,
  phone,
  sessionsRemaining,
  trainerId,
  gymId,
  workoutData,
}: {
  name: string
  email?: string
  phone?: string
  sessionsRemaining: number | null
  trainerId: string
  gymId: string
  workoutData: ExtractedWorkout | null
}) {
  const serviceRole = createServiceRoleClient()

  // First, create the client
  const { data: client, error: clientError } = await serviceRole
    .from('clients')
    .insert({
      name,
      email: email || null,
      phone: phone || null,
      sessions_remaining: sessionsRemaining,
      trainer_id: trainerId,
      gym_id: gymId,
    })
    .select()
    .single()

  if (clientError) {
    return { error: clientError.message }
  }

  // If workout data exists, create historical session
  if (workoutData && workoutData.exercises.length > 0) {
    try {
      // Create session with date (add noon time to avoid timezone issues)
      const dateToStore = workoutData.date.includes('T')
        ? workoutData.date
        : `${workoutData.date}T12:00:00`

      const { data: session, error: sessionError } = await serviceRole
        .from('sessions')
        .insert({
          client_id: client.id,
          trainer_id: trainerId,
          date: dateToStore,
          notes: 'Imported from paper',
        })
        .select()
        .single()

      if (sessionError) {
        console.error('Failed to create session:', sessionError)
        // Don't fail the whole operation, just log the error
        revalidatePath('/dashboard')
        return { success: true, client, warning: 'Client created but workout import failed' }
      }

      // Create exercises and sets
      for (let exerciseIndex = 0; exerciseIndex < workoutData.exercises.length; exerciseIndex++) {
        const exercise = workoutData.exercises[exerciseIndex]

        const { data: exerciseData, error: exerciseError } = await serviceRole
          .from('exercises')
          .insert({
            session_id: session.id,
            name: exercise.name,
            order_index: exerciseIndex,
          })
          .select()
          .single()

        if (exerciseError) {
          console.error('Failed to create exercise:', exerciseError)
          continue
        }

        // Create sets for this exercise
        const setsToInsert = exercise.sets.map((set, setIndex) => ({
          exercise_id: exerciseData.id,
          set_number: setIndex + 1,
          weight: set.weight || null,
          reps: set.reps || null,
        }))

        if (setsToInsert.length > 0) {
          const { error: setsError } = await serviceRole
            .from('sets')
            .insert(setsToInsert)

          if (setsError) {
            console.error('Failed to create sets:', setsError)
          }
        }
      }
    } catch (error) {
      console.error('Failed to import workout:', error)
      // Don't fail the whole operation
      revalidatePath('/dashboard')
      return { success: true, client, warning: 'Client created but workout import failed' }
    }
  }

  revalidatePath('/dashboard')
  return { success: true, client }
}
