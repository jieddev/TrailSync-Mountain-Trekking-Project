import { describe, expect, it } from 'vitest'

import { dayLabel } from './day-label'

describe('dayLabel', () => {
  it('names today and dates the other days', () => {
    expect(dayLabel('2026-10-28', '2026-10-28')).toBe('Today')
    expect(dayLabel('2026-10-29', '2026-10-28')).toBe('Thu, Oct 29')
  })
})
