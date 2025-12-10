'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { reassignClient } from '../admin-actions'

interface Trainer {
  id: string
  name: string
  first_name?: string
  last_name?: string
}

interface Client {
  id: string
  name: string
  email?: string
  phone?: string
  trainer_id?: string
  sessions_remaining?: number | null
  trainers?: Trainer | null
}

interface ClientManagementProps {
  clients: Client[]
  trainers: Trainer[]
  gymId: string
}

export function ClientManagement({ clients, trainers, gymId }: ClientManagementProps) {
  const router = useRouter()
  const [reassigningId, setReassigningId] = useState<string | null>(null)
  const [selectedTrainer, setSelectedTrainer] = useState<Record<string, string>>({})

  const getTrainerName = (trainer: Trainer | null | undefined) => {
    if (!trainer) return 'Unassigned'
    if (trainer.first_name || trainer.last_name) {
      return `${trainer.first_name || ''} ${trainer.last_name || ''}`.trim()
    }
    return trainer.name
  }

  const handleReassign = async (clientId: string, newTrainerId: string) => {
    setReassigningId(clientId)
    try {
      const result = await reassignClient({
        clientId,
        newTrainerId: newTrainerId === 'unassigned' ? null : newTrainerId,
        gymId,
      })

      if (result.error) {
        alert(result.error)
        return
      }

      router.refresh()
    } finally {
      setReassigningId(null)
    }
  }

  if (clients.length === 0) {
    return (
      <div className="mt-4 text-center py-12">
        <p className="text-sm text-gray-500">No clients yet.</p>
        <p className="mt-1 text-sm text-gray-400">
          Clients are added by trainers or imported from paper workout sheets.
        </p>
      </div>
    )
  }

  // Group clients by trainer
  const unassignedClients = clients.filter(c => !c.trainer_id)
  const assignedClients = clients.filter(c => c.trainer_id)

  return (
    <div className="mt-4 space-y-6">
      {/* Unassigned clients warning */}
      {unassignedClients.length > 0 && (
        <div className="rounded-md bg-yellow-50 p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-yellow-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">
                {unassignedClients.length} unassigned client{unassignedClients.length > 1 ? 's' : ''}
              </h3>
              <p className="mt-1 text-sm text-yellow-700">
                These clients need to be assigned to a trainer.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Clients list */}
      <div className="space-y-2">
        {clients.map((client) => {
          const currentTrainerId = selectedTrainer[client.id] ?? client.trainer_id ?? 'unassigned'

          return (
            <div
              key={client.id}
              className={`rounded-lg border p-4 cursor-pointer transition-colors ${
                !client.trainer_id
                  ? 'border-yellow-300 bg-yellow-50 hover:bg-yellow-100'
                  : 'border-gray-200 hover:border-indigo-500 hover:bg-indigo-50'
              }`}
              onClick={() => router.push(`/dashboard/client/${client.id}`)}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="font-medium text-gray-900">{client.name}</div>
                  <div className="text-sm text-gray-500">
                    {client.email || client.phone || 'No contact info'}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {client.sessions_remaining !== null && client.sessions_remaining !== undefined ? (
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      client.sessions_remaining <= 3
                        ? 'bg-red-100 text-red-800'
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {client.sessions_remaining} sessions
                    </span>
                  ) : (
                    <span className="text-sm text-gray-400">Unlimited</span>
                  )}
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <select
                      value={currentTrainerId}
                      onChange={(e) => {
                        setSelectedTrainer(prev => ({
                          ...prev,
                          [client.id]: e.target.value
                        }))
                      }}
                      disabled={reassigningId === client.id}
                      className="block w-36 rounded-md border-gray-300 text-sm focus:border-indigo-500 focus:ring-indigo-500 disabled:opacity-50"
                    >
                      <option value="unassigned">Unassigned</option>
                      {trainers.map((trainer) => (
                        <option key={trainer.id} value={trainer.id}>
                          {getTrainerName(trainer)}
                        </option>
                      ))}
                    </select>
                    {currentTrainerId !== (client.trainer_id ?? 'unassigned') && (
                      <button
                        onClick={() => handleReassign(client.id, currentTrainerId)}
                        disabled={reassigningId === client.id}
                        className="rounded-md bg-indigo-600 px-2 py-1 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        {reassigningId === client.id ? '...' : 'Save'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
