import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { listBookings, type Booking } from '../../../lib/bookings-api'
import { getMyTrailRatings } from '../../../lib/trail-ratings-api'
import { pickTrekToRate } from '../lib/rate-trek'

// Asks a hiker to rate their latest completed trek. It is only a reminder, so
// it stays hidden when there is nothing to rate or loading fails.
export default function RateTrekCard() {
  const { user } = useAuth()
  const [booking, setBooking] = useState<Booking | null>(null)

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then((idToken) =>
        Promise.all([listBookings(idToken), getMyTrailRatings(idToken)]),
      )
      .then(([bookings, ratings]) => {
        if (isCurrent) setBooking(pickTrekToRate(bookings, ratings.items))
      })
      .catch(() => {})
    return () => {
      isCurrent = false
    }
  }, [user])

  if (!booking) return null

  return (
    <section
      aria-labelledby="rate-trek-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <h2 className="text-sm font-bold text-[#173a2e]" id="rate-trek-title">
        How was your trek?
      </h2>
      <p className="mt-3 text-sm leading-6 text-[#52675e]">
        Your stars and review help other hikers choose a trail.
      </p>
      <Link
        className="mt-3 inline-flex rounded-lg text-sm font-bold text-[#007e4f] hover:text-[#006b43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
        to={`/bookings/${booking.id}`}
      >
        Rate {booking.trail.name} →
      </Link>
    </section>
  )
}
