import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { createServiceRoleClient } from '@/lib/supabase/service-role'
import heicConvert from 'heic-convert'
import sharp from 'sharp'

function getExtractionPrompt(currentYear: number) {
  return `You are an expert at reading handwritten workout logs. Extract all workout session data from this paper workout log image.

Return a JSON object with this exact structure:
{
  "sessions": [
    {
      "client_name": "string or null if not visible",
      "date": "YYYY-MM-DD format or null if not readable",
      "notes": "any general notes for this session",
      "exercises": [
        {
          "name": "exercise name",
          "sets": [
            {
              "set_number": 1,
              "weight": "weight with unit (e.g., '135 lbs' or '60 kg')",
              "reps": "number of reps or rep range",
              "notes": "any notes for this set (optional)"
            }
          ]
        }
      ]
    }
  ],
  "extraction_notes": "any notes about readability issues or guesses made"
}

Guidelines:
- LOOK FOR EVERY DATE on the page
- Each date is a separate session
- Dates typically appear after the DATE: section of the sheet
- Extract EACH date with its associated exercises as a separate session object
- There should be one session object per date found
- Be forgiving of handwriting - make your best guess
- If you can't read something, use null or note it in extraction_notes
- Include weight units if visible, otherwise assume lbs
- Parse dates in any format you find into YYYY-MM-DD
- **IMPORTANT: If a date doesn't include a year (e.g., "12/10"), assume it's from the current year ${currentYear}**
- If a field is illegible, include what you can read with [?] for unclear parts
- Return ONLY valid JSON, no other text`
}

export async function POST(request: NextRequest) {
  try {
    const { importId, photoUrl } = await request.json()

    if (!importId || !photoUrl) {
      return NextResponse.json(
        { error: 'Missing importId or photoUrl' },
        { status: 400 }
      )
    }

    // Verify user is authenticated and owns this import
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Use service role to verify ownership and update status
    const serviceRole = createServiceRoleClient()

    // Verify the import belongs to this user's trainer record
    const { data: importRecord } = await serviceRole
      .from('imports')
      .select('*, trainers!inner(user_id)')
      .eq('id', importId)
      .single()

    if (!importRecord || importRecord.trainers.user_id !== user.id) {
      return NextResponse.json({ error: 'Import not found' }, { status: 404 })
    }

    // Update status to processing
    await serviceRole
      .from('imports')
      .update({ status: 'processing' })
      .eq('id', importId)

    // Extract file path from the photo URL
    // URL format: https://<project>.supabase.co/storage/v1/object/public/workout-sheets/<path>
    const urlParts = photoUrl.split('/storage/v1/object/public/workout-sheets/')
    if (urlParts.length !== 2) {
      throw new Error('Invalid photo URL format')
    }
    const filePath = urlParts[1]

    // Download the image directly using Supabase Storage SDK (bypasses auth)
    const { data: fileData, error: downloadError } = await serviceRole.storage
      .from('workout-sheets')
      .download(filePath)

    if (downloadError || !fileData) {
      console.error('Download error:', downloadError)
      throw new Error('Failed to fetch image from storage')
    }

    let imageBuffer = Buffer.from(await fileData.arrayBuffer())
    const contentType = fileData.type || 'image/jpeg'
    const fileExt = filePath.toLowerCase().split('.').pop() || ''

    // Claude only supports: jpeg, png, gif, webp
    const claudeSupported = ['jpeg', 'jpg', 'png', 'gif', 'webp']
    const isClaudeSupported = claudeSupported.some(ext =>
      contentType.includes(ext) || fileExt === ext
    )

    // Check if it's a HEIC/HEIF file (needs special handling)
    const isHeic = contentType.includes('heic') ||
                   contentType.includes('heif') ||
                   fileExt === 'heic' ||
                   fileExt === 'heif'

    // Convert unsupported formats to JPEG
    if (!isClaudeSupported) {
      try {
        if (isHeic) {
          // Use heic-convert for HEIC files
          const jpegBuffer = await heicConvert({
            buffer: imageBuffer,
            format: 'JPEG',
            quality: 0.9,
          })
          imageBuffer = Buffer.from(jpegBuffer)
        } else {
          // Use sharp for other formats (AVIF, TIFF, BMP, etc.)
          const converted = await sharp(imageBuffer)
            .jpeg({ quality: 90 })
            .toBuffer()
          imageBuffer = Buffer.from(converted)
        }
      } catch (convertError) {
        console.error('Image conversion error:', convertError)
        throw new Error('Failed to process image. Please try a different photo.')
      }
    }

    const base64Image = imageBuffer.toString('base64')

    // Determine media type for Claude (only supports jpeg, png, gif, webp)
    let mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' = 'image/jpeg'
    if (!isClaudeSupported) {
      // We converted to JPEG
      mediaType = 'image/jpeg'
    } else if (contentType.includes('png') || fileExt === 'png') {
      mediaType = 'image/png'
    } else if (contentType.includes('gif') || fileExt === 'gif') {
      mediaType = 'image/gif'
    } else if (contentType.includes('webp') || fileExt === 'webp') {
      mediaType = 'image/webp'
    }

    // Call Claude API with vision
    const apiKey = process.env.ANTHROPIC_API_KEY
    if (!apiKey) {
      throw new Error('ANTHROPIC_API_KEY environment variable is not set')
    }

    const anthropic = new Anthropic({
      apiKey,
    })

    // Get current year for date interpretation
    const currentYear = new Date().getFullYear()

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType,
                data: base64Image,
              },
            },
            {
              type: 'text',
              text: getExtractionPrompt(currentYear),
            },
          ],
        },
      ],
    })

    // Extract the text content from the response
    const textContent = response.content.find((c) => c.type === 'text')
    if (!textContent || textContent.type !== 'text') {
      throw new Error('No text response from Claude')
    }

    // Parse the JSON response
    let extractedData
    try {
      // Try to extract JSON from the response (in case there's extra text)
      const jsonMatch = textContent.text.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        extractedData = JSON.parse(jsonMatch[0])
      } else {
        throw new Error('No JSON found in response')
      }
    } catch (parseError) {
      console.error('Failed to parse Claude response:', textContent.text)
      throw new Error('Failed to parse extraction response')
    }

    // Update the import record with extracted data
    const { error: updateError } = await serviceRole
      .from('imports')
      .update({
        extracted_data: extractedData,
        status: 'extracted',
      })
      .eq('id', importId)

    if (updateError) {
      throw new Error(`Failed to save extracted data: ${updateError.message}`)
    }

    return NextResponse.json({
      success: true,
      data: extractedData,
    })
  } catch (error) {
    console.error('Extraction error:', error)

    // Try to update status to failed if we have the importId
    try {
      const { importId } = await request.clone().json()
      if (importId) {
        const serviceRole = createServiceRoleClient()
        await serviceRole
          .from('imports')
          .update({ status: 'failed' })
          .eq('id', importId)
      }
    } catch {
      // Ignore cleanup errors
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Extraction failed' },
      { status: 500 }
    )
  }
}
