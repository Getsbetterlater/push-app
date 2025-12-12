'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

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

export async function saveReviewedData({
  importId,
  trainerId,
  gymId,
  sessions,
}: {
  importId: string
  trainerId: string
  gymId: string
  sessions: SessionData[]
}) {
  console.log('=== saveReviewedData called ===')
  console.log('importId:', importId)
  console.log('trainerId:', trainerId)
  console.log('gymId:', gymId)
  console.log('sessions count:', sessions.length)
  console.log('sessions:', JSON.stringify(sessions, null, 2))

  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser()

  console.log('user:', user?.id)

  if (!user) {
    console.log('Not authenticated')
    return { error: 'Not authenticated' }
  }

  // Verify the import belongs to this user
  const { data: importRecord, error: importError } = await serviceRole
    .from('imports')
    .select('*, trainers!inner(user_id)')
    .eq('id', importId)
    .single()

  console.log('importRecord:', importRecord)
  console.log('importError:', importError)

  if (!importRecord || importRecord.trainers.user_id !== user.id) {
    console.log('Import not found or not owned by user')
    return { error: 'Import not found' }
  }

  try {
    let sessionsProcessed = 0

    // Process each session
    for (const session of sessions) {
      console.log('Processing session:', session.client_name, session.date)

      if (!session.date) {
        console.log('Skipping session - missing date')
        continue // Skip sessions without required fields
      }

      // Use the import's client_id if it exists, otherwise look up by name
      let clientId: string

      if (importRecord.client_id) {
        // Import is tied to a specific client - use that client_id
        clientId = importRecord.client_id
        console.log('Using client_id from import:', clientId)
      } else if (session.client_name) {
        // No client_id in import - look up by name (legacy flow)
        console.log('Looking for existing client:', session.client_name, 'in gym:', gymId)
        const { data: existingClient, error: clientLookupError } = await serviceRole
          .from('clients')
          .select('id')
          .eq('gym_id', gymId)
          .ilike('name', session.client_name)
          .single()

        console.log('existingClient:', existingClient, 'error:', clientLookupError)

        if (existingClient) {
          clientId = existingClient.id
          console.log('Using existing client:', clientId)
        } else {
          // Create new client
          console.log('Creating new client...')
          const { data: newClient, error: clientError } = await serviceRole
            .from('clients')
            .insert({
              gym_id: gymId,
              trainer_id: trainerId,
              name: session.client_name,
            })
            .select('id')
            .single()

          console.log('newClient:', newClient, 'clientError:', clientError)

          if (clientError || !newClient) {
            console.error('Failed to create client:', clientError)
            continue
          }

          clientId = newClient.id
          console.log('Created new client:', clientId)
        }
      } else {
        console.log('Skipping session - no client_id in import and no client_name in session')
        continue
      }

      // Create session record
      console.log('Creating session record...')
      const { data: newSession, error: sessionError } = await serviceRole
        .from('sessions')
        .insert({
          client_id: clientId,
          trainer_id: trainerId,
          import_id: importId,
          date: session.date,
          notes: session.notes,
        })
        .select('id')
        .single()

      console.log('newSession:', newSession, 'sessionError:', sessionError)

      if (sessionError || !newSession) {
        console.error('Failed to create session:', sessionError)
        return { error: `Failed to create session: ${sessionError?.message || 'Unknown error'}` }
      }

      // Create exercises and sets
      for (let i = 0; i < session.exercises.length; i++) {
        const exercise = session.exercises[i]
        console.log('Creating exercise:', exercise.name)

        const { data: newExercise, error: exerciseError } = await serviceRole
          .from('exercises')
          .insert({
            session_id: newSession.id,
            name: exercise.name,
            order_index: i,
          })
          .select('id')
          .single()

        console.log('newExercise:', newExercise, 'exerciseError:', exerciseError)

        if (exerciseError || !newExercise) {
          console.error('Failed to create exercise:', exerciseError)
          return { error: `Failed to create exercise: ${exerciseError?.message || 'Unknown error'}` }
        }

        // Create sets
        const setsToInsert = exercise.sets.map((set) => ({
          exercise_id: newExercise.id,
          set_number: set.set_number,
          weight: set.weight,
          reps: set.reps,
          notes: set.notes,
        }))

        console.log('Creating sets:', setsToInsert)
        const { error: setsError } = await serviceRole
          .from('sets')
          .insert(setsToInsert)

        if (setsError) {
          console.error('Failed to create sets:', setsError)
          return { error: `Failed to create sets: ${setsError.message}` }
        }
      }

      sessionsProcessed++
    }

    console.log('Sessions processed:', sessionsProcessed)

    if (sessionsProcessed === 0) {
      return { error: 'No sessions to save - please fill in client name and date' }
    }

    // Update import status to completed
    console.log('Updating import status to completed...')
    const { error: updateError } = await serviceRole
      .from('imports')
      .update({ status: 'completed' })
      .eq('id', importId)

    if (updateError) {
      console.error('Failed to update import status:', updateError)
    }

    revalidatePath('/dashboard')

    console.log('=== saveReviewedData completed successfully ===')
    return { success: true, clientId: importRecord.client_id }
  } catch (error) {
    console.error('Save error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to save data' }
  }
}

export async function deleteImportAndRescan(importId: string) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Verify user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Verify the import belongs to this user
  const { data: importRecord } = await serviceRole
    .from('imports')
    .select('*, trainers!inner(user_id)')
    .eq('id', importId)
    .single()

  if (!importRecord || importRecord.trainers.user_id !== user.id) {
    return { error: 'Import not found' }
  }

  try {
    // Delete the file from storage
    const urlParts = importRecord.photo_url.split('/storage/v1/object/public/workout-sheets/')
    if (urlParts.length === 2) {
      await serviceRole.storage.from('workout-sheets').remove([urlParts[1]])
    }

    // Delete the import record
    await serviceRole.from('imports').delete().eq('id', importId)

    revalidatePath('/dashboard')

    return { success: true }
  } catch (error) {
    console.error('Delete error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to delete' }
  }
}
