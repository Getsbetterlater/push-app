-- Create sessions table for workout sessions
CREATE TABLE IF NOT EXISTS public.sessions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  trainer_id UUID NOT NULL REFERENCES public.trainers(id) ON DELETE CASCADE,
  import_id UUID REFERENCES public.imports(id) ON DELETE SET NULL,
  date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create exercises table
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create sets table
CREATE TABLE IF NOT EXISTS public.sets (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exercise_id UUID NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  set_number INTEGER NOT NULL,
  weight TEXT,
  reps TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create indexes
CREATE INDEX IF NOT EXISTS sessions_client_id_idx ON public.sessions(client_id);
CREATE INDEX IF NOT EXISTS sessions_trainer_id_idx ON public.sessions(trainer_id);
CREATE INDEX IF NOT EXISTS sessions_date_idx ON public.sessions(date);
CREATE INDEX IF NOT EXISTS exercises_session_id_idx ON public.exercises(session_id);
CREATE INDEX IF NOT EXISTS sets_exercise_id_idx ON public.sets(exercise_id);

-- Enable RLS
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sets ENABLE ROW LEVEL SECURITY;

-- Sessions policies (trainers can manage their own sessions)
CREATE POLICY "Trainers can view their sessions"
  ON public.sessions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.trainers
    WHERE trainers.id = sessions.trainer_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can create sessions"
  ON public.sessions FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.trainers
    WHERE trainers.id = sessions.trainer_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can update their sessions"
  ON public.sessions FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.trainers
    WHERE trainers.id = sessions.trainer_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can delete their sessions"
  ON public.sessions FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.trainers
    WHERE trainers.id = sessions.trainer_id
    AND trainers.user_id = auth.uid()
  ));

-- Exercises policies (inherit from session ownership)
CREATE POLICY "Trainers can view exercises"
  ON public.exercises FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.sessions
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE sessions.id = exercises.session_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can create exercises"
  ON public.exercises FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sessions
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE sessions.id = exercises.session_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can update exercises"
  ON public.exercises FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.sessions
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE sessions.id = exercises.session_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can delete exercises"
  ON public.exercises FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.sessions
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE sessions.id = exercises.session_id
    AND trainers.user_id = auth.uid()
  ));

-- Sets policies (inherit from exercise/session ownership)
CREATE POLICY "Trainers can view sets"
  ON public.sets FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.exercises
    JOIN public.sessions ON sessions.id = exercises.session_id
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE exercises.id = sets.exercise_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can create sets"
  ON public.sets FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.exercises
    JOIN public.sessions ON sessions.id = exercises.session_id
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE exercises.id = sets.exercise_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can update sets"
  ON public.sets FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.exercises
    JOIN public.sessions ON sessions.id = exercises.session_id
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE exercises.id = sets.exercise_id
    AND trainers.user_id = auth.uid()
  ));

CREATE POLICY "Trainers can delete sets"
  ON public.sets FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.exercises
    JOIN public.sessions ON sessions.id = exercises.session_id
    JOIN public.trainers ON trainers.id = sessions.trainer_id
    WHERE exercises.id = sets.exercise_id
    AND trainers.user_id = auth.uid()
  ));
