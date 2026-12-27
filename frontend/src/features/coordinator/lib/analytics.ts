import type { CoordinatorAnalytics } from '../../../lib/analytics-api'
import type { BookingStatus } from '../../../lib/bookings-api'

export type DateRange = { from: string; to: string }
export type RangePreset =
  'this-month' | 'last-3-months' | 'last-6-months' | 'this-year'

export const rangePresets: { id: RangePreset; label: string }[] = [
  { id: 'this-month', label: 'This month' },
  { id: 'last-3-months', label: 'Last 3 months' },
  { id: 'last-6-months', label: 'Last 6 months' },
  { id: 'this-year', label: 'This year' },
]

// The server accepts at most this many days.
export const MAX_RANGE_DAYS = 366

const firstOfMonth = (year: number, monthIndex: number) => {
  const date = new Date(Date.UTC(year, monthIndex, 1))
  return date.toISOString().slice(0, 10)
}

// Ranges end today (an Asia/Manila "YYYY-MM-DD"), like the server's default.
export function presetRange(preset: RangePreset, today: string): DateRange {
  const [year, month] = today.split('-').map(Number)
  const monthsBack = {
    'this-month': 0,
    'last-3-months': 2,
    'last-6-months': 5,
    'this-year': month - 1,
  }[preset]
  return { from: firstOfMonth(year, month - 1 - monthsBack), to: today }
}

// Returns why the range can't be used, or null when it is fine.
export function rangeProblem({ from, to }: DateRange): string | null {
  if (!from || !to) return 'Choose both a start and an end date.'
  if (from > to) return 'The start date must be on or before the end date.'
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
  if (days > MAX_RANGE_DAYS) return 'Choose a range of one year or less.'
  return null
}

const isDate = (value: string | null): value is string =>
  value !== null &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value))

// The range in the page's URL, or the last six months when it is missing or
// unusable. Keeping it in the URL carries it to a report and back.
export function rangeFromParams(
  params: URLSearchParams,
  today: string,
): DateRange {
  const from = params.get('from')
  const to = params.get('to')
  if (isDate(from) && isDate(to) && !rangeProblem({ from, to }))
    return { from, to }
  return presetRange('last-6-months', today)
}

// The analytics page shows one of these at a time, so it fits the screen
// without scrolling.
export const analyticsPages = [
  'Overview',
  'Visitors and trails',
  'Guide activity',
  'Safety',
  'Booked value',
  'Trail ratings',
]

// The page number in the URL (from 1), or the first page when it is missing or
// unusable.
export function pageFromParams(params: URLSearchParams) {
  const page = Number(params.get('page'))
  return Number.isInteger(page) && page >= 1 && page <= analyticsPages.length
    ? page
    : 1
}

// One page of a list, with the positions ("7–12 of 14") it covers.
export function pageOf<T>(items: T[], requested: number, size: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const page = Math.min(requested, pageCount)
  const start = (page - 1) * size
  const shown = items.slice(start, start + size)
  return {
    items: shown,
    page,
    pageCount,
    first: start + 1,
    last: start + shown.length,
  }
}

const monthFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

// "2026-10" → "Oct 2026".
export function monthLabel(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return monthFormat.format(new Date(Date.UTC(year, monthNumber - 1, 1)))
}

export function formatPeso(amount: number) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    maximumFractionDigits: 0,
  }).format(amount)
}

// "45 min", "2 h 5 min", or "—" when there is no data.
export function formatMinutes(minutes: number | null) {
  if (minutes === null) return '—'
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours} h ${rest} min` : `${hours} h`
}

// Categorical colours for trails, in a fixed order that passed the dataviz
// colour-blind checks. A trail keeps its colour by its position in the
// server's (stable, by-name) list, never by rank.
// Eight is the most that stay tellable apart, so a ninth trail is grey.
export const trailColors = [
  '#2a78d6',
  '#eb6834',
  '#1baf7a',
  '#4a3aa7',
  '#f2a600',
  '#008a17',
  '#ee7fac',
  '#b3261e',
]
export const singleSeriesColor = '#477a69'

export function trailColor(index: number) {
  return trailColors[index] ?? '#8a9a92'
}

// One row per month for the stacked visitors chart: { label, [trailId]: n }.
export function visitorRows(analytics: CoordinatorAnalytics) {
  return analytics.visitors.byMonth.map(({ month, byTrail }) => ({
    label: monthLabel(month),
    ...byTrail,
  }))
}

export function bookedValueRows(analytics: CoordinatorAnalytics) {
  return analytics.bookedValue.byMonth.map(({ month, amount }) => ({
    label: monthLabel(month),
    amount,
  }))
}

export const bookingStatusOrder: { status: BookingStatus; label: string }[] = [
  { status: 'PENDING_CONFIRMATION', label: 'Awaiting confirmation' },
  { status: 'CONFIRMED', label: 'Confirmed' },
  { status: 'CHECKED_IN', label: 'Checked in, waiting for guide' },
  { status: 'GUIDE_ASSIGNED', label: 'Guide assigned' },
  { status: 'IN_PROGRESS', label: 'On the trail' },
  { status: 'COMPLETED', label: 'Completed' },
  { status: 'CANCELLED', label: 'Cancelled by hiker' },
]
