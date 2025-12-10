import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'

export async function AdminDashboard({ userId }: { userId: string }) {
  const supabase = await createClient()

  // Fetch gym information
  const { data: gym } = await supabase
    .from('gyms')
    .select('*')
    .eq('owner_id', userId)
    .single()

  // Fetch trainers for this gym
  const { data: trainers } = await supabase
    .from('trainers')
    .select('*')
    .eq('gym_id', gym?.id || '')
    .order('created_at', { ascending: false })

  // Fetch clients for this gym
  const { data: clients } = await supabase
    .from('clients')
    .select('*')
    .eq('gym_id', gym?.id || '')

  // Get user info
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const adminName = user?.user_metadata?.admin_name || 'Admin'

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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

        {trainers && trainers.length > 0 ? (
          <div className="mt-4 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {trainers.map((trainer) => (
                  <tr key={trainer.id}>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                      {trainer.first_name || trainer.name} {trainer.last_name || ''}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {trainer.email || 'N/A'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      <span className="inline-flex rounded-full bg-green-100 px-2 text-xs font-semibold leading-5 text-green-800">
                        Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 text-center py-12">
            <p className="text-sm text-gray-500">No trainers yet.</p>
            <p className="mt-1 text-sm text-gray-400">
              Get started by adding your first trainer.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
