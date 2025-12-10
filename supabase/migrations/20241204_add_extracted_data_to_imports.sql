-- Add extracted_data column to imports table for storing parsed workout data
ALTER TABLE public.imports
ADD COLUMN IF NOT EXISTS extracted_data JSONB;

-- Update status check constraint to include new statuses
ALTER TABLE public.imports
DROP CONSTRAINT IF EXISTS imports_status_check;

ALTER TABLE public.imports
ADD CONSTRAINT imports_status_check
CHECK (status IN ('pending', 'processing', 'extracted', 'reviewed', 'completed', 'failed'));
