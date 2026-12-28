import type { ApiErrorDetail } from '../../../lib/api'
import type {
  CreateBookingInput,
  PaymentOption,
  ScheduleInput,
} from '../../../lib/bookings-api'
import { manilaTodayIso } from '../../../lib/manila-date'
import type { Money, Trail } from '../../../lib/trails-api'
import { type NamePartValues, validateNameParts } from '../../auth/validation'
import { WAIVER_VERSION } from '../../legal/agreements'

export { manilaTodayIso }

// Form values stay as strings so inputs remain controlled; they are converted
// to the API shape only on submit.
export type ParticipantFormValues = NamePartValues & {
  age: string
  address: string
  email: string
}

export type BookingFormValues = {
  trailId: string
  scheduledDate: string
  scheduledTime: string
  ownerAddress: string
  additionalParticipants: ParticipantFormValues[]
  paymentOption: PaymentOption | ''
  receipt: File | null
  referenceNumber: string
  acceptedWaiver: boolean
}

export type ScheduleFormValues = ScheduleInput

// Keys: 'trailId', 'ownerAddress', 'additionalParticipants.0.firstName', etc.
export type BookingFormErrors = Record<string, string>

// Must match MIN_PARTICIPANT_AGE in backend/src/lib/package-policy.ts.
// Every additional participant must be an adult; the owner's age is checked at
// registration and by the server.
export const MIN_PARTICIPANT_AGE = 18

// Treks start on the hour from 8 AM to 1 PM, so groups are not on the trail
// after dark. Must match the start hours in backend/src/lib/booking-window.ts.
export const START_TIMES = [
  { value: '08:00', label: '8:00 AM' },
  { value: '09:00', label: '9:00 AM' },
  { value: '10:00', label: '10:00 AM' },
  { value: '11:00', label: '11:00 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '13:00', label: '1:00 PM' },
]

export function isStartTime(time: string) {
  return START_TIMES.some(({ value }) => value === time)
}

// Must match the receipt rules in backend/src/lib/receipt-upload.ts.
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024
export const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']

// The screenshot is required; the reference number is optional.
export function validateReceipt(
  receipt: File | null,
  referenceNumber: string,
): BookingFormErrors {
  const errors: BookingFormErrors = {}
  if (!receipt) {
    errors.receipt = 'Upload a screenshot of your InstaPay receipt.'
  } else if (!RECEIPT_TYPES.includes(receipt.type)) {
    errors.receipt = 'Upload a JPG, PNG or WebP image.'
  } else if (receipt.size > MAX_RECEIPT_BYTES) {
    errors.receipt = 'The screenshot must be 5 MB or smaller.'
  }
  const reference = referenceNumber.replace(/\s+/g, '')
  if (reference && !/^[A-Za-z0-9-]{6,35}$/.test(reference)) {
    errors.referenceNumber =
      'Use 6 to 35 letters, digits or dashes, or leave it blank.'
  }
  return errors
}

// Mirrors pricingFor in backend/src/lib/package-policy.ts, which sets the
// amounts actually charged.
export function bookingCosts(trail: Trail, groupSize: number) {
  const fees = {
    garbage: trail.fees.garbage,
    environmental: trail.fees.environmental,
    entrance: trail.fees.entrancePerPerson * groupSize,
  }
  const total =
    trail.package.price.amount +
    fees.garbage +
    fees.environmental +
    fees.entrance
  const downpayment = Math.round(
    (total * trail.paymentRequirement.downpaymentPercent) / 100,
  )
  return { fees, total, downpayment }
}

type BookingCosts = ReturnType<typeof bookingCosts>

// What the hiker sends by InstaPay now for the chosen option.
export function amountDueOnline(costs: BookingCosts, option: PaymentOption) {
  return option === 'FULL' ? costs.total : costs.downpayment
}

export const emptyParticipant: ParticipantFormValues = {
  firstName: '',
  middleName: '',
  lastName: '',
  suffix: '',
  age: '',
  address: '',
  email: '',
}

function isPositiveInteger(value: string) {
  return /^\d+$/.test(value.trim()) && Number(value) > 0
}

// Optional email for a participant's certificate: blank, or address-shaped.
export function isOptionalEmail(value: string) {
  return !value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

// earliestDate comes from the API (the trail's or booking's earliestBookingDate):
// tomorrow in Manila, or today when the server allows same-day booking.
export function validateSchedule(
  values: ScheduleFormValues,
  earliestDate: string,
  today = manilaTodayIso(),
): BookingFormErrors {
  const errors: BookingFormErrors = {}
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.scheduledDate)) {
    errors.scheduledDate = 'Choose a date.'
  } else if (values.scheduledDate < earliestDate) {
    errors.scheduledDate =
      earliestDate > today
        ? 'Book at least one day ahead. Choose tomorrow or a later date.'
        : 'Choose today or a later date.'
  }
  if (!isStartTime(values.scheduledTime)) {
    errors.scheduledTime = 'Choose a start time from 8:00 AM to 1:00 PM.'
  }
  return errors
}

