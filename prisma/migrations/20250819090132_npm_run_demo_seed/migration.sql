-- AlterTable
ALTER TABLE "public"."ServerEvent" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."ShareClick" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."ShareImage" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- AlterTable
ALTER TABLE "public"."ShortLink" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMP(3);

-- CreateIndex (idempotent: may already exist from earlier ensure migrations)
CREATE INDEX IF NOT EXISTS "Actor_name_idx" ON "public"."Actor"("name");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Movie_title_idx" ON "public"."Movie"("title");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Performance_actorId_idx" ON "public"."Performance"("actorId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Performance_movieId_idx" ON "public"."Performance"("movieId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Performance_actorId_movieId_idx" ON "public"."Performance"("actorId", "movieId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Rating_actorId_idx" ON "public"."Rating"("actorId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Rating_movieId_idx" ON "public"."Rating"("movieId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Rating_actorId_movieId_idx" ON "public"."Rating"("actorId", "movieId");
