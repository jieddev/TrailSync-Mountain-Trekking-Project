import { fetchBlob, requestForm, requestJson } from './api'
import type {
  PaymentMethod,
  PaymentRequirement,
  TrailPackage,
} from './trails-api'
import type { TrailRestrictionType } from './trail-restrictions-api'

export type BookingStatus =
  | 'PENDING_CONFIRMATION'
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'GUIDE_ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  // Cancelled by the hiker before check-in; the downpayment is not refunded.
  | 'CANCELLED'
// The status of the InstaPay payment as a whole (downpayment or full).
// REJECTED: the coordinator rejected the latest receipt; upload a new one.
export type DownpaymentStatus = 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED'

// DOWNPAYMENT: 50% by InstaPay now, the rest in cash at check-in.
export type PaymentOption = 'DOWNPAYMENT' | 'FULL'

export type ReceiptStatus = 'SUBMITTED' | 'ACCEPTED' | 'REJECTED'

export type PaymentReceipt = {
  id: string
  amount: number
  referenceNumber: string | null
  status: ReceiptStatus
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
}

// Snapshotted on the booking; entrance is the total for the booked group.
export type BookingFees = {
  garbage: number
  environmental: number
  entrance: number
}

export type BookingPayment = {
  option: PaymentOption
  currency: string
  fees: BookingFees
  totalAmount: number
  amountDueOnline: number
  balanceDueOnSite: number
  balanceCollectedAt: string | null
  method: PaymentMethod
  // Newest first.
  receipts: PaymentReceipt[]
}

export type BookingParticipant = {
  id: string
  kind: 'BOOKING_OWNER' | 'ADDITIONAL_PARTICIPANT' | 'WALK_IN'
  name: string
  age: number
  address: string
  // Where the certificate goes; null sends it to the booking owner.
  email: string | null
  // Recorded at check-in; null before the group checks in.
  attendance: 'PRESENT' | 'ABSENT' | null
  // When the completion certificate was emailed.
  certificateSentAt: string | null
}

export type Booking = {
  id: string
  trail: { id: string; name: string }
  scheduledDate: string
  scheduledTime: string
  status: BookingStatus
  downpaymentStatus: DownpaymentStatus
  participants: BookingParticipant[]
  participantCount: number
  guide: { id: string; fullName: string } | null
  checkedInAt: string | null
  guideAssignedAt: string | null
  // Set when the guide starts the trek from the guide app.
  trekStartedAt: string | null
  completedAt: string | null
  cancelledAt: string | null
  // "TRK-2026-0001", given when the trek is completed; null before that.
  trekNumber: string | null
  package: TrailPackage
  paymentRequirement: PaymentRequirement
  payment: BookingPayment
  // The coordinator's closure of this trail on the booking's date, if any.
  trailRestriction: BookingTrailRestriction | null
  // The earliest date the hiker can reschedule to. Only the hiker's own
  // booking routes send it, not the coordinator's.
  earliestBookingDate?: string
  createdAt: string
  updatedAt: string
}

export type BookingTrailRestriction = {
  startDate: string
  endDate: string
  type: TrailRestrictionType
  reason: string
}

// A walk-in added at check-in.
export type ParticipantInput = {
  name: string
  age: number
  address: string
  email?: string
}

// Someone the owner books for. The server builds their full name.
export type AdditionalParticipantInput = Omit<ParticipantInput, 'name'> & {
  firstName: string
  middleName?: string
  lastName: string
  suffix?: string
}

export type CreateBookingInput = {
  trailId: string
  scheduledDate: string
  scheduledTime: string
  // The owner's name and age come from their profile.
  ownerDetails: { address: string }
  additionalParticipants: AdditionalParticipantInput[]
  paymentOption: PaymentOption
  // The Trek Waiver version the owner agreed to for the whole group.
  acceptedWaiverVersion: string
}

export type ScheduleInput = { scheduledDate: string; scheduledTime: string }

const bookingPath = (bookingId: string) =>
  `/api/v1/bookings/${encodeURIComponent(bookingId)}`

export type ReceiptInput = {
  receipt: File
  // Optional InstaPay reference number.
  referenceNumber?: string
}

function receiptForm({ receipt, referenceNumber }: ReceiptInput) {
  const form = new FormData()
  form.append('receipt', receipt)
  if (referenceNumber?.trim())
    form.append('referenceNumber', referenceNumber.trim())
  return form
}

// The booking details go as JSON in the "booking" field next to the
// screenshot, so a booking is never created without its receipt.
export function createBooking(
  idToken: string,
  input: CreateBookingInput,
  payment: ReceiptInput,
) {
  const form = receiptForm(payment)
  form.append('booking', JSON.stringify(input))
  return requestForm<Booking>(
    '/api/v1/bookings',
    { idToken, form },
    'Could not create your booking.',
  )
}

// Allowed only after the coordinator rejected the last receipt.
export function uploadPaymentReceipt(
  idToken: string,
  bookingId: string,
  payment: ReceiptInput,
) {
  return requestForm<Booking>(
    `${bookingPath(bookingId)}/payment-receipt`,
    { idToken, form: receiptForm(payment) },
    'Could not upload your receipt.',
  )
}

export function getReceiptImage(
  idToken: string,
  bookingId: string,
  receiptId: string,
) {
  return fetchBlob(
    `${bookingPath(bookingId)}/payment-receipts/${encodeURIComponent(receiptId)}/file`,
    idToken,
    'Could not load the receipt image.',
  )
}

export async function listBookings(idToken: string) {
  const { items } = await requestJson<{ items: Booking[] }>(
    '/api/v1/bookings',
    { idToken },
    'Could not load your bookings.',
  )
  return items
}

export function getBooking(idToken: string, bookingId: string) {
  return requestJson<Booking>(
    bookingPath(bookingId),
    { idToken },
    'Could not load this booking.',
  )
}

export function rescheduleBooking(
  idToken: string,
  bookingId: string,
  schedule: ScheduleInput,
) {
  return requestJson<Booking>(
    `${bookingPath(bookingId)}/reschedule`,
    { idToken, method: 'POST', body: schedule },
    'Could not reschedule your booking.',
  )
}

// Only a downpayment booking can be cancelled, before check-in. Nothing is refunded.
export function cancelBooking(idToken: string, bookingId: string) {
  return requestJson<Booking>(
    `${bookingPath(bookingId)}/cancel`,
    { idToken, method: 'POST' },
    'Could not cancel your booking.',
  )
}
