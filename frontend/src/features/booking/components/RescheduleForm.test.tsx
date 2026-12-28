// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { afterEach, describe, expect, it } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import type { Booking } from '../../../lib/bookings-api'
import RescheduleForm from './RescheduleForm'

const user = { getIdToken: async () => 'token' } as User

function openForm(scheduledTime: string) {
  const booking = {
    id: 'booking-1',
    scheduledTime,
    earliestBookingDate: '2027-01-02',
  } as Booking
  render(
    <AuthContext value={{ user, isLoading: false }}>
      <RescheduleForm booking={booking} onRescheduled={() => {}} />
    </AuthContext>,
  )
  return screen.getByLabelText<HTMLSelectElement>('New start time')
}

describe('RescheduleForm start time', () => {
  afterEach(cleanup)

  it('offers every hour from 8 AM to 1 PM and keeps the current time', () => {
    const time = openForm('09:00')
    expect(time.value).toBe('09:00')
    expect(
      within(time)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Select a start time',
      '8:00 AM',
      '9:00 AM',
      '10:00 AM',
      '11:00 AM',
      '12:00 PM',
      '1:00 PM',
    ])
  })

  it('asks for a new time when the booking was made for a later hour', () => {
    expect(openForm('15:00').value).toBe('')
  })
})
