-- Ensure all search-related indexes and functions exist
-- This handles the case where migrations 20250208, 20250221, 20250223, 20250225 
-- ran before the Movie/Actor tables were created (migration ordering issue on fresh databases)

-- Extension first
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- GIN trigram indexes from 20250208100000_add_search_gin_indexes
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') 
     AND NOT EXISTS (SELECT FROM pg_indexes WHERE indexname = 'Actor_name_gin_trgm') THEN
    CREATE INDEX "Actor_name_gin_trgm" ON "Actor" USING gin (name gin_trgm_ops);
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') 
     AND NOT EXISTS (SELECT FROM pg_indexes WHERE indexname = 'Movie_title_gin_trgm') THEN
    CREATE INDEX "Movie_title_gin_trgm" ON "Movie" USING gin (title gin_trgm_ops);
  END IF;
END $$;

-- GIN lower() indexes from 20250221100000_add_search_lower_gin_indexes
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') 
     AND NOT EXISTS (SELECT FROM pg_indexes WHERE indexname = 'Actor_lower_name_gin_trgm') THEN
    CREATE INDEX "Actor_lower_name_gin_trgm" ON "Actor" USING gin (lower(name) gin_trgm_ops);
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') 
     AND NOT EXISTS (SELECT FROM pg_indexes WHERE indexname = 'Movie_lower_title_gin_trgm') THEN
    CREATE INDEX "Movie_lower_title_gin_trgm" ON "Movie" USING gin (lower(title) gin_trgm_ops);
  END IF;
END $$;

-- All indexes from 20250223100000_search_suggestions_indexes
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Actor') THEN
    CREATE INDEX IF NOT EXISTS "Actor_name_trgm_idx" ON "Actor" USING GIN (name gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS "Actor_lower_name_gin_trgm" ON "Actor" USING GIN (lower(name) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS "Actor_name_idx" ON "Actor" (name);
    CREATE INDEX IF NOT EXISTS "Actor_lower_name_btree" ON "Actor" (lower(name));
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Movie') THEN
    CREATE INDEX IF NOT EXISTS "Movie_title_trgm_idx" ON "Movie" USING GIN (title gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS "Movie_lower_title_gin_trgm" ON "Movie" USING GIN (lower(title) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS "Movie_title_idx" ON "Movie" (title);
    CREATE INDEX IF NOT EXISTS "Movie_lower_title_btree" ON "Movie" (lower(title));
  END IF;
END $$;

-- RPCs from 20250225100000_add_suggestions_similarity_rpc
-- Only create if slug columns exist AND functions don't exist (prod safety: never overwrite)
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Actor'
    AND column_name = 'slug'
  ) AND EXISTS (
    SELECT FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'Movie'
    AND column_name = 'slug'
  ) THEN
    -- Create search_actors_similarity only if it doesn't exist
    IF to_regprocedure('search_actors_similarity(text)') IS NULL THEN
      CREATE FUNCTION search_actors_similarity(term text)
      RETURNS TABLE(id text, name text, slug text)
      LANGUAGE sql
      STABLE
      AS $func$
        SELECT a.id::text, a.name, a.slug
        FROM "Actor" a
        WHERE similarity(lower(a.name), term) > 0.15
        ORDER BY similarity(lower(a.name), term) DESC
        LIMIT 5;
      $func$;
    END IF;

    -- Create search_movies_similarity only if it doesn't exist
    IF to_regprocedure('search_movies_similarity(text)') IS NULL THEN
      CREATE FUNCTION search_movies_similarity(term text)
      RETURNS TABLE(id text, title text, slug text, year integer)
      LANGUAGE sql
      STABLE
      AS $func$
        SELECT m.id::text, m.title, m.slug, m.year
        FROM "Movie" m
        WHERE similarity(lower(m.title), term) > 0.15
        ORDER BY similarity(lower(m.title), term) DESC
        LIMIT 5;
      $func$;
    END IF;
  END IF;
END $$;
