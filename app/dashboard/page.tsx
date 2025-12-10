import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { signOut } from '../login/actions'
import { getUserRole } from '@/lib/auth/roles'
import { AdminDashboard } from './components/AdminDashboard'
import { TrainerDashboard } from './components/TrainerDashboard'

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Determine user role
  const role = await getUserRole(user.id)

  if (!role) {
    // User has no role assigned - show error
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="rounded-lg bg-white p-6 shadow max-w-md">
          <h2 className="text-xl font-bold text-red-900">Access Denied</h2>
          <p className="mt-4 text-gray-600">
            Your account is not assigned to any gym. Please contact your administrator.
          </p>
          <form action={signOut} className="mt-6">
            <button
              type="submit"
              className="rounded-md bg-gray-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-gray-500"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    )
  }

  // Get gym info for nav title
  const { data: gym } = await supabase
    .from('gyms')
    .select('name')
    .or(
      role === 'admin'
        ? `owner_id.eq.${user.id}`
        : `id.in.(select gym_id from trainers where user_id='${user.id}')`
    )
    .single()

  // Determine display name based on role
  let displayName = 'User'
  if (role === 'admin') {
    displayName = user.user_metadata?.admin_name || 'Admin'
  } else if (role === 'trainer') {
    const { data: trainer } = await supabase
      .from('trainers')
      .select('first_name, last_name, name')
      .eq('user_id', user.id)
      .single()
    displayName = trainer
      ? `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim() || trainer.name
      : 'Trainer'
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 justify-between">
            <div className="flex">
              <div className="flex flex-shrink-0 items-center">
                <h1 className="text-xl font-bold text-gray-900">
                  {gym?.name || 'Dashboard'}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm text-gray-700">{displayName}</span>
              <span className="inline-flex items-center rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-800">
                {role === 'admin' ? 'Admin' : 'Trainer'}
              </span>
              <form action={signOut}>
                <button
                  type="submit"
                  className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {role === 'admin' ? (
          <AdminDashboard userId={user.id} />
        ) : (
          <TrainerDashboard userId={user.id} />
        )}
      </main>
    </div>
  )
}
