-- CreateTable
CREATE TABLE IF NOT EXISTS "PlusReservation" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(254) NOT NULL,
    "userId" TEXT,
    "sourcePath" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlusReservation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PlusReservation_email_key" ON "PlusReservation"("email");
CREATE INDEX IF NOT EXISTS "PlusReservation_createdAt_idx" ON "PlusReservation"("createdAt");
CREATE INDEX IF NOT EXISTS "PlusReservation_userId_idx" ON "PlusReservation"("userId");

DO $$ BEGIN
  ALTER TABLE "PlusReservation" ADD CONSTRAINT "PlusReservation_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null; END $$;
