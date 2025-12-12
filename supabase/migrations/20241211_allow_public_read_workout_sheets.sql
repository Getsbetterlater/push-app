-- Allow public read access to workout-sheets bucket
-- This allows images to be displayed without authentication
CREATE POLICY "Public can view workout sheets"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'workout-sheets');
