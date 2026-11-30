-- Ensure castIngestedAt column exists on Movie table
-- This migration handles the case where 20250204000000_add_movie_cast_ingested_at 
-- ran before the Movie table was created (migration ordering issue on fresh databases)
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
    AND column_name = 'castIngestedAt'
  ) THEN
    ALTER TABLE "Movie" ADD COLUMN "castIngestedAt" TIMESTAMP(3);
  END IF;
END $$;
