// A project's optional "updated" field is a plain YYYY-MM-DD date.
// Formatted in UTC so the day never shifts with the visitor's timezone.

const SHORT = new Intl.DateTimeFormat('en', { timeZone: 'UTC', month: 'short', year: 'numeric' })
const LONG = new Intl.DateTimeFormat('en', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' })

export function isDateString(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

// "Nov 2026" (card) or "November 27, 2026" (details). Use 'en-GB' above for day-first ("27 November 2026").
// Returns null when the field is missing or not a real date, so callers just render nothing.
export function formatUpdated(s, long = false) {
  if (!isDateString(s)) return null
  return (long ? LONG : SHORT).format(new Date(`${s}T00:00:00Z`))
}
