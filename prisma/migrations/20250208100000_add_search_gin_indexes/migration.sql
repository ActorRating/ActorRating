-- GIN trigram indexes for fast autocomplete and similarity search on Actor.name and Movie.title
-- Requires pg_trgm (already enabled in 20250802131951_add_search_extensions)
-- Idempotent: only runs if tables exist
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') THEN
    CREATE INDEX IF NOT EXISTS "Actor_name_gin_trgm" ON "Actor" USING gin (name gin_trgm_ops);
  END IF;
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') THEN
    CREATE INDEX IF NOT EXISTS "Movie_title_gin_trgm" ON "Movie" USING gin (title gin_trgm_ops);
  END IF;
END $$;
