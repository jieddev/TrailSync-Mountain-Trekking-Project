import { describe, expect, it } from 'vitest'

import type { Booking } from '../../../lib/bookings-api'
import { canRateTrek, pickTrekToRate } from './rate-trek'

function trek(
  id: string,
  trailId: string,
  scheduledDate: string,
  status: Booking['status'] = 'COMPLETED',
  attendance: 'PRESENT' | 'ABSENT' | null = 'PRESENT',
) {
  return {
    id,
    status,
    scheduledDate,
    scheduledTime: '07:00',
    trail: { id: trailId, name: trailId },
    participants: [{ kind: 'BOOKING_OWNER', attendance }],
  } as Booking
}

describe('canRateTrek', () => {
  it('needs a completed trek', () => {
    expect(canRateTrek(trek('a', 'peak', '2026-11-01'))).toBe(true)
    expect(canRateTrek(trek('a', 'peak', '2026-11-01', 'IN_PROGRESS'))).toBe(
      false,
    )
  })

  it('refuses a hiker who was marked absent, but not one never marked', () => {
    const date = '2026-11-01'
    expect(canRateTrek(trek('a', 'peak', date, 'COMPLETED', 'ABSENT'))).toBe(
      false,
    )
    expect(canRateTrek(trek('a', 'peak', date, 'COMPLETED', null))).toBe(true)
  })
})

describe('pickTrekToRate', () => {
  it('picks the latest completed trek on a trail not rated yet', () => {
    const bookings = [
      trek('older', 'falls', '2026-11-01'),
      trek('latest', 'peak', '2026-11-20'),
      trek('middle', 'lake', '2026-11-10'),
      trek('upcoming', 'summit', '2026-12-30', 'CONFIRMED'),
    ]
    expect(pickTrekToRate(bookings, [])?.id).toBe('latest')
    expect(pickTrekToRate(bookings, [{ trailId: 'peak' }])?.id).toBe('middle')
  })

  it('returns null when every completed trail is rated', () => {
    const bookings = [
      trek('first', 'peak', '2026-11-01'),
      trek('again', 'peak', '2026-11-20'),
    ]
    expect(pickTrekToRate(bookings, [{ trailId: 'peak' }])).toBeNull()
    expect(pickTrekToRate([], [])).toBeNull()
  })
})
