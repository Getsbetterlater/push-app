'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { removeTrainer } from '../admin-actions'

interface Trainer {
  id: string
  name: string
  first_name?: string
  last_name?: string
  email?: string
  user_id?: string
}

interface TrainerManagementProps {
  trainers: Trainer[]
  gymId: string
}

export function TrainerManagement({ trainers, gymId }: TrainerManagementProps) {
  const router = useRouter()
  const [removingId, setRemovingId] = useState<string | null>(null)

  const handleRemove = async (trainerId: string, trainerName: string) => {
    if (!confirm(`Remove ${trainerName} from your gym? Their clients will become unassigned and can be reassigned to other trainers.`)) {
      return
    }

    setRemovingId(trainerId)
    try {
      const result = await removeTrainer({ trainerId, gymId })

      if (result.error) {
        alert(result.error)
        return
      }

      router.refresh()
    } finally {
      setRemovingId(null)
    }
  }

  const getTrainerName = (trainer: Trainer) => {
    if (trainer.first_name || trainer.last_name) {
      return `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim()
    }
    return trainer.name
  }

  if (trainers.length === 0) {
    return (
      <div className="mt-4 text-center py-12">
        <p className="text-sm text-gray-500">No trainers yet.</p>
        <p className="mt-1 text-sm text-gray-400">
          Get started by adding your first trainer.
        </p>
      </div>
    )
  }

  return (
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
            <th className="px-6 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {trainers.map((trainer) => {
            const name = getTrainerName(trainer)
            return (
              <tr key={trainer.id}>
                <td className="whitespace-nowrap px-6 py-4 text-sm font-medium text-gray-900">
                  {name}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                  {trainer.email || 'N/A'}
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-sm text-gray-500">
                  <span className={`inline-flex rounded-full px-2 text-xs font-semibold leading-5 ${
                    trainer.user_id
                      ? 'bg-green-100 text-green-800'
                      : 'bg-yellow-100 text-yellow-800'
                  }`}>
                    {trainer.user_id ? 'Active' : 'Invited'}
                  </span>
                </td>
                <td className="whitespace-nowrap px-6 py-4 text-right text-sm">
                  <button
                    onClick={() => handleRemove(trainer.id, name)}
                    disabled={removingId === trainer.id}
                    className="text-red-600 hover:text-red-900 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                  >
                    {removingId === trainer.id ? 'Removing...' : 'Remove'}
                  </button>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
