/**
 * Dates in the clinic's local time, as plain `YYYY-MM-DD` strings.
 *
 * We never turn a clinic date into a `Date` in the browser's time zone: `new Date('2026-12-07')`
 * is midnight UTC, which is still 6 December in New York. Any maths happens in UTC, where a
 * date string means exactly that day.
 */
export const CLINIC_TIME_ZONE = 'Europe/Paris'

/** Today in the clinic, whatever the browser's time zone. `en-CA` formats as YYYY-MM-DD. */
export function clinicToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CLINIC_TIME_ZONE }).format(now)
}

function utcMidnight(date: string) {
  return new Date(`${date}T00:00:00Z`)
}

export function addDays(date: string, days: number): string {
  const d = utcMidnight(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** `count` days starting with `from`. */
export function nextDays(from: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addDays(from, i))
}

export function isSunday(date: string): boolean {
  return utcMidnight(date).getUTCDay() === 0
}

// timeZone: 'UTC' because utcMidnight() put the day at 00:00 UTC. Any other zone could show the day before.
const shortDay = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
const longDay = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

/** "Mon 7 Dec" */
export function formatShortDay(date: string): string {
  return shortDay.format(utcMidnight(date))
}

/** "Monday 7 December" */
export function formatLongDay(date: string): string {
  return longDay.format(utcMidnight(date))
}
