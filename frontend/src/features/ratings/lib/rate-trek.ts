import type { Booking } from '../../../lib/bookings-api'

// Only a hiker who went on a completed trek can rate its trail. The server
// checks the same rule.
export function canRateTrek(booking: Booking) {
  return (
    booking.status === 'COMPLETED' &&
    !booking.participants.some(
      (person) =>
        person.kind === 'BOOKING_OWNER' && person.attendance === 'ABSENT',
    )
  )
}

// The hiker's latest completed trek on a trail they haven't rated yet.
export function pickTrekToRate(
  bookings: Booking[],
  ratings: { trailId: string }[],
): Booking | null {
  const rated = new Set(ratings.map((rating) => rating.trailId))
  const scheduleKey = (booking: Booking) =>
    `${booking.scheduledDate}T${booking.scheduledTime}`
  return bookings
    .filter((booking) => canRateTrek(booking) && !rated.has(booking.trail.id))
    .reduce<Booking | null>(
      (latest, booking) =>
        latest === null || scheduleKey(booking) > scheduleKey(latest)
          ? booking
          : latest,
      null,
    )
}
