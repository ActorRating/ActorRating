/** Public page + homepage section copy. */
export const PERFORMANCE_OF_THE_WEEK_PATH = "/performance-of-the-week"

export const PERFORMANCE_OF_THE_WEEK_TITLE = "Performance of the Week"

export const PERFORMANCE_OF_THE_WEEK_SECTION_TITLE = "This Week's Featured Performance"

/** How many top most-rated candidates to rotate across weeks when nothing is pinned. */
export const AUTO_PICK_CANDIDATE_POOL = 20

/** Prefer pairs that received signed-in ratings in this many recent days. */
export const AUTO_PICK_RECENT_DAYS = 180

/** Minimum signed-in ratings before a pair enters the auto-pick pool. */
export const AUTO_PICK_MIN_RATINGS = 3

/** Soft upper bound for cache TTL (seconds); actual TTL is capped by week end. */
export const POTW_CACHE_MAX_TTL_SECONDS = 7 * 24 * 60 * 60
