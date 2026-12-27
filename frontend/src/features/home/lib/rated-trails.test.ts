import { describe, expect, it } from 'vitest'

import type { Trail } from '../../../lib/trails-api'
import { ratedTrails } from './rated-trails'

const trail = (
  name: string,
  average: number | null,
  count: number,
  rank: number | null = null,
) => ({ name, rating: { average, count, rank } }) as Trail

describe('ratedTrails', () => {
  it('lists ranked trails, then by number of ratings, then by name', () => {
    const trails = [
      trail('Unrated B', null, 0),
      trail('Second', 4.5, 9, 2),
      trail('One rating', null, 1),
      trail('Unrated A', null, 0),
      trail('Two ratings', null, 2),
      trail('First', 4.5, 4, 1),
    ]
    expect(ratedTrails(trails).map((item) => item.name)).toEqual([
      'First',
      'Second',
      'Two ratings',
      'One rating',
      'Unrated A',
      'Unrated B',
    ])
  })

  it('leaves out trails from an API without ratings', () => {
    expect(ratedTrails([{ name: 'Peak' } as Trail])).toEqual([])
  })
})
