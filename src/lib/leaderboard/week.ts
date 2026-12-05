import { LEADERBOARD_TIMEZONE } from "@/lib/leaderboard/constants"

export type WeekBounds = {
  /** Inclusive start: Monday 00:00:00.000 in Europe/Istanbul. */
  start: Date
  /** Inclusive end: Sunday 23:59:59.999 in Europe/Istanbul. */
  end: Date
  /** Istanbul calendar date of the Monday (YYYY-MM-DD). */
  weekStartKey: string
}

type ZonedParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: string
}

const weekdayToOffsetFromMonday: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date)

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: get("weekday"),
  }
}

/**
 * Convert a civil date/time in `timeZone` to a UTC Date.
 * Uses a single correction pass against Intl (handles DST).
 */
export function zonedCivilToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second, ms)
  const asLocal = getZonedParts(new Date(utcGuess), timeZone)
  const desiredAsUtc = Date.UTC(year, month - 1, day, hour, minute, second, ms)
  const actualAsUtc = Date.UTC(
    asLocal.year,
    asLocal.month - 1,
    asLocal.day,
    asLocal.hour,
    asLocal.minute,
    asLocal.second,
    ms,
  )
  return new Date(utcGuess + (desiredAsUtc - actualAsUtc))
}

function addCalendarDays(year: number, month: number, day: number, delta: number) {
  const base = new Date(Date.UTC(year, month - 1, day))
  base.setUTCDate(base.getUTCDate() + delta)
  return {
    year: base.getUTCFullYear(),
    month: base.getUTCMonth() + 1,
    day: base.getUTCDate(),
  }
}

function pad2(n: number) {
  return String(n).padStart(2, "0")
}

/**
 * Mon 00:00:00.000 – Sun 23:59:59.999 in Europe/Istanbul for the week containing `now`.
 */
export function getIstanbulWeekBounds(
  now: Date = new Date(),
  timeZone: string = LEADERBOARD_TIMEZONE,
): WeekBounds {
  const local = getZonedParts(now, timeZone)
  const offset = weekdayToOffsetFromMonday[local.weekday]
  if (offset == null) {
    throw new Error(`Unexpected weekday: ${local.weekday}`)
  }
  const monday = addCalendarDays(local.year, local.month, local.day, -offset)
  const sunday = addCalendarDays(monday.year, monday.month, monday.day, 6)

  const start = zonedCivilToUtc(
    monday.year,
    monday.month,
    monday.day,
    0,
    0,
    0,
    0,
    timeZone,
  )
  const end = zonedCivilToUtc(
    sunday.year,
    sunday.month,
    sunday.day,
    23,
    59,
    59,
    999,
    timeZone,
  )

  return {
    start,
    end,
    weekStartKey: `${monday.year}-${pad2(monday.month)}-${pad2(monday.day)}`,
  }
}

/** Previous Mon–Sun week relative to `now`. */
export function getPreviousIstanbulWeekBounds(
  now: Date = new Date(),
  timeZone: string = LEADERBOARD_TIMEZONE,
): WeekBounds {
  const current = getIstanbulWeekBounds(now, timeZone)
  // One millisecond before current week start is still in the previous week.
  return getIstanbulWeekBounds(new Date(current.start.getTime() - 1), timeZone)
}

/** True if `date` falls inside [start, end] inclusive. */
export function isWithinWeek(date: Date, week: WeekBounds): boolean {
  const t = date.getTime()
  return t >= week.start.getTime() && t <= week.end.getTime()
}
