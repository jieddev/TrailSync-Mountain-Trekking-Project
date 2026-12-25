import { describe, expect, it } from 'vitest'

import type { Trail } from '../../../lib/trails-api'
import { exploreTrails } from './explore-trails'

const trail = (slug: string) =>
  ({ id: `trl_${slug}`, slug, name: slug.toUpperCase() }) as Trail

describe('exploreTrails', () => {
  it('lists every catalog trail, those with a mapped route first', () => {
    expect(
      exploreTrails([
        trail('kwaknit-falls'),
        trail('mt-aslum'),
        trail('sulfatara'),
      ]),
    ).toEqual([
      { slug: 'sulfatara', name: 'SULFATARA' },
      { slug: 'kwaknit-falls', name: 'KWAKNIT-FALLS' },
      { slug: 'mt-aslum', name: 'MT-ASLUM' },
    ])
  })

  it('falls back to the mapped trails without the catalog', () => {
    expect(exploreTrails([]).map((item) => item.slug)).toEqual([
      'sulfatara',
      'mt-malingatong',
      'alto-peak',
      'lake-janagdan',
    ])
  })
})
