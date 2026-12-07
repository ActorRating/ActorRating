-- Additive: Performance of the Week admin pins (Mon–Sun Europe/Istanbul).
-- No existing columns altered or dropped.

CREATE TABLE IF NOT EXISTS "PerformanceOfTheWeekPin" (
    "id" TEXT NOT NULL,
    "weekStartKey" VARCHAR(10) NOT NULL,
    "performanceId" TEXT NOT NULL,
    "note" VARCHAR(280),
    "pinnedByEmail" VARCHAR(320),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PerformanceOfTheWeekPin_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PerformanceOfTheWeekPin_weekStartKey_key"
  ON "PerformanceOfTheWeekPin"("weekStartKey");

CREATE INDEX IF NOT EXISTS "PerformanceOfTheWeekPin_performanceId_idx"
  ON "PerformanceOfTheWeekPin"("performanceId");

CREATE INDEX IF NOT EXISTS "PerformanceOfTheWeekPin_weekStartKey_idx"
  ON "PerformanceOfTheWeekPin"("weekStartKey");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'PerformanceOfTheWeekPin_performanceId_fkey'
  ) THEN
    ALTER TABLE "PerformanceOfTheWeekPin"
      ADD CONSTRAINT "PerformanceOfTheWeekPin_performanceId_fkey"
      FOREIGN KEY ("performanceId") REFERENCES "Performance"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
