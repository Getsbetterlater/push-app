-- Add client_id column to imports table
ALTER TABLE public.imports
ADD COLUMN client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE;

-- Create index for faster lookups by client
CREATE INDEX IF NOT EXISTS imports_client_id_idx ON public.imports(client_id);
