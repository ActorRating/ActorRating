-- GIN trigram indexes on LOWER(name) and LOWER(title) for similarity(lower(...), query) in search/suggestions
-- Avoids full table scans when using weighted score ranking with trigram threshold 0.15
-- Idempotent: only runs if tables exist
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') THEN
    CREATE INDEX IF NOT EXISTS "Actor_lower_name_gin_trgm" ON "Actor" USING gin (lower(name) gin_trgm_ops);
  END IF;
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') THEN
    CREATE INDEX IF NOT EXISTS "Movie_lower_title_gin_trgm" ON "Movie" USING gin (lower(title) gin_trgm_ops);
  END IF;
END $$;
