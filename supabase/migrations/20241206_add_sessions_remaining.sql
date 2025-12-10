-- Add sessions_remaining column to clients table for package tracking
ALTER TABLE public.clients
ADD COLUMN IF NOT EXISTS sessions_remaining INTEGER DEFAULT NULL;

-- Add comment explaining the column
COMMENT ON COLUMN public.clients.sessions_remaining IS 'Number of sessions remaining in client package. NULL means unlimited/not tracked.';
