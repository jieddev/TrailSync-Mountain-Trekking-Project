import type {
  TrailClosure,
  TrailRestrictionType,
} from '../../../lib/trail-restrictions-api'

export const closureTypeLabels: Record<TrailRestrictionType, string> = {
  WEATHER: 'Bad weather',
  MAINTENANCE: 'Trail maintenance',
  OTHER: 'Other',
}

// "closed for maintenance", "closed for bad weather", or just "closed" when
// only the written reason says why.
export function closedPhrase({ type }: Pick<TrailClosure, 'type'>) {
  if (type === 'MAINTENANCE') return 'closed for maintenance'
  if (type === 'WEATHER') return 'closed for bad weather'
  return 'closed'
}

const dayCount = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`

// Days from one "YYYY-MM-DD" to another, both included.
const inclusiveDays = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1

// How long a closure lasts, plus what is left once it is under way:
// "5 days", "5 days, 2 days left", "5 days, last day today".
export function closureDuration(
  { startDate, endDate }: Pick<TrailClosure, 'startDate' | 'endDate'>,
  today: string,
) {
  const total = dayCount(inclusiveDays(startDate, endDate))
  if (today <= startDate || today > endDate) return total
  if (today === endDate) return `${total}, last day today`
  return `${total}, ${dayCount(inclusiveDays(today, endDate))} left`
}
