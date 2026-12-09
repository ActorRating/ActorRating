/**
 * Client-safe Performance of the Week surface.
 * Server resolvers live in `./resolve` and must be imported from there so
 * Client Components never pull Prisma / DATABASE_URL into the browser bundle.
 */
export {
  PERFORMANCE_OF_THE_WEEK_PATH,
  PERFORMANCE_OF_THE_WEEK_TITLE,
  PERFORMANCE_OF_THE_WEEK_SECTION_TITLE,
} from "@/lib/performance-of-the-week/constants"
export {
  stableIndexFromWeekKey,
  isValidWeekStartKey,
  cacheTtlSecondsUntil,
} from "@/lib/performance-of-the-week/pick"
export type {
  PerformanceOfTheWeekPayload,
  PerformanceOfTheWeekSource,
} from "@/lib/performance-of-the-week/types"
