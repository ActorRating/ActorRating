-- Ensure missing Movie columns exist
-- This migration handles:
-- 1. castIngestedAt: from 20250204000000 that ran before Movie table was created
-- 2. isFeaturette: added via db push, never had a migration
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
END $$;
