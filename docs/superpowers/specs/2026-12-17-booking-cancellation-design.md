# Hiker booking cancellation, with no refunds

## Intent
Hikers couldn't cancel, and the refund policy was undecided. The tourism office's rule:
- **Downpayment bookings:** the hiker can cancel. The 50% downpayment is kept because the booking was already made.
- **Full-payment bookings:** the hiker can't cancel, so nothing is refunded. Rescheduling stays available.

## Rules (decided)
- **Who can cancel:** the hiker who owns the booking, and only when the payment option is `DOWNPAYMENT`.
- **When:** any time before check-in, meaning the status is `PENDING_CONFIRMATION` or `CONFIRMED`. This includes bookings whose receipt is under review or was rejected.
- **What happens:** the status becomes `CANCELLED` and `cancelledAt` is set. Nothing is refunded, and receipts stay in the history.
- **Refusals:**
  - Full-payment bookings, checked-in or later bookings, and already-cancelled bookings get `409 CANCEL_NOT_ALLOWED`.
  - Another hiker's booking gets `404`.

## Non-goals
- No refund records or refund flow. The app never moves money.
- No coordinator-initiated cancellation.

## Approaches
- **New `CANCELLED` status (chosen):** every existing status filter, such as the review queue, check-in, today's schedule and the reschedule and upload guards, already excludes it.
- **A `cancelledAt` flag on top of the current statuses (rejected):** every query would have to remember to exclude cancelled bookings.

## Builder's calls
- The hiker confirms in two steps, and the confirmation states the amount that won't be refunded.
- Coordinators get a "Cancelled" tab in the booking queue.
