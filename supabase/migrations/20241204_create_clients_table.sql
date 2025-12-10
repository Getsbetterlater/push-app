-- Create clients table
CREATE TABLE IF NOT EXISTS public.clients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  gym_id UUID NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  trainer_id UUID REFERENCES public.trainers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS clients_gym_id_idx ON public.clients(gym_id);
CREATE INDEX IF NOT EXISTS clients_trainer_id_idx ON public.clients(trainer_id);
CREATE INDEX IF NOT EXISTS clients_email_idx ON public.clients(email);

-- Enable Row Level Security
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- Create policies
-- Gym owners can view their gym's clients
CREATE POLICY "Gym owners can view their clients"
  ON public.clients
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = clients.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can insert clients for their gym
CREATE POLICY "Gym owners can create clients"
  ON public.clients
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = clients.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can update their gym's clients
CREATE POLICY "Gym owners can update their clients"
  ON public.clients
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = clients.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Gym owners can delete their gym's clients
CREATE POLICY "Gym owners can delete their clients"
  ON public.clients
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.gyms
      WHERE gyms.id = clients.gym_id
      AND gyms.owner_id = auth.uid()
    )
  );

-- Create trigger for updated_at
CREATE TRIGGER set_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
