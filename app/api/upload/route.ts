import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const serviceRole = createServiceRoleClient()

    // Check authentication
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File
    const path = formData.get('path') as string
    const trainerId = formData.get('trainerId') as string

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    if (!trainerId) {
      return NextResponse.json({ error: 'Trainer ID required' }, { status: 400 })
    }

    // Convert file to ArrayBuffer then to Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Upload to Supabase storage
    const { data, error } = await supabase.storage
      .from('workout-sheets')
      .upload(path, buffer, {
        contentType: file.type,
        upsert: false,
      })

    if (error) {
      console.error('Upload error:', error)
      return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 })
    }

    // Get public URL
    const {
      data: { publicUrl },
    } = supabase.storage.from('workout-sheets').getPublicUrl(data.path)

    // Create import record
    const { data: importRecord, error: importError } = await serviceRole
      .from('imports')
      .insert({
        trainer_id: trainerId,
        photo_url: publicUrl,
        status: 'pending',
      })
      .select()
      .single()

    if (importError) {
      console.error('Import record creation error:', importError)
      return NextResponse.json({ error: 'Failed to create import record' }, { status: 500 })
    }

    return NextResponse.json({
      importId: importRecord.id,
      photoUrl: publicUrl
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    )
  }
}
