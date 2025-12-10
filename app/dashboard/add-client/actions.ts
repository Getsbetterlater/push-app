'use server'

import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { revalidatePath } from 'next/cache'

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
