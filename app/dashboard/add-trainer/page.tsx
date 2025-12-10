'use client'

import { addTrainer } from '../actions'
import Link from 'next/link'
import { useState } from 'react'

export default function AddTrainerPage() {
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [tempPassword, setTempPassword] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  async function handleSubmit(formData: FormData) {
    setError(null)
    setSuccess(null)
    setTempPassword(null)
    setLoading(true)

    const result = await addTrainer(formData)

    setLoading(false)

    if (result?.error) {
      setError(result.error)
    } else if (result?.success) {
      setSuccess('Trainer created successfully!')
      setTempPassword(result.tempPassword || null)
    }
  }

  function copyToClipboard() {
    if (tempPassword) {
      navigator.clipboard.writeText(tempPassword)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="text-sm font-medium text-indigo-600 hover:text-indigo-500"
          >
            ← Back to Dashboard
          </Link>
        </div>

        <div className="rounded-lg bg-white p-6 shadow">
          <h1 className="text-2xl font-bold text-gray-900">Add New Trainer</h1>
          <p className="mt-2 text-sm text-gray-600">
            Create a new trainer account. They will receive login credentials to access the
            system.
          </p>

          <form className="mt-6 space-y-6" action={handleSubmit}>
            {error && (
              <div className="rounded-md bg-red-50 p-4">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            {success && (
              <div className="rounded-md bg-green-50 p-4">
                <p className="text-sm font-semibold text-green-800">{success}</p>
                {tempPassword && (
                  <div className="mt-4 space-y-3">
                    <div>
                      <p className="text-sm font-medium text-green-800">Temporary Password:</p>
                      <div className="mt-2 flex items-center gap-2">
                        <code className="flex-1 rounded bg-white px-3 py-2 text-sm font-mono text-gray-900 border border-green-200">
                          {tempPassword}
                        </code>
                        <button
                          type="button"
                          onClick={copyToClipboard}
                          className="rounded-md bg-green-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-green-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
                        >
                          {copied ? 'Copied!' : 'Copy Password'}
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-green-700">
                      Make sure to copy this password and share it with the trainer securely. You won't be able to see it again.
                    </p>
                    <div className="pt-2">
                      <Link
                        href="/dashboard"
                        className="text-sm font-medium text-green-700 hover:text-green-600"
                      >
                        ← Return to Dashboard
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="firstName"
                  name="firstName"
                  type="text"
                  required
                  disabled={loading || !!success}
                  className="mt-1 block w-full rounded-md border-0 px-3 py-2 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 disabled:bg-gray-100 disabled:text-gray-500 sm:text-sm sm:leading-6"
                  placeholder="John"
                />
              </div>

              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <input
                  id="lastName"
                  name="lastName"
                  type="text"
                  required
                  disabled={loading || !!success}
                  className="mt-1 block w-full rounded-md border-0 px-3 py-2 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 disabled:bg-gray-100 disabled:text-gray-500 sm:text-sm sm:leading-6"
                  placeholder="Doe"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  disabled={loading || !!success}
                  className="mt-1 block w-full rounded-md border-0 px-3 py-2 text-gray-900 ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-indigo-600 disabled:bg-gray-100 disabled:text-gray-500 sm:text-sm sm:leading-6"
                  placeholder="trainer@example.com"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={loading || !!success}
                className="rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? 'Creating...' : 'Create Trainer'}
              </button>
              <Link
                href="/dashboard"
                className="rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50"
              >
                Cancel
              </Link>
            </div>
          </form>

          <div className="mt-6 rounded-md bg-blue-50 p-4">
            <h3 className="text-sm font-medium text-blue-800">Note:</h3>
            <p className="mt-2 text-sm text-blue-700">
              A temporary password will be generated for the trainer. Make sure to save it and
              share it with them securely. In production, this would be sent via email.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
