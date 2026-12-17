import { Link } from 'react-router-dom'

import type { Trail } from '../../../lib/trails-api'

type BookTrailLinkProps = {
  trail: Pick<Trail, 'id' | 'guidesOnDuty'>
  className: string
}

const disabledClass =
  'cursor-not-allowed bg-[#c8d7cf]! text-[#52675e]! hover:bg-[#c8d7cf]!'

// "Book this trail", greyed out while no guide is on duty: the server refuses
// new bookings then (NO_GUIDES_ON_DUTY).
export default function BookTrailLink({
  trail,
  className,
}: BookTrailLinkProps) {
  if (!trail.guidesOnDuty) {
    return (
      <span
        aria-disabled="true"
        className={`${className} ${disabledClass}`}
        title="No guides are on duty right now"
      >
        Booking unavailable
      </span>
    )
  }
  return (
    <Link
      className={className}
      to={`/bookings/new?trailId=${encodeURIComponent(trail.id)}`}
    >
      Book this trail
    </Link>
  )
}
