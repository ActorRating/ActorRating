-- CONDITIONAL: WaitlistEntry is created in 20261101130000 (later migration)
-- This migration only runs if WaitlistEntry exists (production), skips on fresh databases
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name = 'WaitlistEntry'
  ) THEN
    -- AlterTable
    ALTER TABLE "WaitlistEntry" ADD COLUMN IF NOT EXISTS "inviteEmailScheduledFor" TIMESTAMP(3);
    ALTER TABLE "WaitlistEntry" ADD COLUMN IF NOT EXISTS "inviteEmailSentAt" TIMESTAMP(3);

    -- CreateIndex
    CREATE INDEX IF NOT EXISTS "WaitlistEntry_inviteEmailScheduledFor_inviteEmailSentAt_idx" 
      ON "WaitlistEntry"("inviteEmailScheduledFor", "inviteEmailSentAt");
  END IF;
END $$;
