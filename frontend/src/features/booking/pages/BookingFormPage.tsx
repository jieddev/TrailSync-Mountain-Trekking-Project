import type { FormEvent } from 'react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'

import { useAuth } from '../../../app/AuthContext'
import { ApiError } from '../../../lib/api'
import { createBooking } from '../../../lib/bookings-api'
import { closureOn } from '../../../lib/trail-restrictions-api'
import { listTrails, type Trail } from '../../../lib/trails-api'
import BookingFeeRows from '../components/BookingFeeRows'
import AuthFormField from '../../auth/components/AuthFormField'
import AuthSubmitButton from '../../auth/components/AuthSubmitButton'
import AgreementCheckbox from '../../legal/components/AgreementCheckbox'
import { useHikerProfile } from '../../home/hiker-profile'
import DayWeatherCard from '../../weather/components/DayWeatherCard'
import ForecastCards from '../../weather/components/ForecastCards'
import { useWeather } from '../../weather/lib/use-weather'
import AddressCombobox from '../components/AddressCombobox'
import Alert from '../components/Alert'
import InstapayPaymentPanel from '../components/InstapayPaymentPanel'
import NoGuidesNotice from '../components/NoGuidesNotice'
import ReceiptUploadField from '../components/ReceiptUploadField'
import PageHeader from '../components/PageHeader'
import StatusCard from '../components/StatusCard'
import TrailOverviewDetails from '../components/TrailOverviewDetails'
import TrailPhoto from '../components/TrailPhoto'
import {
  amountDueOnline,
  bookingCosts,
  type BookingFormErrors,
  type BookingFormValues,
  emptyParticipant,
  fieldErrorsFromApi,
  formatDateRange,
  formatMoney,
  totalRangeLabel,
  manilaTodayIso,
  MIN_PARTICIPANT_AGE,
  toCreateBookingInput,
  validateBookingForm,
} from '../lib/booking-form'
import { closedPhrase, closureDuration } from '../lib/trail-closure'
import { guideCountLabel } from '../lib/trail-package'
import { bookingPhotoUrl } from '../lib/trail-photos'
import { useTrailClosures } from '../lib/use-trail-closures'

type TrailsState =
  | { status: 'loading' }
  | { status: 'loaded'; trails: Trail[] }
  | { status: 'error' }

export type BookingCreatedState = { successMessage: string }

const initialValues: BookingFormValues = {
  trailId: '',
  scheduledDate: '',
  scheduledTime: '',
  ownerAddress: '',
  additionalParticipants: [],
  paymentOption: '',
  receipt: null,
  referenceNumber: '',
  acceptedWaiver: false,
}

const secondaryButtonClass =
  'rounded-lg border border-[#d5e1da] bg-white px-3 py-2 text-sm font-bold text-[#007e4f] hover:bg-[#f3f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] disabled:cursor-not-allowed disabled:opacity-50'

