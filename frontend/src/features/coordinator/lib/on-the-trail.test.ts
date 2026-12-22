import { describe, expect, it } from 'vitest'

import type { TrekOnTrail } from '../../../lib/live-treks-api'
import { formatDuration, groupByTrail, trailGroupsLabel } from './on-the-trail'

const now = new Date('2026-11-01T02:00:00Z')

const trek = (bookingId: string, slug: string, name: string): TrekOnTrail => ({
  bookingId,
  trail: { id: `trl_${slug}`, slug, name },
  guide: { id: 'g-1', fullName: 'Juan' },
  trekStartedAt: '2026-11-01T01:00:00Z',
  participantCount: 4,
})

describe('on the trail helpers', () => {
  it('formats how long a group has been on the trail', () => {
    expect(formatDuration('2026-11-01T01:59:30Z', now)).toBe('just started')
    expect(formatDuration('2026-11-01T01:15:00Z', now)).toBe('45 min')
    expect(formatDuration('2026-11-01T01:00:00Z', now)).toBe('1 h')
    expect(formatDuration('2026-11-01T00:55:00Z', now)).toBe('1 h 5 min')
  })

  it('groups treks under their trail, keeping their order', () => {
    const groups = groupByTrail([
      trek('b1', 'sulfatara', 'Sulfatara'),
      trek('b2', 'alto-peak', 'Alto Peak'),
      trek('b3', 'sulfatara', 'Sulfatara'),
    ])
    expect(
      groups.map((group) => [
        group.trail.name,
        group.treks.map((t) => t.bookingId),
      ]),
    ).toEqual([
      ['Alto Peak', ['b2']],
      ['Sulfatara', ['b1', 'b3']],
    ])
  })

  it('labels a trail with its number of groups', () => {
    expect(trailGroupsLabel('Alto Peak', 1)).toBe('Alto Peak · 1 group')
    expect(trailGroupsLabel('Sulfatara', 3)).toBe('Sulfatara · 3 groups')
  })
})
