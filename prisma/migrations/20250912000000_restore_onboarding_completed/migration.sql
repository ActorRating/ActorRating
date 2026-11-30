-- Restore User.onboardingCompleted column
-- Added by 20250804104301_add_auth_fields
-- Dropped by 20250911155140_add_character_to_performance 
-- But still exists in schema.prisma, so we restore it here
DO $$
BEGIN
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
