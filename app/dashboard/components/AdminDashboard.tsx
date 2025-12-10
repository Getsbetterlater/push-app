import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import Link from 'next/link'
import { TrainerManagement } from './TrainerManagement'
import { ClientManagement } from './ClientManagement'

export async function AdminDashboard({ userId }: { userId: string }) {
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Fetch gym information
  const { data: gym } = await supabase
    .from('gyms')
    .select('*')
    .eq('owner_id', userId)
    .single()

  // Fetch trainers for this gym
  const { data: trainers } = await serviceRole
    .from('trainers')
    .select('*')
    .eq('gym_id', gym?.id || '')
    .order('created_at', { ascending: false })

  // Fetch clients for this gym with trainer info
  const { data: clients } = await serviceRole
    .from('clients')
    .select('*, trainers(id, name, first_name, last_name)')
    .eq('gym_id', gym?.id || '')
    .order('name')

  // Get user info
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const adminName = user?.user_metadata?.admin_name || 'Admin'

  // Count unassigned clients
  const unassignedCount = clients?.filter(c => !c.trainer_id).length || 0

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-2xl font-bold text-gray-900">Welcome, {adminName}!</h2>
        <p className="mt-4 text-gray-600">
          You are managing {gym?.name || 'your gym'}.
        </p>
        <div className="mt-6 space-y-4">
          <div className="rounded-md bg-blue-50 p-4">
            <h3 className="text-sm font-medium text-blue-800">Gym Information</h3>
            <dl className="mt-2 space-y-1 text-sm text-blue-700">
              <div>
                <dt className="inline font-semibold">Gym Name: </dt>
                <dd className="inline">{gym?.name || 'N/A'}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Admin: </dt>
                <dd className="inline">{adminName}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Admin Email: </dt>
                <dd className="inline">{user?.email}</dd>
              </div>
            </dl>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md bg-indigo-50 p-4">
              <h3 className="text-sm font-medium text-indigo-800">Total Trainers</h3>
              <p className="mt-2 text-3xl font-semibold text-indigo-900">
                {trainers?.length || 0}
              </p>
            </div>
            <div className="rounded-md bg-green-50 p-4">
              <h3 className="text-sm font-medium text-green-800">Total Clients</h3>
              <p className="mt-2 text-3xl font-semibold text-green-900">
                {clients?.length || 0}
              </p>
            </div>
            {unassignedCount > 0 && (
              <div className="rounded-md bg-yellow-50 p-4">
                <h3 className="text-sm font-medium text-yellow-800">Unassigned Clients</h3>
                <p className="mt-2 text-3xl font-semibold text-yellow-900">
                  {unassignedCount}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trainers Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Trainers</h3>
          <Link
            href="/dashboard/add-trainer"
            className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            Add Trainer
          </Link>
        </div>

        <TrainerManagement
          trainers={trainers || []}
          gymId={gym?.id || ''}
        />
      </div>

      {/* Clients Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">All Clients</h3>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          Manage client assignments across trainers. Reassign clients when trainers leave or to balance workloads.
        </p>

        <ClientManagement
          clients={clients || []}
          trainers={trainers || []}
          gymId={gym?.id || ''}
        />
      </div>
    </div>
  )
}
