-- Create search functions that depend on slug columns
-- This runs AFTER 20250802000000_add_actor_movie_slugs adds the slug columns
-- Ensures fresh databases get the same functions as production

CREATE OR REPLACE FUNCTION search_actors_similarity(term text)
RETURNS TABLE(id text, name text, slug text)
LANGUAGE sql
STABLE
AS $$
  SELECT a.id::text, a.name, a.slug
  FROM "Actor" a
  WHERE similarity(lower(a.name), term) > 0.15
  ORDER BY similarity(lower(a.name), term) DESC
  LIMIT 5;
$$;

CREATE OR REPLACE FUNCTION search_movies_similarity(term text)
RETURNS TABLE(id text, title text, slug text, year integer)
LANGUAGE sql
STABLE
AS $$
  SELECT m.id::text, m.title, m.slug, m.year
  FROM "Movie" m
  WHERE similarity(lower(m.title), term) > 0.15
  ORDER BY similarity(lower(m.title), term) DESC
  LIMIT 5;
$$;
