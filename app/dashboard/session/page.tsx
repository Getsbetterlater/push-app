import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { redirect } from 'next/navigation'
import { SessionLogger } from './SessionLogger'

interface PastSession {
  id: string
  date: string
  exercises: {
    id: string
    name: string
    order_index: number
    sets: {
      id: string
      set_number: number
      weight: string | null
      reps: string | null
    }[]
  }[]
}

export default async function SessionPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>
}) {
  const { clientId } = await searchParams
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get trainer info
  const { data: trainer } = await supabase
    .from('trainers')
    .select('id, gym_id')
    .eq('user_id', user.id)
    .single()

  if (!trainer) {
    redirect('/dashboard')
  }

  // Get trainer's clients
  const { data: clients } = await serviceRole
    .from('clients')
    .select('id, name, sessions_remaining')
    .eq('trainer_id', trainer.id)
    .order('name')

  // If client is selected, get their past sessions
  let pastSessions: PastSession[] = []
  let selectedClient = null

  if (clientId) {
    selectedClient = clients?.find(c => c.id === clientId)

    if (selectedClient) {
      const { data: sessions } = await serviceRole
        .from('sessions')
        .select(`
          id,
          date,
          exercises (
            id,
            name,
            order_index,
            sets (
              id,
              set_number,
              weight,
              reps
            )
          )
        `)
        .eq('client_id', clientId)
        .eq('trainer_id', trainer.id)
        .order('date', { ascending: false })
        .limit(10)

      if (sessions) {
        pastSessions = sessions.map(s => ({
          ...s,
          exercises: (s.exercises as PastSession['exercises'])
            .sort((a, b) => a.order_index - b.order_index)
            .map(e => ({
              ...e,
              sets: e.sets.sort((a, b) => a.set_number - b.set_number)
            }))
        }))
      }
    }
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <SessionLogger
        trainerId={trainer.id}
        clients={clients || []}
        selectedClientId={clientId}
        selectedClient={selectedClient}
        pastSessions={pastSessions}
      />
    </div>
  )
}
