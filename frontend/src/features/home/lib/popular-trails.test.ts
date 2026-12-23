import { describe, expect, it } from 'vitest'

import type { Trail } from '../../../lib/trails-api'
import { popularTrails } from './popular-trails'

const trail = (slug: string, popularityRank: number | null = null) =>
  ({ id: `trl_${slug}`, slug, popularityRank }) as Trail

const popularSlugs = (...trails: Trail[]) =>
  popularTrails(trails).map((item) => item.slug)

describe('popularTrails', () => {
  it('shows Mt. Malingatong and Sulfatara until bookings rank the trails', () => {
    expect(
      popularSlugs(
        trail('alto-peak'),
        trail('lake-janagdan'),
        trail('mt-malingatong'),
        trail('sulfatara'),
      ),
    ).toEqual(['mt-malingatong', 'sulfatara'])
  })

  it('shows the two most booked trails once they are ranked', () => {
    expect(
      popularSlugs(
        trail('alto-peak', 2),
        trail('lake-janagdan', 1),
        trail('mt-malingatong', 3),
        trail('sulfatara'),
      ),
    ).toEqual(['lake-janagdan', 'alto-peak'])
  })

  it('tops up a single ranked trail without repeating it', () => {
    expect(
      popularSlugs(
        trail('alto-peak'),
        trail('mt-malingatong'),
        trail('sulfatara', 1),
      ),
    ).toEqual(['sulfatara', 'mt-malingatong'])
  })

  it('uses other trails when a favorite is retired', () => {
    expect(popularSlugs(trail('alto-peak'), trail('sulfatara'))).toEqual([
      'sulfatara',
      'alto-peak',
    ])
  })
})
