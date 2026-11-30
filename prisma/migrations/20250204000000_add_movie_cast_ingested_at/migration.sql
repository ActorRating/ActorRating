-- AlterTable (idempotent: only runs if Movie table exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
  ) THEN
    ALTER TABLE "Movie" ADD COLUMN IF NOT EXISTS "castIngestedAt" TIMESTAMP(3);
  END IF;
END $$;
