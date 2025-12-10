import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import Link from 'next/link'
import { ImportSection } from './ImportSection'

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
    .order('created_at', { ascending: false })

  // Get recent imports for this trainer
  const { data: imports } = await supabase
    .from('imports')
    .select('*')
    .eq('trainer_id', trainer?.id || '')
    .order('created_at', { ascending: false })
    .limit(10)

  const trainerName = trainer
    ? `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim() || trainer.name
    : 'Trainer'

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="rounded-lg bg-white p-6 shadow">
        <h2 className="text-2xl font-bold text-gray-900">Welcome, {trainerName}!</h2>
        <p className="mt-4 text-gray-600">
          You are a trainer at {trainer?.gyms?.name || 'your gym'}.
        </p>
        <div className="mt-6">
          <div className="rounded-md bg-blue-50 p-4">
            <h3 className="text-sm font-medium text-blue-800">Trainer Information</h3>
            <dl className="mt-2 space-y-1 text-sm text-blue-700">
              <div>
                <dt className="inline font-semibold">Name: </dt>
                <dd className="inline">{trainerName}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Email: </dt>
                <dd className="inline">{trainer?.email || 'N/A'}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Gym: </dt>
                <dd className="inline">{trainer?.gyms?.name || 'N/A'}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* Start Session Button */}
      <div className="rounded-lg bg-indigo-600 p-6 shadow">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold text-white">Ready to train?</h3>
            <p className="mt-1 text-indigo-200">Start a new session with a client</p>
          </div>
          <Link
            href="/dashboard/session"
            className="rounded-md bg-white px-6 py-3 text-sm font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50"
          >
            Start Session
          </Link>
        </div>
      </div>

      {/* Import Section */}
      <ImportSection trainerId={trainer?.id || ''} imports={imports || []} />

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
                    Phone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {clients.map((client) => (
                  <tr key={client.id}>
                    <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                      {client.name}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {client.email || 'N/A'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                      {client.phone || 'N/A'}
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
