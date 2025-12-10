import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import Link from 'next/link'
import { ClientCard } from './ClientCard'

export async function TrainerDashboard({ userId }: { userId: string }) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Get trainer info
  const { data: trainer } = await supabase
    .from('trainers')
    .select('*, gyms(name)')
    .eq('user_id', userId)
    .single()

  // Get clients assigned to this trainer (use service role to bypass RLS)
  const { data: clients } = await serviceRole
    .from('clients')
    .select('*')
    .eq('trainer_id', trainer?.id || '')
    .order('name')

  const trainerName = trainer
    ? `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim() || trainer.name
    : 'Trainer'

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-2xl font-bold text-gray-900">Welcome, {trainerName}!</h2>
        <p className="mt-2 text-gray-600">
          {trainer?.gyms?.name || 'Your gym'}
        </p>
      </div>

      {/* Clients Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">My Clients</h3>
          <Link
            href="/dashboard/add-client"
            className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Add Client
          </Link>
        </div>

        {clients && clients.length > 0 ? (
          <div className="mt-4 space-y-2">
            {clients.map((client) => (
              <ClientCard key={client.id} client={client} />
            ))}
          </div>
        ) : (
          <div className="mt-4 text-center py-12">
            <p className="text-sm text-gray-500">No clients yet.</p>
            <p className="mt-1 text-sm text-gray-400">
              Get started by adding your first client.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
