import { createClient } from '@/lib/supabase/server'

export type UserRole = 'admin' | 'trainer' | null

export async function getUserRole(userId: string): Promise<UserRole> {
  const supabase = await createClient()

  // Check if user is a gym owner (admin)
  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('owner_id', userId)
    .single()

  if (gym) {
    return 'admin'
  }

  // Check if user is a trainer
  const { data: trainer } = await supabase
    .from('trainers')
    .select('id')
    .eq('user_id', userId)
    .single()

  if (trainer) {
    return 'trainer'
  }

  return null
}
