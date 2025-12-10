-- Add user_id column to trainers table to link to auth.users
ALTER TABLE public.trainers
ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS trainers_user_id_idx ON public.trainers(user_id);

-- Split name into first_name and last_name
ALTER TABLE public.trainers
ADD COLUMN IF NOT EXISTS first_name TEXT,
ADD COLUMN IF NOT EXISTS last_name TEXT;

-- Update existing data (if any) - split name field
UPDATE public.trainers
SET
  first_name = SPLIT_PART(name, ' ', 1),
  last_name = CASE
    WHEN ARRAY_LENGTH(STRING_TO_ARRAY(name, ' '), 1) > 1
    THEN SUBSTRING(name FROM LENGTH(SPLIT_PART(name, ' ', 1)) + 2)
    ELSE ''
  END
WHERE first_name IS NULL;

-- Make first_name and last_name required for new records
-- We'll handle this in the application layer for now

-- Email should be unique per gym (optional constraint)
-- CREATE UNIQUE INDEX trainers_gym_email_unique ON public.trainers(gym_id, email) WHERE email IS NOT NULL;
