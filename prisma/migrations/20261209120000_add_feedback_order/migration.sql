-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "FeedbackOrderStatus" AS ENUM ('PENDING', 'PAID', 'REFUNDED', 'CANCELLED');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "FeedbackOrder" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "name" VARCHAR(200),
    "clipUrl" VARCHAR(2000) NOT NULL,
    "roleNotes" TEXT,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "status" "FeedbackOrderStatus" NOT NULL DEFAULT 'PENDING',
    "userId" TEXT,
    "checkoutSessionId" VARCHAR(200),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeedbackOrder_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FeedbackOrder_checkoutSessionId_key" ON "FeedbackOrder"("checkoutSessionId");
CREATE INDEX IF NOT EXISTS "FeedbackOrder_email_idx" ON "FeedbackOrder"("email");
CREATE INDEX IF NOT EXISTS "FeedbackOrder_status_idx" ON "FeedbackOrder"("status");
CREATE INDEX IF NOT EXISTS "FeedbackOrder_createdAt_idx" ON "FeedbackOrder"("createdAt");
CREATE INDEX IF NOT EXISTS "FeedbackOrder_userId_idx" ON "FeedbackOrder"("userId");

DO $$ BEGIN
  ALTER TABLE "FeedbackOrder" ADD CONSTRAINT "FeedbackOrder_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
