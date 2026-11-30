-- AlterTable
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP(3);

-- Existing completed accounts: treat prior onboarding as terms acceptance
-- CONDITIONAL: onboardingCompleted was dropped in 20250911, so this only runs if column exists (production)
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'User'
    AND column_name = 'onboardingCompleted'
  ) THEN
    UPDATE "User"
    SET "termsAcceptedAt" = COALESCE("firstSeenAt", "createdAt")
    WHERE "onboardingCompleted" = true
      AND "termsAcceptedAt" IS NULL;
  END IF;
END $$;
