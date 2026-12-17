import Alert from './Alert'

// Shown while no guide is on duty, when booking is closed on every trail.
export default function NoGuidesNotice({ className }: { className?: string }) {
  return (
    <Alert className={className} title="Booking is paused" tone="warning">
      No guides are on duty right now, so new bookings can’t be made. Please
      check back later.
    </Alert>
  )
}
