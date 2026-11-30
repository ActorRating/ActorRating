-- Add slug columns to Actor and Movie tables for SEO-friendly URLs
-- These were added to production via db push on Dec 8, 2025 (commit 9f57436c)
-- This migration makes them part of the official migration history

-- Add slug to Actor
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Actor'
    AND column_name = 'slug'
  ) THEN
    ALTER TABLE "Actor" ADD COLUMN "slug" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "Actor_slug_key" ON "Actor"("slug");
    CREATE INDEX IF NOT EXISTS "Actor_slug_idx" ON "Actor"("slug");
  END IF;
END $$;

-- Add slug to Movie
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
    AND column_name = 'slug'
  ) THEN
    ALTER TABLE "Movie" ADD COLUMN "slug" TEXT;
    CREATE UNIQUE INDEX IF NOT EXISTS "Movie_slug_key" ON "Movie"("slug");
    CREATE INDEX IF NOT EXISTS "Movie_slug_idx" ON "Movie"("slug");
  END IF;
END $$;
