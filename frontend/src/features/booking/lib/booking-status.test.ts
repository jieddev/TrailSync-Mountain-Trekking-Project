import { describe, expect, it } from 'vitest'

import type { Booking } from '../../../lib/bookings-api'
import {
  balanceStatusLabel,
  bookingStatusLabel,
  canCancel,
  downpaymentStatusLabel,
} from './booking-status'

describe('booking status labels', () => {
  it('describes a new booking request', () => {
    const booking = {
      status: 'PENDING_CONFIRMATION',
      downpaymentStatus: 'PENDING_VERIFICATION',
    } as const
    expect(bookingStatusLabel(booking).label).toBe('Awaiting confirmation')
    expect(downpaymentStatusLabel(booking).label).toBe('Receipt under review')
  })

  it('describes a confirmed booking', () => {
    const booking = {
      status: 'CONFIRMED',
      downpaymentStatus: 'VERIFIED',
    } as const
    expect(bookingStatusLabel(booking).label).toBe('Confirmed')
    expect(downpaymentStatusLabel(booking).label).toBe('Downpayment verified')
  })

  it('describes a rescheduled booking that keeps its downpayment credit', () => {
    const booking = {
      status: 'PENDING_CONFIRMATION',
      downpaymentStatus: 'VERIFIED',
    } as const
    expect(bookingStatusLabel(booking).label).toBe(
      'Reschedule awaiting confirmation',
    )
    expect(downpaymentStatusLabel(booking).label).toBe(
      'Downpayment credit kept',
    )
  })

  it('describes check-in, dispatch, and completion', () => {
    const at = (
      status: 'CHECKED_IN' | 'GUIDE_ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED',
    ) => ({ status, downpaymentStatus: 'VERIFIED' }) as const
    expect(bookingStatusLabel(at('CHECKED_IN'))).toEqual({
      label: 'Checked in · waiting for guide',
      tone: 'pending',
    })
    expect(bookingStatusLabel(at('GUIDE_ASSIGNED')).label).toBe(
      'Guide assigned',
    )
    expect(bookingStatusLabel(at('IN_PROGRESS')).label).toBe('On the trail')
    expect(bookingStatusLabel(at('COMPLETED')).label).toBe('Completed')
    for (const status of [
      'CHECKED_IN',
      'GUIDE_ASSIGNED',
      'IN_PROGRESS',
      'COMPLETED',
    ] as const) {
      expect(downpaymentStatusLabel(at(status)).label).toBe(
        'Downpayment verified',
      )
    }
  })

  it('asks the hiker to upload again after a rejected receipt', () => {
    const booking = {
      status: 'PENDING_CONFIRMATION',
      downpaymentStatus: 'REJECTED',
    } as const
    expect(bookingStatusLabel(booking)).toEqual({
      label: 'Payment needs attention',
      tone: 'declined',
    })
    expect(downpaymentStatusLabel(booking)).toEqual({
      label: 'Receipt rejected · upload a new one',
      tone: 'declined',
    })
  })

  it('names a full payment as such', () => {
    expect(
      downpaymentStatusLabel({
        status: 'CONFIRMED',
        downpaymentStatus: 'VERIFIED',
        payment: { option: 'FULL' },
      }).label,
    ).toBe('Full payment verified')
  })

  it('tracks the cash balance only for 50% bookings', () => {
    const payment = (
      balanceDueOnSite: number,
      balanceCollectedAt: string | null,
    ) => ({ payment: { balanceDueOnSite, balanceCollectedAt } }) as never
    expect(balanceStatusLabel(payment(0, null))).toBeNull()
    expect(balanceStatusLabel(payment(275, null))?.label).toBe(
      'Balance due at check-in',
    )
    expect(
      balanceStatusLabel(payment(275, '2026-11-20T00:00:00Z'))?.label,
    ).toBe('Balance paid at check-in')
  })
})

describe('cancelling a booking', () => {
  const booking = (
    status: Booking['status'],
    option: 'DOWNPAYMENT' | 'FULL',
  ) => ({
    status,
    payment: { option },
  })

  it('lets a downpayment booking be cancelled before check-in', () => {
    expect(canCancel(booking('PENDING_CONFIRMATION', 'DOWNPAYMENT'))).toBe(true)
    expect(canCancel(booking('CONFIRMED', 'DOWNPAYMENT'))).toBe(true)
  })

  it('never lets a booking paid in full be cancelled', () => {
    expect(canCancel(booking('PENDING_CONFIRMATION', 'FULL'))).toBe(false)
    expect(canCancel(booking('CONFIRMED', 'FULL'))).toBe(false)
  })

  it('stops cancelling once the group is checked in', () => {
    for (const status of [
      'CHECKED_IN',
      'GUIDE_ASSIGNED',
      'IN_PROGRESS',
      'COMPLETED',
      'CANCELLED',
    ] as const) {
      expect(canCancel(booking(status, 'DOWNPAYMENT'))).toBe(false)
    }
  })

  it('says a cancelled booking keeps its downpayment', () => {
    for (const downpaymentStatus of [
      'VERIFIED',
      'PENDING_VERIFICATION',
      'REJECTED',
    ] as const) {
      const booking = {
        status: 'CANCELLED',
        downpaymentStatus,
        payment: { option: 'DOWNPAYMENT' },
      } as const
      expect(bookingStatusLabel(booking)).toEqual({
        label: 'Cancelled',
        tone: 'declined',
      })
      expect(downpaymentStatusLabel(booking)).toEqual({
        label: 'Downpayment not refunded',
        tone: 'declined',
      })
    }
  })

  it('owes no balance on a cancelled booking', () => {
    expect(
      balanceStatusLabel({
        status: 'CANCELLED',
        payment: { balanceDueOnSite: 300, balanceCollectedAt: null },
      } as never),
    ).toBeNull()
  })
})
