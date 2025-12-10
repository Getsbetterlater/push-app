-- Fix RLS policies for trainers and imports tables

-- Problem: The imports table RLS policy does a subquery on trainers table,
-- but trainers can't see their own record in the trainers table (only gym owners can).
-- This causes the imports INSERT to fail.

-- Solution: Allow trainers to see their own record in the trainers table

-- Add policy: Trainers can view their own trainer record
CREATE POLICY "Trainers can view own record"
  ON public.trainers
  FOR SELECT
  USING (user_id = auth.uid());

-- Drop and recreate imports policies with simpler logic
DROP POLICY IF EXISTS "Trainers can view their own imports" ON public.imports;
DROP POLICY IF EXISTS "Trainers can create their own imports" ON public.imports;
DROP POLICY IF EXISTS "Trainers can update their own imports" ON public.imports;

-- Recreate with EXISTS for better performance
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
