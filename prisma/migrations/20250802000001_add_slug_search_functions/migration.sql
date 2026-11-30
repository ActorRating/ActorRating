-- Create search functions that depend on slug columns
-- This runs AFTER 20250802000000_add_actor_movie_slugs adds the slug columns
-- Ensures fresh databases get the same functions as production
-- ONLY creates functions if they don't exist (prod safety: never overwrites existing definitions)

-- Enable pg_trgm for similarity() function (idempotent)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create search_actors_similarity only if it doesn't exist
DO $$
BEGIN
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
END $$;

-- Create search_movies_similarity only if it doesn't exist
DO $$
BEGIN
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
END $$;
