-- Create gyms table
CREATE TABLE IF NOT EXISTS public.gyms (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create index on owner_id for faster lookups
CREATE INDEX IF NOT EXISTS gyms_owner_id_idx ON public.gyms(owner_id);

-- Enable Row Level Security
ALTER TABLE public.gyms ENABLE ROW LEVEL SECURITY;

-- Create policies
-- Gym owners can view their own gym
CREATE POLICY "Gym owners can view their own gym"
  ON public.gyms
  FOR SELECT
  USING (auth.uid() = owner_id);

-- Gym owners can update their own gym
CREATE POLICY "Gym owners can update their own gym"
  ON public.gyms
  FOR UPDATE
  USING (auth.uid() = owner_id);

-- Authenticated users can create gyms
CREATE POLICY "Authenticated users can create gyms"
  ON public.gyms
  FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

-- Create a function to automatically update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for updated_at
CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.gyms
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
