import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { redirect } from 'next/navigation'
import { ReviewForm } from './ReviewForm'

interface ExtractedSession {
  client_name: string | null
  date: string | null
  notes: string | null
  exercises: {
    name: string
    sets: {
      set_number: number
      weight: string | null
      reps: string | null
      notes: string | null
    }[]
  }[]
}

interface ExtractedData {
  sessions: ExtractedSession[]
  extraction_notes?: string
}

export default async function ReviewExtractionPage({
  params,
}: {
  params: Promise<{ importId: string }>
}) {
  const { importId } = await params
  const supabase = await createClient()
  const serviceRole = createServiceRoleClient()

  // Get current user
  const {
    data: { user },
  } = await supabase.auth.getUser()

  console.log('ReviewExtractionPage - user:', user?.id)

  if (!user) {
    console.log('No user, redirecting to login')
    redirect('/login')
  }

  // Fetch the import record with trainer info
  const { data: importRecord, error: importError } = await serviceRole
    .from('imports')
    .select('*, trainers!inner(id, user_id, gym_id)')
    .eq('id', importId)
    .single()

  console.log('importRecord:', JSON.stringify(importRecord, null, 2))
  console.log('importError:', importError)
  console.log('importRecord.status:', importRecord?.status)
  console.log('importRecord.extracted_data:', JSON.stringify(importRecord?.extracted_data, null, 2))

  if (!importRecord || importRecord.trainers.user_id !== user.id) {
    console.log('Import not found or not owned, redirecting')
    redirect('/dashboard')
  }

  if (importRecord.status !== 'extracted') {
    console.log('Status is not extracted:', importRecord.status, '- redirecting')
    redirect('/dashboard')
  }

  const extractedData = importRecord.extracted_data as ExtractedData | null

  console.log('extractedData:', extractedData)
  console.log('sessions length:', extractedData?.sessions?.length)

  // Show error page if no sessions found
  if (!extractedData?.sessions?.length) {
    return (
      <div className="min-h-screen bg-gray-100 py-8">
        <div className="mx-auto max-w-lg px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg bg-white p-6 shadow">
            <div className="text-center">
              <svg
                className="mx-auto h-12 w-12 text-yellow-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <h2 className="mt-4 text-lg font-semibold text-gray-900">
                No workout data found
              </h2>
              <p className="mt-2 text-sm text-gray-600">
                The AI couldn&apos;t find any workout sessions in this image.
              </p>
              {extractedData?.extraction_notes && (
                <div className="mt-4 rounded-md bg-yellow-50 p-3 text-left">
                  <p className="text-sm text-yellow-800">
                    <strong>AI notes:</strong> {extractedData.extraction_notes}
                  </p>
                </div>
              )}
              <p className="mt-4 text-sm text-gray-500">
                Please upload a photo of an actual workout sheet with exercises, sets, reps, and weights.
              </p>
              <div className="mt-6">
                <a
                  href="/dashboard"
                  className="inline-flex items-center rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500"
                >
                  Try Again
                </a>
              </div>
            </div>
          </div>

          {/* Show the uploaded image for reference */}
          <div className="mt-6 rounded-lg bg-white p-4 shadow">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Uploaded Image</h3>
            <img
              src={importRecord.photo_url}
              alt="Uploaded workout sheet"
              className="w-full rounded border object-contain"
            />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Review Extracted Data</h1>
          <p className="mt-1 text-sm text-gray-600">
            Review and correct the extracted workout data before saving.
          </p>
          {extractedData.extraction_notes && (
            <div className="mt-2 rounded-md bg-yellow-50 p-3">
              <p className="text-sm text-yellow-800">
                <strong>Extraction notes:</strong> {extractedData.extraction_notes}
              </p>
            </div>
          )}
        </div>

        <ReviewForm
          importId={importId}
          trainerId={importRecord.trainers.id}
          gymId={importRecord.trainers.gym_id}
          sessions={extractedData.sessions}
          photoUrl={importRecord.photo_url}
        />
      </div>
    </div>
  )
}
