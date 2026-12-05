-- Personal referral invites + opt-in weekly leaderboard (additive only).
-- No existing columns altered or dropped. No new required signup fields.

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "inviteCode" VARCHAR(16);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "leaderboardOptIn" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS "User_inviteCode_key" ON "User"("inviteCode");
CREATE INDEX IF NOT EXISTS "User_leaderboardOptIn_idx" ON "User"("leaderboardOptIn");

CREATE TABLE IF NOT EXISTS "Invite" (
    "id" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "inviteeId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Invite_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Invite_inviteeId_key" ON "Invite"("inviteeId");
CREATE INDEX IF NOT EXISTS "Invite_inviterId_idx" ON "Invite"("inviterId");
CREATE INDEX IF NOT EXISTS "Invite_createdAt_idx" ON "Invite"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Invite_inviterId_fkey'
  ) THEN
    ALTER TABLE "Invite"
      ADD CONSTRAINT "Invite_inviterId_fkey"
      FOREIGN KEY ("inviterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Invite_inviteeId_fkey'
  ) THEN
    ALTER TABLE "Invite"
      ADD CONSTRAINT "Invite_inviteeId_fkey"
      FOREIGN KEY ("inviteeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
