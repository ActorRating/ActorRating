-- Ensure missing Movie columns exist
-- This migration handles columns added via db push that never had migrations:
-- castIngestedAt, isFeaturette, posterUrl
DO $$
BEGIN
  -- Add castIngestedAt if missing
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
  
  -- Add isFeaturette if missing
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
    AND column_name = 'isFeaturette'
  ) THEN
    ALTER TABLE "Movie" ADD COLUMN "isFeaturette" BOOLEAN NOT NULL DEFAULT false;
  END IF;
  
  -- Add posterUrl if missing
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
    AND column_name = 'posterUrl'
  ) THEN
    ALTER TABLE "Movie" ADD COLUMN "posterUrl" TEXT;
  END IF;
END $$;
