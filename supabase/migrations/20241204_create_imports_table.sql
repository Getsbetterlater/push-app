-- Create imports table for tracking paper workout sheet uploads
CREATE TABLE IF NOT EXISTS public.imports (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  photo_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create index for faster lookups by trainer
CREATE INDEX IF NOT EXISTS imports_trainer_id_idx ON public.imports(trainer_id);
CREATE INDEX IF NOT EXISTS imports_status_idx ON public.imports(status);

-- Enable Row Level Security
ALTER TABLE public.imports ENABLE ROW LEVEL SECURITY;

-- Trainers can view their own imports
CREATE POLICY "Trainers can view their own imports"
  ON public.imports
  FOR SELECT
  USING (
    trainer_id IN (
      SELECT id FROM public.trainers WHERE user_id = auth.uid()
    )
  );

-- Trainers can create their own imports
CREATE POLICY "Trainers can create their own imports"
  ON public.imports
  FOR INSERT
  WITH CHECK (
    trainer_id IN (
      SELECT id FROM public.trainers WHERE user_id = auth.uid()
    )
  );

-- Trainers can update their own imports (for status changes)
CREATE POLICY "Trainers can update their own imports"
  ON public.imports
  FOR UPDATE
  USING (
    trainer_id IN (
      SELECT id FROM public.trainers WHERE user_id = auth.uid()
    )
  );
