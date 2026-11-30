-- Ensure missing Movie and User columns exist
-- This migration handles columns added via db push or dropped then re-added:
-- Movie: castIngestedAt, isFeaturette, posterUrl
-- User: onboardingCompleted (dropped in 20250911, but exists in schema.prisma)
DO $$
BEGIN
  -- Add Movie.castIngestedAt if missing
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
  
  -- Add Movie.isFeaturette if missing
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
  
  -- Add Movie.posterUrl if missing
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
  
  -- Add User.onboardingCompleted if missing (dropped in 20250911 but in schema)
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'User'
  ) AND NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'User'
    AND column_name = 'onboardingCompleted'
  ) THEN
    ALTER TABLE "User" ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false;
  END IF;
END $$;
