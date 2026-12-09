/**
 * Legacy bulk actor/movie sitemap shards (actors-1..N.xml, movies-1..N.xml).
 *
 * Historically written by generate-sitemaps and still registered in GSC (~48k
 * URLs), but no longer listed in /sitemap.xml. Serving them wastes crawl budget.
 * Stop writing them and return HTTP 410 Gone for those paths.
 */

/** True for filenames like actors-1.xml / movies-12.xml (not performances-*). */
export function isLegacyActorMovieSitemapShard(filename: string): boolean {
  return /^(actors|movies)-\d+\.xml$/i.test(filename.trim())
}

/** Pathname form: /sitemaps/actors-1.xml */
export function isLegacyActorMovieSitemapPath(pathname: string): boolean {
  const p = pathname.trim()
  return /^\/sitemaps\/(actors|movies)-\d+\.xml$/i.test(p)
}
