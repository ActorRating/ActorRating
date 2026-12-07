-- Post-signup "Rate 3 performances" onboarding completion/skip timestamp.
-- Additive only: nullable column. Existing users keep NULL and are excluded
-- from the flow by createdAt launch cutoff in application code (no data rewrite).

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "ratingOnboardingCompletedAt" TIMESTAMP(3);
