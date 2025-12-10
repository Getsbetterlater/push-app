'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'

export async function login(formData: FormData) {
  const supabase = await createClient()

  const data = {
    email: formData.get('email') as string,
    password: formData.get('password') as string,
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    return { error: error.message }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const gymName = formData.get('gymName') as string
  const adminName = formData.get('adminName') as string
  const email = formData.get('email') as string
  const password = formData.get('password') as string

  // Sign up the user with metadata
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        admin_name: adminName,
      },
    },
  })

  if (authError) {
    return { error: authError.message }
  }

  if (!authData.user) {
    return { error: 'Failed to create user' }
  }

  // Use service role client to create the gym (bypasses RLS)
  // This is necessary because the user session isn't established yet in the server context
  const serviceRoleClient = createServiceRoleClient()
  const { error: gymError } = await serviceRoleClient
    .from('gyms')
    .insert({
      name: gymName,
      owner_id: authData.user.id,
    })

  if (gymError) {
    return { error: `Gym creation failed: ${gymError.message}` }
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
