import { useState } from 'react'

import { useAuth } from '../../../app/AuthContext'
import { ApiError } from '../../../lib/api'
import { cancelBooking, type Booking } from '../../../lib/bookings-api'
import ConfirmAction from '../../coordinator/components/ConfirmAction'
import { formatMoney } from '../lib/booking-form'
import { canCancel } from '../lib/booking-status'
import Alert from './Alert'

type CancelBookingPanelProps = {
  booking: Booking
  onCancelled: (booking: Booking) => void
}

// A downpayment booking can be cancelled until check-in, and the downpayment
// is not refunded. A booking paid in full can't be cancelled, only rescheduled.
export default function CancelBookingPanel({
  booking,
  onCancelled,
}: CancelBookingPanelProps) {
  const { user } = useAuth()
  const [error, setError] = useState('')
  const downpayment = formatMoney({
    amount: booking.payment.amountDueOnline,
    currency: booking.payment.currency,
  })

  async function handleCancel() {
    setError('')
    try {
      const idToken = await user!.getIdToken()
      onCancelled(await cancelBooking(idToken, booking.id))
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.code === 'CANCEL_NOT_ALLOWED'
          ? 'This booking can no longer be cancelled. Reload the page to see its latest status.'
          : 'We couldn’t cancel your booking. Please try again.',
      )
    }
  }

  const beforeCheckIn =
    booking.status === 'PENDING_CONFIRMATION' || booking.status === 'CONFIRMED'
  if (!beforeCheckIn) return null

  if (booking.payment.option === 'FULL') {
    return (
      <section
        aria-labelledby="cancel-title"
        className="rounded-2xl border border-[#d5e1da] bg-white p-6"
      >
        <h2 id="cancel-title" className="text-sm font-bold text-[#173a2e]">
          Cancelling
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#52675e]">
          Bookings paid in full can’t be cancelled or refunded. If you can’t
          make it, you can reschedule once your booking is confirmed.
        </p>
      </section>
    )
  }

  if (!canCancel(booking)) return null

  return (
    <section
      aria-labelledby="cancel-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <h2 id="cancel-title" className="text-sm font-bold text-[#173a2e]">
        Cancel booking
      </h2>
      <p className="mt-3 text-sm leading-6 text-[#52675e]">
        You can cancel until you check in. Your {downpayment} downpayment is not
        refunded.
      </p>
      {error && (
        <div className="mt-3">
          <Alert tone="danger" title="Booking not cancelled">
            {error}
          </Alert>
        </div>
      )}
      <div className="mt-4">
        <ConfirmAction
          busyLabel="Cancelling…"
          confirmLabel="Yes, cancel booking"
          label="Cancel booking"
          onConfirm={handleCancel}
          question={`Your ${downpayment} downpayment will not be refunded. This can’t be undone.`}
          tone="danger"
        />
      </div>
    </section>
  )
}
