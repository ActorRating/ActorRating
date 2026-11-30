-- RPCs for Edge suggestions API: trigram similarity search (used when prefix returns < 5).
-- Requires pg_trgm (already enabled in add_search_extensions).
-- Idempotent: only runs if tables AND slug columns exist (slug may be added later via migrations)
-- PROD SAFETY: Never overwrites existing functions, only creates if missing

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
