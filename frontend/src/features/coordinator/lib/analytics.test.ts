import { describe, expect, it } from 'vitest'

import type { CoordinatorAnalytics } from '../../../lib/analytics-api'
import {
  analyticsPages,
  bookedValueRows,
  formatMinutes,
  formatPeso,
  monthLabel,
  pageFromParams,
  pageOf,
  presetRange,
  rangeFromParams,
  rangeProblem,
  trailColor,
  visitorRows,
} from './analytics'

describe('presetRange', () => {
  it.each([
    ['this-month', '2026-10-01'],
    ['last-3-months', '2026-08-01'],
    ['last-6-months', '2026-05-01'],
    ['this-year', '2026-01-01'],
  ] as const)('%s starts on %s and ends today', (preset, from) => {
    expect(presetRange(preset, '2026-10-20')).toEqual({
      from,
      to: '2026-10-20',
    })
  })

  it('crosses into the previous year', () => {
    expect(presetRange('last-6-months', '2026-02-10').from).toBe('2025-09-01')
  })
})

describe('rangeProblem', () => {
  it('accepts a year', () => {
    expect(rangeProblem({ from: '2026-01-01', to: '2026-12-31' })).toBeNull()
  })

  it('rejects missing, reversed, and too-long ranges', () => {
    expect(rangeProblem({ from: '', to: '2026-10-01' })).toMatch(/both/)
    expect(rangeProblem({ from: '2026-10-02', to: '2026-10-01' })).toMatch(
      /on or before/,
    )
    expect(rangeProblem({ from: '2025-01-01', to: '2026-10-01' })).toMatch(
      /one year/,
    )
  })
})

describe('rangeFromParams', () => {
  const read = (query: string) =>
    rangeFromParams(new URLSearchParams(query), '2026-10-20')

  it('uses a valid range from the URL', () => {
    expect(read('from=2026-09-01&to=2026-09-30')).toEqual({
      from: '2026-09-01',
      to: '2026-09-30',
    })
  })

  it.each([
    '',
    'from=2026-09-01',
    'from=soon&to=today',
    'from=2026-13-01&to=2026-13-02',
    'from=2026-10-02&to=2026-10-01',
  ])('falls back to the last six months for "%s"', (query) => {
    expect(read(query)).toEqual({ from: '2026-05-01', to: '2026-10-20' })
  })
})

describe('pageFromParams', () => {
  const read = (query: string) => pageFromParams(new URLSearchParams(query))

  it('reads the page from the URL', () => {
    expect(read('page=1')).toBe(1)
    expect(read(`page=${analyticsPages.length}`)).toBe(analyticsPages.length)
  })

  it.each(['', 'page=0', 'page=-1', 'page=99', 'page=1.5', 'page=two'])(
    'falls back to the first page for "%s"',
    (query) => {
      expect(read(query)).toBe(1)
    },
  )
})

describe('pageOf', () => {
  const items = ['a', 'b', 'c', 'd', 'e']

  it('splits a list into pages, the last one partly filled', () => {
    expect(pageOf(items, 1, 2)).toEqual({
      items: ['a', 'b'],
      page: 1,
      pageCount: 3,
      first: 1,
      last: 2,
    })
    expect(pageOf(items, 3, 2)).toEqual({
      items: ['e'],
      page: 3,
      pageCount: 3,
      first: 5,
      last: 5,
    })
  })

  it('stays on the last page when the list got shorter', () => {
    expect(pageOf(items, 9, 2).page).toBe(3)
  })
})

describe('formatting', () => {
  it('labels months and formats pesos and minutes', () => {
    expect(monthLabel('2026-10')).toBe('Oct 2026')
    expect(formatPeso(1780)).toBe('₱1,780')
    expect(formatMinutes(null)).toBe('—')
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(125)).toBe('2 h 5 min')
  })

  it('keeps trail colours by position and falls back to grey', () => {
    expect(trailColor(0)).toBe('#2a78d6')
    expect(trailColor(7)).toBe('#b3261e')
    expect(trailColor(8)).toBe('#8a9a92')
  })
})

describe('chart rows', () => {
  const analytics = {
    visitors: {
      total: 3,
      walkIns: 0,
      byMonth: [{ month: '2026-09', byTrail: { a: 1, b: 2 } }],
    },
    bookedValue: {
      total: 550,
      byMonth: [{ month: '2026-09', amount: 550 }],
    },
  } as unknown as CoordinatorAnalytics

  it('flattens visitors and booked value per month', () => {
    expect(visitorRows(analytics)).toEqual([{ label: 'Sep 2026', a: 1, b: 2 }])
    expect(bookedValueRows(analytics)).toEqual([
      { label: 'Sep 2026', amount: 550 },
    ])
  })
})
