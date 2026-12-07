export const revalidate = 60;

/**
 * Shared layout for /movies/[slug] and nested routes (e.g. best-performances).
 * Movie SEO metadata lives on the movie page only so non-hub
 * /best-performances 404s do not inherit a movie-page canonical.
 */
export default function MovieLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
