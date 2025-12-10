-- Complete imports table setup with correct RLS policies
-- Run this single script in Supabase SQL Editor

-- 1. Create imports table
CREATE TABLE IF NOT EXISTS public.imports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create indexes
CREATE INDEX IF NOT EXISTS imports_trainer_id_idx ON public.imports(trainer_id);
CREATE INDEX IF NOT EXISTS imports_status_idx ON public.imports(status);

-- 3. Enable RLS
ALTER TABLE public.imports ENABLE ROW LEVEL SECURITY;

-- 4. Add policy so trainers can see their own record in trainers table
-- (Required for the imports RLS subquery to work)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'trainers' AND policyname = 'Trainers can view own record'
  ) THEN
    CREATE POLICY "Trainers can view own record"
      ON public.trainers
      FOR SELECT
      USING (user_id = auth.uid());
  END IF;
END $$;

-- 5. Create imports RLS policies
CREATE POLICY "Trainers can view their own imports"
  ON public.imports
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.trainers
      WHERE trainers.id = imports.trainer_id
      AND trainers.user_id = auth.uid()
    )
  );

CREATE POLICY "Trainers can create their own imports"
  ON public.imports
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.trainers
      WHERE trainers.id = imports.trainer_id
      AND trainers.user_id = auth.uid()
    )
  );

CREATE POLICY "Trainers can update their own imports"
  ON public.imports
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.trainers
      WHERE trainers.id = imports.trainer_id
      AND trainers.user_id = auth.uid()
    )
  );
