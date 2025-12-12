'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ImportModal } from '../../components/ImportModal'
import { deleteImport } from '../../actions'

interface Import {
  id: string
  photo_url: string
  status: 'pending' | 'processing' | 'extracted' | 'reviewed' | 'completed' | 'failed'
  created_at: string
  extracted_data?: unknown
}

interface ClientPaperImportsProps {
  trainerId: string
  clientId: string
  imports: Import[]
}

const statusConfig = {
  pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-800' },
  processing: { label: 'Processing', className: 'bg-blue-100 text-blue-800' },
  extracted: { label: 'Ready to Review', className: 'bg-purple-100 text-purple-800' },
  reviewed: { label: 'Reviewed', className: 'bg-teal-100 text-teal-800' },
  completed: { label: 'Completed', className: 'bg-green-100 text-green-800' },
  failed: { label: 'Failed', className: 'bg-red-100 text-red-800' },
}

export function ClientPaperImports({ trainerId, clientId, imports }: ClientPaperImportsProps) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [extractingIds, setExtractingIds] = useState<Set<string>>(new Set())
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set())
  const router = useRouter()

  const handleDelete = async (importId: string) => {
    if (!confirm('Delete this import?')) return

    setDeletingIds((prev) => new Set(prev).add(importId))

    try {
      const result = await deleteImport(importId)
      if (result.error) {
        throw new Error(result.error)
      }
      router.refresh()
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to delete')
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev)
        next.delete(importId)
        return next
      })
    }
  }

  const handleExtract = async (importId: string, photoUrl: string) => {
    setExtractingIds((prev) => new Set(prev).add(importId))

    try {
      const response = await fetch('/api/extract-workout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ importId, photoUrl }),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Extraction failed')
      }

      router.refresh()
    } catch (error) {
      console.error('Extraction error:', error)
      alert(error instanceof Error ? error.message : 'Failed to extract workout data')
    } finally {
      setExtractingIds((prev) => {
        const next = new Set(prev)
        next.delete(importId)
        return next
      })
    }
  }

  return (
    <div className="rounded-lg bg-white p-6 shadow">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Paper Imports</h2>
        <button
          onClick={() => setIsModalOpen(true)}
          className="rounded-md bg-purple-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-purple-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600"
        >
          Import from Paper
        </button>
      </div>
      <p className="mt-1 text-sm text-gray-500">
        Upload photos of paper workout sheets to digitize historical data.
      </p>

      {imports && imports.length > 0 ? (
        <div className="mt-4">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {imports.map((importItem) => (
              <div
                key={importItem.id}
                className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
              >
                <div className="h-32 relative bg-gray-100">
                  <img
                    src={importItem.photo_url}
                    alt="Workout sheet"
                    className="h-full w-full object-contain"
                  />
                  <button
                    onClick={() => handleDelete(importItem.id)}
                    disabled={deletingIds.has(importItem.id)}
                    className="absolute top-2 right-2 rounded-full bg-black/50 p-1 text-white hover:bg-black/70 disabled:opacity-50"
                    title="Delete import"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <div className="p-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                        statusConfig[importItem.status].className
                      }`}
                    >
                      {statusConfig[importItem.status].label}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(importItem.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {importItem.status === 'pending' && (
                    <button
                      onClick={() => handleExtract(importItem.id, importItem.photo_url)}
                      disabled={extractingIds.has(importItem.id)}
                      className="mt-2 w-full rounded-md bg-purple-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-purple-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-purple-600 disabled:bg-purple-300 disabled:cursor-not-allowed"
                    >
                      {extractingIds.has(importItem.id) ? 'Extracting...' : 'Extract Workout'}
                    </button>
                  )}
                  {importItem.status === 'processing' && (
                    <div className="mt-2">
                      <div className="flex items-center justify-center gap-2 text-sm text-blue-600">
                        <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Processing...
                      </div>
                      <button
                        onClick={() => handleExtract(importItem.id, importItem.photo_url)}
                        disabled={extractingIds.has(importItem.id)}
                        className="mt-2 w-full rounded-md bg-gray-100 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-200"
                      >
                        Retry if stuck
                      </button>
                    </div>
                  )}
                  {importItem.status === 'failed' && (
                    <button
                      onClick={() => handleExtract(importItem.id, importItem.photo_url)}
                      disabled={extractingIds.has(importItem.id)}
                      className="mt-2 w-full rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-red-500"
                    >
                      {extractingIds.has(importItem.id) ? 'Retrying...' : 'Retry Extraction'}
                    </button>
                  )}
                  {importItem.status === 'extracted' && (
                    <Link
                      href={`/dashboard/review-extraction/${importItem.id}`}
                      className="mt-2 block w-full rounded-md bg-purple-600 px-3 py-1.5 text-center text-sm font-semibold text-white shadow-sm hover:bg-purple-500"
                    >
                      Review & Save
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4 text-center py-8">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          <p className="mt-2 text-sm text-gray-500">No pending imports.</p>
          <p className="mt-1 text-sm text-gray-400">
            Upload a photo of a paper workout sheet to add historical data.
          </p>
        </div>
      )}

      <ImportModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        trainerId={trainerId}
        clientId={clientId}
      />
    </div>
  )
}
