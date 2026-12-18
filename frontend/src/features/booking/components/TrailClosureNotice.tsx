import type { TrailClosure } from '../../../lib/trail-restrictions-api'
import { formatDateRange, manilaTodayIso } from '../lib/booking-form'
import { closedPhrase, closureDuration } from '../lib/trail-closure'
import Alert from './Alert'

type TrailClosureNoticeProps = {
  closures: TrailClosure[]
  className?: string
}

// Lists a trail's current and upcoming closures: why, when, and for how long.
export default function TrailClosureNotice({
  closures,
  className,
}: TrailClosureNoticeProps) {
  if (!closures.length) return null
  const today = manilaTodayIso()
  const active = closures.find((closure) => closure.status === 'ACTIVE')
  return (
    <Alert
      className={className}
      title={active ? `Today: ${closedPhrase(active)}` : 'Upcoming closure'}
      tone={active ? 'danger' : 'warning'}
    >
      <ul>
        {closures.map((closure) => (
          <li key={closure.id}>
            <span className="font-semibold">
              {formatDateRange(closure.startDate, closure.endDate)} (
              {closureDuration(closure, today)}):
            </span>{' '}
            {closure.type === 'MAINTENANCE' && 'Trail maintenance. '}
            {closure.reason}
          </li>
        ))}
      </ul>
    </Alert>
  )
}
