-- Search suggestions performance: pg_trgm + GIN/btree indexes.
-- Verify with: EXPLAIN ANALYZE SELECT ... FROM "Actor" WHERE lower(name) LIKE 'query%' LIMIT 50;
-- Goal: Index Scan (no Seq Scan), execution time < 100ms.
-- Idempotent: only runs if tables exist
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') THEN
    -- GIN trigram indexes for fast similarity() and LIKE %term% (uses gin_trgm_ops from pg_trgm)
    CREATE INDEX IF NOT EXISTS "Actor_name_trgm_idx" ON "Actor" USING GIN (name gin_trgm_ops);
    -- GIN on lower() for similarity(lower(name), query) and prefix lower(name) LIKE 'query%'
    CREATE INDEX IF NOT EXISTS "Actor_lower_name_gin_trgm" ON "Actor" USING GIN (lower(name) gin_trgm_ops);
    -- Btree for exact/prefix lookups (name)
    CREATE INDEX IF NOT EXISTS "Actor_name_idx" ON "Actor" (name);
    -- Btree on lower() for fast prefix: WHERE lower(name) LIKE 'query%'
    CREATE INDEX IF NOT EXISTS "Actor_lower_name_btree" ON "Actor" (lower(name));
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') THEN
    -- GIN trigram indexes for fast similarity() and LIKE %term% (uses gin_trgm_ops from pg_trgm)
    CREATE INDEX IF NOT EXISTS "Movie_title_trgm_idx" ON "Movie" USING GIN (title gin_trgm_ops);
    -- GIN on lower() for similarity(lower(name), query) and prefix lower(title) LIKE 'query%'
    CREATE INDEX IF NOT EXISTS "Movie_lower_title_gin_trgm" ON "Movie" USING GIN (lower(title) gin_trgm_ops);
    -- Btree for exact/prefix lookups (title)
    CREATE INDEX IF NOT EXISTS "Movie_title_idx" ON "Movie" (title);
    -- Btree on lower() for fast prefix: WHERE lower(title) LIKE 'query%'
    CREATE INDEX IF NOT EXISTS "Movie_lower_title_btree" ON "Movie" (lower(title));
  END IF;
END $$;
