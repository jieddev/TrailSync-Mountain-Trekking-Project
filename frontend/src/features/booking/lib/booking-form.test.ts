import { describe, expect, it } from 'vitest'

import {
  bookingCosts,
  type BookingFormValues,
  fieldErrorsFromApi,
  formatMoney,
  totalRangeLabel,
  manilaTodayIso,
  MAX_RECEIPT_BYTES,
  toCreateBookingInput,
  validateBookingForm,
  validateReceipt,
  validateSchedule,
} from './booking-form'
import type { Trail } from '../../../lib/trails-api'
import { WAIVER_VERSION } from '../../legal/agreements'

const today = '2026-10-18'

const validValues: BookingFormValues = {
  trailId: 'trl_sulfatara',
  scheduledDate: '2026-11-20',
  scheduledTime: '08:00',
  ownerAddress: ' Ormoc City, Leyte ',
  additionalParticipants: [
    {
      firstName: ' Maria ',
      middleName: ' Santos ',
      lastName: ' Dela Cruz ',
      suffix: '',
      age: '26',
      address: 'Ormoc City, Leyte',
      email: ' maria@example.com ',
    },
  ],
  paymentOption: 'DOWNPAYMENT',
  receipt: new File([new Uint8Array(10)], 'receipt.png', { type: 'image/png' }),
  referenceNumber: '',
  acceptedWaiver: true,
}

describe('validateReceipt', () => {
  const image = (type: string, size = 10) =>
    new File([new Uint8Array(size)], 'receipt', { type })

  it('accepts a screenshot with or without a reference number', () => {
    expect(validateReceipt(image('image/jpeg'), '')).toEqual({})
    expect(validateReceipt(image('image/webp'), '1234 567 890123')).toEqual({})
  })

  it('requires an image of a supported type and size', () => {
    expect(validateReceipt(null, '')).toHaveProperty('receipt')
    expect(validateReceipt(image('application/pdf'), '')).toHaveProperty(
      'receipt',
    )
    expect(
      validateReceipt(image('image/png', MAX_RECEIPT_BYTES + 1), ''),
    ).toHaveProperty('receipt')
  })

  it('accepts reference numbers from different banks', () => {
    expect(validateReceipt(image('image/png'), 'IP-2026 ab12')).toEqual({})
  })

  it('rejects a malformed reference number', () => {
    expect(validateReceipt(image('image/png'), '12345')).toHaveProperty(
      'referenceNumber',
    )
    expect(validateReceipt(image('image/png'), '₱325.00')).toHaveProperty(
      'referenceNumber',
    )
  })
})

describe('validateBookingForm', () => {
  it('accepts a complete booking', () => {
    expect(validateBookingForm(validValues, 4, today)).toEqual({})
  })

  it('accepts a one-person booking', () => {
    expect(
      validateBookingForm(
        { ...validValues, additionalParticipants: [] },
        4,
        today,
      ),
    ).toEqual({})
  })

  it('reports every missing owner and trip field', () => {
    const errors = validateBookingForm(
      {
        trailId: '',
        scheduledDate: '',
        scheduledTime: '',
        ownerAddress: '  ',
        additionalParticipants: [],
        paymentOption: '',
        receipt: null,
        referenceNumber: '',
        acceptedWaiver: false,
      },
      4,
      today,
    )
    expect(Object.keys(errors).sort()).toEqual([
      'acceptedWaiver',
      'ownerAddress',
      'paymentOption',
      'receipt',
      'scheduledDate',
      'scheduledTime',
      'trailId',
    ])
  })

  it('requires additional participants to be 18 or older', () => {
    const person = validValues.additionalParticipants[0]
    expect(
      validateBookingForm(
        { ...validValues, additionalParticipants: [{ ...person, age: '17' }] },
        4,
        today,
      ),
    ).toEqual({
      'additionalParticipants.0.age': 'Every participant must be 18 or older.',
    })
    expect(
      validateBookingForm(
        { ...validValues, additionalParticipants: [{ ...person, age: '18' }] },
        4,
        today,
      ),
    ).toEqual({})
  })

  it('validates each additional participant by index', () => {
    const errors = validateBookingForm(
      {
        ...validValues,
        additionalParticipants: [
          validValues.additionalParticipants[0],
          {
            firstName: ' ',
            middleName: 'M'.repeat(51),
            lastName: '',
            suffix: '',
            age: '0',
            address: '',
            email: 'maria@',
          },
        ],
      },
      4,
      today,
    )
    expect(errors).toEqual({
      'additionalParticipants.1.firstName': 'Enter their first name.',
      'additionalParticipants.1.middleName':
        'Middle name must be at most 50 characters.',
      'additionalParticipants.1.lastName': 'Enter their last name.',
      'additionalParticipants.1.age': 'Enter the age as a whole number.',
      'additionalParticipants.1.address': 'Enter an address.',
      'additionalParticipants.1.email':
        'Enter a valid email or leave it blank.',
    })
  })

  it('requires agreeing to the trek waiver', () => {
    expect(
      validateBookingForm({ ...validValues, acceptedWaiver: false }, 4, today),
    ).toEqual({
      acceptedWaiver: 'Agree to the Trek Waiver and Trail Rules to book.',
    })
  })

  it('enforces the participant cap given by the API', () => {
    const person = validValues.additionalParticipants[0]
    expect(
      validateBookingForm(
        { ...validValues, additionalParticipants: [person, person] },
        1,
        today,
      ),
    ).toHaveProperty('additionalParticipants')
  })
})

