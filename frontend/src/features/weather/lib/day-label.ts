import { manilaTodayIso } from '../../booking/lib/booking-form'

const dayFormat = new Intl.DateTimeFormat('en-PH', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})

// "Today" or "Thu, Oct 29" for a YYYY-MM-DD forecast day.
export function dayLabel(date: string, today = manilaTodayIso()) {
  if (date === today) return 'Today'
  const [year, month, day] = date.split('-').map(Number)
  return dayFormat.format(new Date(year, month - 1, day))
}
