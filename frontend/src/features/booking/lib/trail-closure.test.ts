import { describe, expect, it } from 'vitest'

import { closedPhrase, closureDuration } from './trail-closure'

describe('closureDuration', () => {
  const closure = { startDate: '2026-10-29', endDate: '2026-11-02' }

  it.each([
    ['2026-10-20', '5 days'],
    ['2026-10-29', '5 days'],
    // Today counts as one of the days left.
    ['2026-11-01', '5 days, 2 days left'],
    ['2026-11-02', '5 days, last day today'],
    ['2026-11-03', '5 days'],
  ])('on %s says "%s"', (today, text) => {
    expect(closureDuration(closure, today)).toBe(text)
  })

  it('says "1 day" for a single day', () => {
    const day = { startDate: '2026-10-29', endDate: '2026-10-29' }
    expect(closureDuration(day, '2026-10-29')).toBe('1 day')
  })
})

describe('closedPhrase', () => {
  it('names maintenance and weather, and leaves the rest to the reason', () => {
    expect(closedPhrase({ type: 'MAINTENANCE' })).toBe('closed for maintenance')
    expect(closedPhrase({ type: 'WEATHER' })).toBe('closed for bad weather')
    expect(closedPhrase({ type: 'OTHER' })).toBe('closed')
  })
})
