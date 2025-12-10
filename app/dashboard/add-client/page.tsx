import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getUserRole } from '@/lib/auth/roles'
import Link from 'next/link'
import { AddClientForm } from './AddClientForm'

export default async function AddClientPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const role = await getUserRole(user.id)

  // Only trainers can access this page
  if (role !== 'trainer') {
    redirect('/dashboard')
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

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
          >
            ← Back to Dashboard
          </Link>
        </div>

        <div className="rounded-lg bg-white p-6 shadow">
          <h1 className="text-2xl font-bold text-gray-900">Add New Client</h1>
          <p className="mt-2 text-sm text-gray-600">
            Add a new client to your roster manually or import from a paper workout sheet.
          </p>

          <AddClientForm trainerId={trainer.id} gymId={trainer.gym_id} />
        </div>
      </div>
    </div>
  )
}
