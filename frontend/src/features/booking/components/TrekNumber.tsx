import type { Booking } from '../../../lib/bookings-api'

// The completed trek's unique number; nothing until the trek is completed.
export default function TrekNumber({
  booking,
}: {
  booking: Pick<Booking, 'trekNumber'>
}) {
  if (!booking.trekNumber) return null
  return (
    <p className="mt-1 text-sm font-bold tabular-nums text-[#006b43]">
      Trek No. {booking.trekNumber}
    </p>
  )
}