export default function BookingFormPage() {
  const { user } = useAuth()
  const profile = useHikerProfile()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [trailsState, setTrailsState] = useState<TrailsState>({
    status: 'loading',
  })
  const [values, setValues] = useState<BookingFormValues>(initialValues)
  const [errors, setErrors] = useState<BookingFormErrors>({})
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Set when the server refuses a booking because the last guide went off duty
  // after the trails loaded.
  const [guidesWentOffDuty, setGuidesWentOffDuty] = useState(false)
  const requestedTrailId = searchParams.get('trailId')
  const weather = useWeather()
  const closures = useTrailClosures(values.trailId ? [values.trailId] : [])

  useEffect(() => {
    let isCurrent = true
    listTrails()
      .then((trails) => {
        if (!isCurrent) return
        setTrailsState({ status: 'loaded', trails })
        // The trail is chosen before this form opens and can't be changed in it.
        const requested = trails.find((trail) => trail.id === requestedTrailId)
        setValues((current) => ({ ...current, trailId: requested?.id ?? '' }))
      })
      .catch(() => {
        if (isCurrent) setTrailsState({ status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [requestedTrailId])

  if (trailsState.status === 'loading') {
    return <StatusCard role="status">Loading the booking form…</StatusCard>
  }
  if (trailsState.status === 'error') {
    return (
      <StatusCard title="Booking form unavailable">
        We couldn’t load the trails. Please try again later.
      </StatusCard>
    )
  }
  const selectedTrail = trailsState.trails.find(
    (trail) => trail.id === values.trailId,
  )
  // No trail, or one that isn't open: choose one on the trails page.
  if (!selectedTrail) return <Navigate replace to="/trails" />

  // The server refuses every new booking while no guide is on duty.
  const bookingPaused = guidesWentOffDuty || !selectedTrail.guidesOnDuty
  const maxParticipants = selectedTrail.package.maximumParticipants
  const maxAdditional = maxParticipants - 1
  const groupSize = 1 + values.additionalParticipants.length
  const costs = bookingCosts(selectedTrail, groupSize)
  // Tomorrow in Manila, or today when the server allows same-day booking.
  const earliestDate = selectedTrail.earliestBookingDate
  const trailClosures = closures[selectedTrail.id] ?? []
  const closureOnDate = values.scheduledDate
    ? closureOn(trailClosures, values.scheduledDate)
    : null

  function updateValues(next: BookingFormValues) {
    setValues(next)
    if (hasSubmitted)
      setErrors(validateBookingForm(next, maxAdditional, earliestDate))
  }

  function setField(
    name:
      | 'scheduledDate'
      | 'scheduledTime'
      | 'ownerAddress'
      | 'paymentOption'
      | 'referenceNumber',
    value: string,
  ) {
    updateValues({ ...values, [name]: value })
  }

  function setParticipantField(
    index: number,
    name: keyof typeof emptyParticipant,
    value: string,
  ) {
    updateValues({
      ...values,
      additionalParticipants: values.additionalParticipants.map(
        (person, current) =>
          current === index ? { ...person, [name]: value } : person,
      ),
    })
  }

  function addParticipant() {
    updateValues({
      ...values,
      additionalParticipants: [
        ...values.additionalParticipants,
        { ...emptyParticipant },
      ],
    })
  }

  function removeParticipant(index: number) {
    updateValues({
      ...values,
      additionalParticipants: values.additionalParticipants.filter(
        (_, current) => current !== index,
      ),
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasSubmitted(true)
    setFormError('')
    const validationErrors = validateBookingForm(
      values,
      maxAdditional,
      earliestDate,
    )
    setErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      setFormError('Review the highlighted fields and try again.')
      return
    }

    setIsSubmitting(true)
    try {
      const idToken = await user!.getIdToken()
      const booking = await createBooking(
        idToken,
        toCreateBookingInput(values),
        {
          receipt: values.receipt!,
          referenceNumber: values.referenceNumber,
        },
      )
      navigate(`/bookings/${booking.id}`, {
        state: {
          successMessage:
            'Your booking and InstaPay receipt were sent. A tourism coordinator will check your payment and confirm.',
        } satisfies BookingCreatedState,
      })
    } catch (error) {
      // The owner's age comes from their profile, so an age problem has no
      // field to highlight; show the server's message instead.
      const ownerAgeError =
        error instanceof ApiError &&
        error.details.find((detail) => detail.field === 'ownerAge')
      if (ownerAgeError) {
        setFormError(ownerAgeError.message)
      } else if (error instanceof ApiError && error.status === 422) {
        setErrors(fieldErrorsFromApi(error.details))
        setFormError('Review the highlighted fields and try again.')
      } else if (
        error instanceof ApiError &&
        error.code === 'TRAIL_RESTRICTED'
      ) {
        setErrors({
          scheduledDate:
            'This trail is closed on this date. Choose another date.',
        })
        setFormError('This trail is closed on the date you picked.')
      } else if (
        error instanceof ApiError &&
        error.code === 'NO_GUIDES_ON_DUTY'
      ) {
        setGuidesWentOffDuty(true)
        setFormError(
          'No guides are on duty right now, so your booking wasn’t sent. Please try again later.',
        )
      } else if (error instanceof ApiError && error.status === 413) {
        setErrors({ receipt: 'The screenshot must be 5 MB or smaller.' })
        setFormError('Review the highlighted fields and try again.')
      } else if (error instanceof ApiError && error.status === 403) {
        setFormError('Only hiker accounts can book a trek.')
      } else {
        setFormError('We couldn’t send your booking. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader eyebrow="New booking" title="Book a trek">
        Choose your schedule, then tell us who is joining. You count as one of
        the participants.
      </PageHeader>
      {bookingPaused && <NoGuidesNotice className="mb-6" />}

      <form
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="grid gap-6">
          <fieldset
            aria-describedby="trailId-error"
            className="rounded-2xl border border-[#d5e1da] bg-white p-6"
          >
            <legend className="px-1 text-sm font-bold text-[#173a2e]">
              Trail
            </legend>
            <TrailPhoto
              className="mt-2 mb-4 rounded-xl"
              photoUrl={bookingPhotoUrl(selectedTrail.slug)}
              trail={selectedTrail}
            />
            <div className="mt-2 flex flex-col rounded-xl border border-[#008755] bg-[#f1f8f4] p-4">
              <span className="font-bold text-[#173a2e]">
                {selectedTrail.name}
              </span>
              <span className="mt-1 text-sm text-[#52675e]">
                <span className="font-semibold text-[#173a2e]">
                  {totalRangeLabel(selectedTrail)}
                </span>{' '}
                total with fees · up to {maxParticipants} people ·{' '}
                {guideCountLabel(selectedTrail.package)}
              </span>
              {trailClosures.length > 0 && (
                <span className="mt-2 self-start rounded-full bg-[#fdf3dc] px-2 py-0.5 text-xs font-bold text-[#7a5300]">
                  Closed on some dates
                </span>
              )}
            </div>
            <TrailOverviewDetails trail={selectedTrail} />
            <p
              aria-live="polite"
              className="min-h-5 pt-1 text-sm text-rose-600"
              id="trailId-error"
            >
              {errors.trailId}
            </p>
          </fieldset>

          <ForecastCards state={weather} />

          <fieldset className="rounded-2xl border border-[#d5e1da] bg-white p-6">
            <legend className="px-1 text-sm font-bold text-[#173a2e]">
              Schedule
            </legend>
            <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
              <AuthFormField
                autoComplete="off"
                error={errors.scheduledDate}
                id="scheduledDate"
                label="Date"
                min={earliestDate}
                name="scheduledDate"
                onChange={(event) =>
                  setField('scheduledDate', event.target.value)
                }
                type="date"
                value={values.scheduledDate}
              />
              <AuthFormField
                autoComplete="off"
                error={errors.scheduledTime}
                id="scheduledTime"
                label="Start time"
                name="scheduledTime"
                onChange={(event) =>
                  setField('scheduledTime', event.target.value)
                }
                type="time"
                value={values.scheduledTime}
              />
            </div>
            {closureOnDate && (
              <Alert
                className="mt-2"
                title={`${selectedTrail.name} is ${closedPhrase(closureOnDate)} on this date`}
                tone="danger"
              >
                {formatDateRange(
                  closureOnDate.startDate,
                  closureOnDate.endDate,
                )}{' '}
                ({closureDuration(closureOnDate, manilaTodayIso())}):{' '}
                {closureOnDate.reason}. Choose another date.
              </Alert>
            )}
            {!closureOnDate && (
              <DayWeatherCard
                className="mt-2"
                date={values.scheduledDate}
                earliestDate={earliestDate}
                state={weather}
              />
            )}
          </fieldset>

          <fieldset className="rounded-2xl border border-[#d5e1da] bg-white p-6">
            <legend className="px-1 text-sm font-bold text-[#173a2e]">
              You (booking owner)
            </legend>
            <div className="mt-2">
              <AuthFormField
                autoComplete="name"
                hint="From your TrailSync profile."
                id="ownerName"
                label="Name"
                name="ownerName"
                onChange={() => {}}
                readOnly
                type="text"
                value={profile.fullName}
              />
            </div>
            <AddressCombobox
              error={errors.ownerAddress}
              id="ownerAddress"
              label="Address"
              name="ownerAddress"
              onChange={(address) => setField('ownerAddress', address)}
              placeholder="Barangay, city, province"
              value={values.ownerAddress}
            />
          </fieldset>

          <fieldset className="rounded-2xl border border-[#d5e1da] bg-white p-6">
            <legend className="px-1 text-sm font-bold text-[#173a2e]">
              Other participants
            </legend>
            <p className="mt-1 text-sm text-[#52675e]">
              Optional. Add up to {maxAdditional} more{' '}
              {maxAdditional === 1 ? 'person' : 'people'}, each{' '}
              {MIN_PARTICIPANT_AGE} or older.
            </p>
            {values.additionalParticipants.map((person, index) => {
              const prefix = `additionalParticipants.${index}`
              return (
                <div
                  className="mt-5 border-t border-[#e7ece8] pt-4"
                  key={index}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-bold text-[#173a2e]">
                      Participant {index + 2}
                    </p>
                    <button
                      className="text-sm font-bold text-[#007e4f] underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                      onClick={() => removeParticipant(index)}
                      type="button"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="grid gap-x-4 sm:grid-cols-2">
                    <AuthFormField
                      autoComplete="off"
                      error={errors[`${prefix}.firstName`]}
                      id={`participant-${index}-first-name`}
                      label="First name"
                      name={`${prefix}.firstName`}
                      onChange={(event) =>
                        setParticipantField(
                          index,
                          'firstName',
                          event.target.value,
                        )
                      }
                      placeholder="e.g. Juan"
                      type="text"
                      value={person.firstName}
                    />
                    <AuthFormField
                      autoComplete="off"
                      error={errors[`${prefix}.lastName`]}
                      id={`participant-${index}-last-name`}
                      label="Last name"
                      name={`${prefix}.lastName`}
                      onChange={(event) =>
                        setParticipantField(
                          index,
                          'lastName',
                          event.target.value,
                        )
                      }
                      placeholder="e.g. Dela Cruz"
                      type="text"
                      value={person.lastName}
                    />
                  </div>
                  <div className="grid gap-x-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
                    <AuthFormField
                      autoComplete="off"
                      error={errors[`${prefix}.middleName`]}
                      id={`participant-${index}-middle-name`}
                      label="Middle name (optional)"
                      name={`${prefix}.middleName`}
                      onChange={(event) =>
                        setParticipantField(
                          index,
                          'middleName',
                          event.target.value,
                        )
                      }
                      placeholder="e.g. Santos"
                      type="text"
                      value={person.middleName}
                    />
                    <AuthFormField
                      autoComplete="off"
                      error={errors[`${prefix}.suffix`]}
                      id={`participant-${index}-suffix`}
                      label="Suffix (optional)"
                      name={`${prefix}.suffix`}
                      onChange={(event) =>
                        setParticipantField(index, 'suffix', event.target.value)
                      }
                      placeholder="Jr., III"
                      type="text"
                      value={person.suffix}
                    />
                  </div>
                  <div className="grid gap-x-4 sm:grid-cols-[120px_minmax(0,1fr)]">
                    <AuthFormField
                      autoComplete="off"
                      error={errors[`${prefix}.age`]}
                      id={`participant-${index}-age`}
                      inputMode="numeric"
                      label="Age"
                      name={`${prefix}.age`}
                      onChange={(event) =>
                        setParticipantField(index, 'age', event.target.value)
                      }
                      type="text"
                      value={person.age}
                    />
                    <AddressCombobox
                      error={errors[`${prefix}.address`]}
                      id={`participant-${index}-address`}
                      label="Address"
                      name={`${prefix}.address`}
                      onChange={(address) =>
                        setParticipantField(index, 'address', address)
                      }
                      placeholder="Barangay, city, province"
                      value={person.address}
                    />
                  </div>
                  <AuthFormField
                    autoComplete="off"
                    error={errors[`${prefix}.email`]}
                    id={`participant-${index}-email`}
                    label="Email for their certificate (optional)"
                    name={`${prefix}.email`}
                    onChange={(event) =>
                      setParticipantField(index, 'email', event.target.value)
                    }
                    type="email"
                    value={person.email}
                  />
                </div>
              )
            })}
            <p
              aria-live="polite"
              className="min-h-5 pt-1 text-sm text-rose-600"
            >
              {errors.additionalParticipants}
            </p>
            <button
              className={`mt-1 ${secondaryButtonClass}`}
              disabled={values.additionalParticipants.length >= maxAdditional}
              onClick={addParticipant}
              type="button"
            >
              Add participant
            </button>
          </fieldset>

          <fieldset
            aria-describedby="paymentOption-error"
            className="rounded-2xl border border-[#d5e1da] bg-white p-6"
          >
            <legend className="px-1 text-sm font-bold text-[#173a2e]">
              Payment
            </legend>
            <p className="mt-1 text-sm text-[#52675e]">
              Pay the {selectedTrail.paymentRequirement.downpaymentPercent}%
              downpayment now and the rest in cash at check-in, or pay the full
              amount now.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    option: 'DOWNPAYMENT',
                    title: `${selectedTrail.paymentRequirement.downpaymentPercent}% downpayment`,
                    amount: costs.downpayment,
                    note: `${formatMoney({ amount: costs.total - costs.downpayment, currency: selectedTrail.package.price.currency })} cash balance at check-in`,
                  },
                  {
                    option: 'FULL',
                    title: 'Full payment',
                    amount: costs.total,
                    note: 'Nothing to pay at check-in',
                  },
                ] as const
              ).map((choice) => (
                <label
                  className={`flex cursor-pointer flex-col rounded-xl border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#008755] ${values.paymentOption === choice.option ? 'border-[#008755] bg-[#f1f8f4]' : 'border-[#c8d7cf] hover:bg-[#f7faf8]'}`}
                  key={choice.option}
                >
                  <input
                    checked={values.paymentOption === choice.option}
                    className="sr-only"
                    name="paymentOption"
                    onChange={() => setField('paymentOption', choice.option)}
                    type="radio"
                    value={choice.option}
                  />
                  <span className="font-bold text-[#173a2e]">
                    {choice.title}
                  </span>
                  <span className="mt-1 text-lg font-bold text-[#006b43]">
                    {formatMoney({
                      amount: choice.amount,
                      currency: selectedTrail.paymentRequirement.currency,
                    })}
                  </span>
                  <span className="mt-1 text-xs text-[#52675e]">
                    {choice.note}
                  </span>
                </label>
              ))}
            </div>
            <p
              aria-live="polite"
              className="min-h-5 pt-1 text-sm text-rose-600"
              id="paymentOption-error"
            >
              {errors.paymentOption}
            </p>
            {values.paymentOption && (
              <div className="grid gap-4">
                <InstapayPaymentPanel
                  method={selectedTrail.paymentRequirement.method}
                />
                <ReceiptUploadField
                  onReceiptChange={(receipt) =>
                    updateValues({ ...values, receipt })
                  }
                  onReferenceNumberChange={(value) =>
                    setField('referenceNumber', value)
                  }
                  receipt={values.receipt}
                  receiptError={errors.receipt}
                  referenceNumber={values.referenceNumber}
                  referenceNumberError={errors.referenceNumber}
                />
              </div>
            )}
          </fieldset>
        </div>

        <aside className="rounded-2xl border border-[#d5e1da] bg-white p-6 lg:sticky lg:top-6">
          <h2 className="text-sm font-bold text-[#173a2e]">Summary</h2>
          <dl className="mt-4 grid gap-3 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-[#70857b]">Trail</dt>
              <dd className="text-right font-semibold text-[#173a2e]">
                {selectedTrail.name}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#70857b]">Group</dt>
              <dd className="font-semibold text-[#173a2e]">
                {groupSize} of {maxParticipants}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-[#e7ece8] pt-3">
              <dt className="text-[#70857b]">Package price</dt>
              <dd className="font-semibold text-[#173a2e]">
                {formatMoney(selectedTrail.package.price)}
              </dd>
            </div>
            <BookingFeeRows
              currency={selectedTrail.package.price.currency}
              fees={costs.fees}
              total={costs.total}
            />
            <div className="flex justify-between gap-3">
              <dt className="text-[#70857b]">
                {values.paymentOption === 'FULL'
                  ? 'Pay now by InstaPay'
                  : `Downpayment now (${selectedTrail.paymentRequirement.downpaymentPercent}%)`}
              </dt>
              <dd className="font-bold text-[#006b43]">
                {formatMoney({
                  amount: amountDueOnline(
                    costs,
                    values.paymentOption || 'DOWNPAYMENT',
                  ),
                  currency: selectedTrail.paymentRequirement.currency,
                })}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-[#70857b]">Cash at check-in</dt>
              <dd className="font-semibold text-[#173a2e]">
                {formatMoney({
                  amount:
                    costs.total -
                    amountDueOnline(
                      costs,
                      values.paymentOption || 'DOWNPAYMENT',
                    ),
                  currency: selectedTrail.package.price.currency,
                })}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-[#70857b]">
            A tourism coordinator checks your InstaPay receipt before
            confirming. If it can’t be verified, you’ll be asked to upload a new
            one. Your{' '}
            {selectedTrail.package.guideCount === 1 ? 'guide is' : 'guides are'}{' '}
            assigned at check-in.
          </p>
          <div className="mt-4">
            <AgreementCheckbox
              checked={values.acceptedWaiver}
              error={errors.acceptedWaiver}
              id="accepted-waiver"
              name="acceptedWaiver"
              onChange={(event) =>
                updateValues({
                  ...values,
                  acceptedWaiver: event.target.checked,
                })
              }
            >
              {(link) => (
                <>
                  I have read the{' '}
                  {link('waiver', 'Trek Waiver and Trail Rules')}, and I confirm
                  every participant (or a parent or guardian of each minor)
                  agrees to them.
                </>
              )}
            </AgreementCheckbox>
          </div>
          <AuthSubmitButton
            disabled={bookingPaused}
            isLoading={isSubmitting}
            label="Send booking"
          />
          <p
            aria-live="polite"
            className="min-h-5 pt-2 text-sm text-rose-600"
            role="alert"
          >
            {formError}
          </p>
          <Link
            className="text-sm font-bold text-[#007e4f] underline-offset-4 hover:underline"
            to="/trails"
          >
            Back to trails
          </Link>
        </aside>
      </form>
    </>
  )
}
