import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ClientProgressDashboard } from './ClientProgressDashboard'
import { ClientPaperImports } from './ClientPaperImports'
import { SessionButton } from './SessionButton'

interface SessionData {
  id: string
  date: string
  notes?: string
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

interface ImportData {
  id: string
  photo_url: string
  status: 'pending' | 'processing' | 'extracted' | 'reviewed' | 'completed' | 'failed'
  created_at: string
  extracted_data?: unknown
}

export default async function ClientPage({
  params,
}: {
  params: Promise<{ clientId: string }>
}) {
  const { clientId } = await params
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user is a trainer or gym owner
  const { data: trainer } = await supabase
    .from('trainers')
    .select('id, gym_id')
    .eq('user_id', user.id)
    .single()

  const { data: gym } = await supabase
    .from('gyms')
    .select('id')
    .eq('owner_id', user.id)
    .single()

  if (!trainer && !gym) {
    redirect('/dashboard')
  }

  // Get client info
  const { data: client } = await serviceRole
    .from('clients')
    .select('*, trainers(id, name, first_name, last_name)')
    .eq('id', clientId)
    .single()

  if (!client) {
    redirect('/dashboard')
  }

  // Verify access: trainer must be assigned to client OR user is gym owner
  const gymId = trainer?.gym_id || gym?.id
  if (client.gym_id !== gymId) {
    redirect('/dashboard')
  }

  // Get all sessions for this client with exercises and sets
  const { data: sessions } = await serviceRole
    .from('sessions')
    .select(`
      id,
      date,
      notes,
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
    .order('date', { ascending: true })

  // Get pending imports for this trainer (to be reviewed and potentially assigned to this client)
  const trainerId = trainer?.id || client.trainer_id
  let imports: ImportData[] = []
  if (trainerId) {
    const { data: importData } = await serviceRole
      .from('imports')
      .select('*')
      .eq('trainer_id', trainerId)
      .in('status', ['pending', 'processing', 'extracted', 'failed'])
      .order('created_at', { ascending: false })
      .limit(10)
    imports = (importData as ImportData[]) || []
  }

  // Process sessions data
  const processedSessions: SessionData[] = (sessions || []).map(session => ({
    ...session,
    exercises: (session.exercises as SessionData['exercises'])
      .sort((a, b) => a.order_index - b.order_index)
      .map(exercise => ({
        ...exercise,
        sets: exercise.sets.sort((a, b) => a.set_number - b.set_number)
      }))
  }))

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/dashboard"
            className="text-sm text-indigo-600 hover:text-indigo-500"
          >
            ← Back to Dashboard
          </Link>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{client.name}</h1>
              {client.trainers && (
                <p className="mt-1 text-sm text-gray-500">
                  Trainer: {client.trainers.first_name || client.trainers.name} {client.trainers.last_name || ''}
                </p>
              )}
            </div>
            <div className="flex items-center gap-4">
              {client.sessions_remaining !== null && (
                <div className={`rounded-lg px-4 py-2 ${
                  client.sessions_remaining <= 3
                    ? 'bg-red-100 text-red-800'
                    : 'bg-green-100 text-green-800'
                }`}>
                  <span className="text-2xl font-bold">{client.sessions_remaining}</span>
                  <span className="ml-1 text-sm">sessions remaining</span>
                </div>
              )}
              <SessionButton clientId={clientId} />
            </div>
          </div>
        </div>

        <ClientProgressDashboard
          client={client}
          sessions={processedSessions}
        />

        {/* Paper Imports Section */}
        {trainerId && (
          <div className="mt-6">
            <ClientPaperImports
              trainerId={trainerId}
              imports={imports}
            />
          </div>
        )}
      </div>
    </div>
  )
}
