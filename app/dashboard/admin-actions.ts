'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

export async function removeTrainer({
  trainerId,
  gymId,
}: {
  trainerId: string
  gymId: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Verify user owns the gym
  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('id', gymId)
    .eq('owner_id', user.id)
    .single()

  if (!gym) {
    return { error: 'Unauthorized' }
  }

  try {
    // Delete the trainer (clients will have trainer_id set to NULL due to ON DELETE SET NULL)
    const { error } = await serviceRole
      .from('trainers')
      .delete()
      .eq('id', trainerId)
      .eq('gym_id', gymId)

    if (error) {
      console.error('Failed to remove trainer:', error)
      return { error: 'Failed to remove trainer' }
    }

    revalidatePath('/dashboard')

    return { success: true }
  } catch (error) {
    console.error('Remove trainer error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to remove trainer' }
  }
}

export async function reassignClient({
  clientId,
  newTrainerId,
  gymId,
}: {
  clientId: string
  newTrainerId: string | null
  gymId: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Verify user owns the gym
  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('id', gymId)
    .eq('owner_id', user.id)
    .single()

  if (!gym) {
    return { error: 'Unauthorized' }
  }

  try {
    // Update the client's trainer assignment
    const { error } = await serviceRole
      .from('clients')
      .update({ trainer_id: newTrainerId })
      .eq('id', clientId)
      .eq('gym_id', gymId)

    if (error) {
      console.error('Failed to reassign client:', error)
      return { error: 'Failed to reassign client' }
    }

    revalidatePath('/dashboard')

    return { success: true }
  } catch (error) {
    console.error('Reassign client error:', error)
    return { error: error instanceof Error ? error.message : 'Failed to reassign client' }
  }
}

export async function getGymClients({ gymId }: { gymId: string }) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated', clients: [] }
  }

  // Verify user owns the gym
  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('id', gymId)
    .eq('owner_id', user.id)
    .single()

  if (!gym) {
    return { error: 'Unauthorized', clients: [] }
  }

  const serviceRole = createServiceRoleClient()

  const { data: clients, error } = await serviceRole
    .from('clients')
    .select('*, trainers(id, name, first_name, last_name)')
    .eq('gym_id', gymId)
    .order('name')

  if (error) {
    console.error('Failed to get clients:', error)
    return { error: 'Failed to get clients', clients: [] }
  }

  return { clients: clients || [] }
}
