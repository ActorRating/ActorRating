-- Additive first-touch signup attribution fields (nullable; no backfill / no data rewrite).
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "signupReferralCode" VARCHAR(64);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "signupReferrerDomain" VARCHAR(253);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "signupAttributionCapturedAt" TIMESTAMP(3);