describe('validateSchedule', () => {
  it('asks for a date at least a day ahead when the earliest date is tomorrow', () => {
    const tomorrow = '2026-10-19'
    expect(
      validateSchedule(
        { scheduledDate: tomorrow, scheduledTime: '08:00' },
        tomorrow,
        today,
      ),
    ).toEqual({})
    expect(
      validateSchedule(
        { scheduledDate: today, scheduledTime: '08:00' },
        tomorrow,
        today,
      ),
    ).toEqual({
      scheduledDate:
        'Book at least one day ahead. Choose tomorrow or a later date.',
    })
  })

  it('allows today but not a past date when same-day booking is on', () => {
    expect(
      validateSchedule(
        { scheduledDate: today, scheduledTime: '08:00' },
        today,
        today,
      ),
    ).toEqual({})
    expect(
      validateSchedule(
        { scheduledDate: '2026-10-17', scheduledTime: '08:00' },
        today,
        today,
      ),
    ).toEqual({ scheduledDate: 'Choose today or a later date.' })
  })

  it('allows start times from 8 AM to 1 PM only', () => {
    const timeErrors = (scheduledTime: string) =>
      validateSchedule({ scheduledDate: today, scheduledTime }, today, today)

    for (const time of ['08:00', '13:00']) expect(timeErrors(time)).toEqual({})
    for (const time of ['', '07:00', '14:00', '19:00']) {
      expect(timeErrors(time)).toEqual({
        scheduledTime: 'Choose a start time from 8:00 AM to 1:00 PM.',
      })
    }
  })
})

describe('toCreateBookingInput', () => {
  it('converts ages to numbers and trims text', () => {
    expect(toCreateBookingInput(validValues)).toEqual({
      trailId: 'trl_sulfatara',
      scheduledDate: '2026-11-20',
      scheduledTime: '08:00',
      ownerDetails: { address: 'Ormoc City, Leyte' },
      additionalParticipants: [
        {
          firstName: 'Maria',
          middleName: 'Santos',
          lastName: 'Dela Cruz',
          age: 26,
          address: 'Ormoc City, Leyte',
          email: 'maria@example.com',
        },
      ],
      paymentOption: 'DOWNPAYMENT',
      acceptedWaiverVersion: WAIVER_VERSION,
    })
  })

  it('leaves out a blank middle name, suffix and email', () => {
    const person = {
      ...validValues.additionalParticipants[0],
      middleName: ' ',
      email: ' ',
    }
    expect(
      toCreateBookingInput({ ...validValues, additionalParticipants: [person] })
        .additionalParticipants[0],
    ).toEqual({
      firstName: 'Maria',
      lastName: 'Dela Cruz',
      age: 26,
      address: 'Ormoc City, Leyte',
    })
  })
})

describe('fieldErrorsFromApi', () => {
  it('maps backend fields onto form fields', () => {
    expect(
      fieldErrorsFromApi([
        {
          field: 'ownerDetails.address',
          code: 'REQUIRED',
          message: 'Address is required.',
        },
        {
          field: 'additionalParticipants.0.firstName',
          code: 'REQUIRED',
          message: 'First name is required.',
        },
        {
          field: 'trailId',
          code: 'UNSUPPORTED_TRAIL',
          message: 'Select a supported trail.',
        },
        {
          field: 'acceptedWaiverVersion',
          code: 'WAIVER_NOT_ACCEPTED',
          message: 'Agree to the waiver.',
        },
      ]),
    ).toEqual({
      acceptedWaiver: 'Agree to the waiver.',
      ownerAddress: 'Address is required.',
      'additionalParticipants.0.firstName': 'First name is required.',
      trailId: 'Select a supported trail.',
    })
  })
})

describe('formatting helpers', () => {
  it('formats API money without recalculating it', () => {
    expect(formatMoney({ amount: 550, currency: 'PHP' })).toBe('₱550')
  })
})

describe('manilaTodayIso', () => {
  it('uses the Asia/Manila date whatever the browser timezone', () => {
    expect(manilaTodayIso(new Date('2026-10-20T15:59:00Z'))).toBe('2026-10-20')
    expect(manilaTodayIso(new Date('2026-10-20T16:00:00Z'))).toBe('2026-10-21')
  })
})

describe('totalRangeLabel', () => {
  const trailWithEntrance = (entrancePerPerson: number) =>
    ({
      package: {
        price: { amount: 550, currency: 'PHP' },
        maximumParticipants: 5,
      },
      fees: { garbage: 20, environmental: 30, entrancePerPerson },
      paymentRequirement: { downpaymentPercent: 50 },
    }) as Trail

  it('shows the total from one hiker to a full group', () => {
    expect(totalRangeLabel(trailWithEntrance(50))).toBe('₱650 – ₱850')
  })

  it('shows one amount when group size does not change the total', () => {
    expect(totalRangeLabel(trailWithEntrance(0))).toBe('₱600')
  })
})

describe('bookingCosts', () => {
  const trail = {
    package: { price: { amount: 680, currency: 'PHP' } },
    fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
    paymentRequirement: { downpaymentPercent: 50 },
  } as never

  it('charges the entrance fee per person on top of the flat fees', () => {
    expect(bookingCosts(trail, 5)).toEqual({
      fees: { garbage: 20, environmental: 30, entrance: 250 },
      total: 980,
      downpayment: 490,
    })
  })
})