export function validateBookingForm(
  values: BookingFormValues,
  maxAdditionalParticipants: number,
  earliestDate: string,
): BookingFormErrors {
  const errors: BookingFormErrors = {}

  if (!values.trailId) errors.trailId = 'Select a trail.'
  Object.assign(errors, validateSchedule(values, earliestDate))
  if (!values.ownerAddress.trim()) errors.ownerAddress = 'Enter your address.'

  if (values.additionalParticipants.length > maxAdditionalParticipants) {
    errors.additionalParticipants = `You can add at most ${maxAdditionalParticipants} more participants.`
  }
  values.additionalParticipants.forEach((person, index) => {
    const prefix = `additionalParticipants.${index}`
    for (const [part, message] of Object.entries(
      validateNameParts(person, 'their'),
    )) {
      errors[`${prefix}.${part}`] = message
    }
    if (!isPositiveInteger(person.age)) {
      errors[`${prefix}.age`] = 'Enter the age as a whole number.'
    } else if (Number(person.age) < MIN_PARTICIPANT_AGE) {
      errors[`${prefix}.age`] =
        `Every participant must be ${MIN_PARTICIPANT_AGE} or older.`
    }
    if (!person.address.trim())
      errors[`${prefix}.address`] = 'Enter an address.'
    if (!isOptionalEmail(person.email))
      errors[`${prefix}.email`] = 'Enter a valid email or leave it blank.'
  })

  if (!values.paymentOption) {
    errors.paymentOption = 'Choose how much you will pay now.'
  }
  Object.assign(errors, validateReceipt(values.receipt, values.referenceNumber))

  if (!values.acceptedWaiver) {
    errors.acceptedWaiver = 'Agree to the Trek Waiver and Trail Rules to book.'
  }

  return errors
}

export function toCreateBookingInput(
  values: BookingFormValues,
): CreateBookingInput {
  return {
    trailId: values.trailId,
    scheduledDate: values.scheduledDate,
    scheduledTime: values.scheduledTime,
    ownerDetails: { address: values.ownerAddress.trim() },
    additionalParticipants: values.additionalParticipants.map((person) => ({
      firstName: person.firstName.trim(),
      ...(person.middleName.trim() && { middleName: person.middleName.trim() }),
      lastName: person.lastName.trim(),
      ...(person.suffix.trim() && { suffix: person.suffix.trim() }),
      age: Number(person.age),
      address: person.address.trim(),
      ...(person.email.trim() && { email: person.email.trim() }),
    })),
    paymentOption: values.paymentOption as PaymentOption,
    acceptedWaiverVersion: WAIVER_VERSION,
  }
}

const apiFieldToFormField: Record<string, string> = {
  'ownerDetails.address': 'ownerAddress',
  acceptedWaiverVersion: 'acceptedWaiver',
}

// Maps backend validation details onto form error keys. Backend messages are
// written for clients (see API_CONTRACT_V1.md), so they are safe to show.
export function fieldErrorsFromApi(
  details: ApiErrorDetail[],
): BookingFormErrors {
  const errors: BookingFormErrors = {}
  for (const detail of details) {
    const field = apiFieldToFormField[detail.field] ?? detail.field
    errors[field] ??= detail.message
  }
  return errors
}

export function formatMoney({ amount, currency }: Money) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

// "₱650 – ₱850": the total with fees, from one hiker to a full group. A single
// amount when the total doesn't depend on group size.
export function totalRangeLabel(trail: Trail) {
  const { currency } = trail.package.price
  const [lowest, highest] = [1, trail.package.maximumParticipants].map(
    (groupSize) => bookingCosts(trail, groupSize).total,
  )
  const from = formatMoney({ amount: lowest, currency })
  if (lowest === highest) return from
  return `${from} – ${formatMoney({ amount: highest, currency })}`
}

export function formatSchedule(scheduledDate: string, scheduledTime: string) {
  const [year, month, day] = scheduledDate.split('-').map(Number)
  const [hours, minutes] = scheduledTime.split(':').map(Number)
  const date = new Date(year, month - 1, day, hours, minutes)
  const datePart = new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
  const timePart = new Intl.DateTimeFormat('en-PH', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `${datePart} · ${timePart}`
}

// "Mon, Oct 26, 2026" or "Mon, Oct 26 – Tue, Oct 27, 2026" for a closure range.
export function formatDateRange(startDate: string, endDate: string) {
  const toDate = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number)
    return new Date(year, month - 1, day)
  }
  const format = new Intl.DateTimeFormat('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  if (startDate === endDate) return format.format(toDate(startDate))
  return format.formatRange(toDate(startDate), toDate(endDate))
}
