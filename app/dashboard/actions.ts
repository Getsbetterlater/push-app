'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

export async function addTrainer(formData: FormData) {
  const supabase = await createClient()

  // Get current user and their gym
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Get the gym for this admin
  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (!gym) {
    return { error: 'No gym found for this admin' }
  }

  const firstName = formData.get('firstName') as string
  const lastName = formData.get('lastName') as string
  const email = formData.get('email') as string

  if (!firstName || !lastName || !email) {
    return { error: 'All fields are required' }
  }

  // Generate a temporary password
  const tempPassword = `Temp${Math.random().toString(36).slice(-8)}!`

  // Use service role to create the trainer user account
  const serviceRoleClient = createServiceRoleClient()

  // Create trainer auth account
  const { data: authData, error: authError } = await serviceRoleClient.auth.admin.createUser({
    email,
    password: tempPassword,
    email_confirm: true,
    user_metadata: {
      first_name: firstName,
      last_name: lastName,
      role: 'trainer',
    },
  })

  if (authError) {
    return { error: `Failed to create trainer account: ${authError.message}` }
  }

  if (!authData.user) {
    return { error: 'Failed to create trainer user' }
  }

  // Create trainer record in trainers table
  const { error: trainerError } = await serviceRoleClient.from('trainers').insert({
    gym_id: gym.id,
    user_id: authData.user.id,
    first_name: firstName,
    last_name: lastName,
    name: `${firstName} ${lastName}`,
    email,
  })

  if (trainerError) {
    // If trainer creation fails, we should delete the auth user
    await serviceRoleClient.auth.admin.deleteUser(authData.user.id)
    return { error: `Failed to create trainer record: ${trainerError.message}` }
  }

  // TODO: Send email to trainer with temporary password
  // For now, we'll just return success with the temp password
  // In production, you'd use a service like SendGrid, Resend, or Supabase's email

  revalidatePath('/dashboard')

  return {
    success: true,
    tempPassword,
    message: `Trainer created successfully. Temporary password: ${tempPassword}`,
  }
}

export async function deleteImport(importId: string) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Verify the import belongs to the current user's trainer record
  const { data: importRecord } = await serviceRole
    .from('imports')
    .select('*, trainers!inner(user_id)')
    .eq('id', importId)
    .single()

  if (!importRecord || importRecord.trainers.user_id !== user.id) {
    return { error: 'Import not found' }
  }

  // Delete the file from storage if it exists
  try {
    const urlParts = importRecord.photo_url.split('/storage/v1/object/public/workout-sheets/')
    if (urlParts.length === 2) {
      await serviceRole.storage.from('workout-sheets').remove([urlParts[1]])
    }
  } catch {
    // Ignore storage deletion errors
  }

  // Delete the import record
  const { error: deleteError } = await serviceRole
    .from('imports')
    .delete()
    .eq('id', importId)

  if (deleteError) {
    return { error: `Failed to delete import: ${deleteError.message}` }
  }

  revalidatePath('/dashboard')
  return { success: true }
}

export async function createImportRecord({
  trainerId,
  clientId,
  photoUrl,
}: {
  trainerId: string
  clientId?: string
  photoUrl: string
}) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Not authenticated' }
  }

  // Verify the trainer belongs to the current user (use service role to bypass RLS)
  const { data: trainer } = await serviceRole
    .from('trainers')
    .select('id')
    .eq('id', trainerId)
    .eq('user_id', user.id)
    .single()

  if (!trainer) {
    return { error: 'Not authorized' }
  }

  // Create import record (use service role to bypass RLS)
  const { data: importRecord, error: importError } = await serviceRole
    .from('imports')
    .insert({
      trainer_id: trainerId,
      client_id: clientId || null,
      photo_url: photoUrl,
      status: 'pending',
    })
    .select()
    .single()

  if (importError) {
    return { error: `Failed to create import record: ${importError.message}` }
  }

  revalidatePath('/dashboard')

  return { success: true, importId: importRecord.id }
}
