/**
 * Runs before React hydration (Next.js ≥15.3).
 * Keep this synchronous — async imports are not awaited before hydrate.
 */
import "@/lib/mql-polyfill"
