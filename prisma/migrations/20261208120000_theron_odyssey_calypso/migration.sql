-- Idempotent editorial correction: Charlize Theron in The Odyssey (2026)
-- was billed as Circe (TMDB); correct character is Calypso.
-- Safe to re-run: only updates rows that are not already Calypso.
-- Touches no other Performance rows.

UPDATE "Performance" AS p
SET
  "character" = 'Calypso',
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Actor" AS a, "Movie" AS m
WHERE p."actorId" = a.id
  AND p."movieId" = m.id
  AND a.slug = 'charlize-theron'
  AND m.slug = 'the-odyssey-2026'
  AND p."character" IS DISTINCT FROM 'Calypso';
