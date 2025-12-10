-- Create trainers table
CREATE TABLE IF NOT EXISTS public.trainers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS trainers_gym_id_idx ON public.trainers(gym_id);
CREATE INDEX IF NOT EXISTS trainers_email_idx ON public.trainers(email);

-- Enable Row Level Security
ALTER TABLE public.trainers ENABLE ROW LEVEL SECURITY;

-- Create policies
-- Gym owners can view their gym's trainers
CREATE POLICY "Gym owners can view their trainers"
  ON public.trainers
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = trainers.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can insert trainers for their gym
CREATE POLICY "Gym owners can create trainers"
  ON public.trainers
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = trainers.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can update their gym's trainers
CREATE POLICY "Gym owners can update their trainers"
  ON public.trainers
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = trainers.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can delete their gym's trainers
CREATE POLICY "Gym owners can delete their trainers"
  ON public.trainers
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = trainers.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER set_trainers_updated_at
  BEFORE UPDATE ON public.trainers
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
