-- Storage policies for workout-sheets bucket
-- Note: The bucket "workout-sheets" should already exist in Supabase Storage

-- Policy: Trainers can upload files to their own folder (trainer_id/*)
CREATE POLICY "Trainers can upload to their folder"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'workout-sheets' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.trainers WHERE user_id = auth.uid()
  )
);

-- Policy: Trainers can read their own files
CREATE POLICY "Trainers can read their own files"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'workout-sheets' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.trainers WHERE user_id = auth.uid()
  )
);

-- Policy: Trainers can delete their own files
CREATE POLICY "Trainers can delete their own files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'workout-sheets' AND
  (storage.foldername(name))[1] IN (
    SELECT id::text FROM public.trainers WHERE user_id = auth.uid()
  )
);
