'use client'

import { useState, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { createImportRecord } from '../actions'

interface ImportModalProps {
  isOpen: boolean
  onClose: () => void
  trainerId: string
  clientId?: string
}

export function ImportModal({ isOpen, onClose, trainerId, clientId }: ImportModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  const validateFile = (selectedFile: File): boolean => {
    // Accept any image type - server will convert if needed
    const isImage = selectedFile.type.startsWith('image/') ||
      /\.(jpg|jpeg|png|heic|heif|webp|avif|bmp|gif|tiff?)$/i.test(selectedFile.name)

    if (!isImage) {
      setError('Please select an image file')
      return false
    }
    // Validate file size (max 20MB for high-res phone photos)
    if (selectedFile.size > 20 * 1024 * 1024) {
      setError('File size must be less than 20MB')
      return false
    }
    return true
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      if (validateFile(selectedFile)) {
        setError(null)
        setFile(selectedFile)
      } else {
        setFile(null)
      }
    }
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const droppedFile = e.dataTransfer.files?.[0]
    if (droppedFile) {
      if (validateFile(droppedFile)) {
        setError(null)
        setFile(droppedFile)
      } else {
        setFile(null)
      }
    }
  }

  const handleUpload = async () => {
    if (!file || !trainerId) return

    setUploading(true)
    setError(null)
    setProgress(10)

    try {
      const supabase = createClient()

      // Generate unique filename
      const fileExt = file.name.split('.').pop()
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`
      const filePath = `${trainerId}/${fileName}`

      setProgress(30)

      // Upload directly to Supabase Storage from browser
      const { error: uploadError } = await supabase.storage
        .from('workout-sheets')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        })

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`)
      }

      setProgress(70)

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('workout-sheets')
        .getPublicUrl(filePath)

      setProgress(85)

      // Create import record via server action
      const result = await createImportRecord({
        trainerId,
        clientId,
        photoUrl: urlData.publicUrl,
      })

      if (result.error) {
        // Clean up uploaded file if record creation fails
        await supabase.storage.from('workout-sheets').remove([filePath])
        throw new Error(result.error)
      }

      setProgress(100)

      // Success - close modal and reset
      setTimeout(() => {
        setFile(null)
        setProgress(0)
        setUploading(false)
        onClose()
      }, 500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
      setUploading(false)
      setProgress(0)
    }
  }

  const handleClose = () => {
    if (!uploading) {
      setFile(null)
      setError(null)
      setProgress(0)
      setIsDragging(false)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
        {/* Backdrop */}
        <div
          className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity"
          onClick={handleClose}
        />

        {/* Modal */}
        <div className="relative transform overflow-hidden rounded-lg bg-white px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6">
          <div>
            <div className="text-center">
              <h3 className="text-lg font-semibold leading-6 text-gray-900">
                Import from Paper
              </h3>
              <p className="mt-2 text-sm text-gray-500">
                Upload a photo of a paper workout sheet to digitize it.
              </p>
            </div>

            <div className="mt-6">
              {error && (
                <div className="mb-4 rounded-md bg-red-50 p-3">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              {/* File Input with Drag and Drop */}
              <div
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`mt-2 flex cursor-pointer justify-center rounded-lg border-2 border-dashed px-6 py-10 transition-colors ${
                  isDragging
                    ? 'border-indigo-600 bg-indigo-50'
                    : file
                      ? 'border-indigo-600 bg-indigo-50'
                      : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                <div className="text-center">
                  {file ? (
                    <>
                      <svg
                        className="mx-auto h-12 w-12 text-indigo-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                      <p className="mt-2 text-sm font-medium text-gray-900">{file.name}</p>
                      <p className="text-xs text-gray-500">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                      {!uploading && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setFile(null)
                          }}
                          className="mt-2 text-xs text-indigo-600 hover:text-indigo-500"
                        >
                          Choose different file
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <svg
                        className={`mx-auto h-12 w-12 ${isDragging ? 'text-indigo-600' : 'text-gray-400'}`}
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
                      <p className="mt-2 text-sm text-gray-600">
                        <span className="font-semibold text-indigo-600">Click to choose</span>
                        {' '}or drag and drop
                      </p>
                      <p className="text-xs text-gray-500">Any photo format up to 20MB</p>
                    </>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                    disabled={uploading}
                  />
                </div>
              </div>

              {/* Progress Bar */}
              {uploading && (
                <div className="mt-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-gray-600">Uploading...</span>
                    <span className="text-gray-600">{progress}%</span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded-full bg-gray-200">
                    <div
                      className="h-2 rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || uploading}
              className="flex-1 rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
            <button
              type="button"
              onClick={handleClose}
              disabled={uploading}
              className="flex-1 rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
