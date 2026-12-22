import { describe, expect, it } from 'vitest'

import { searchByTrekNumber } from './trek-search'

const treks = [
  { trekNumber: 'TRK-2026-0001' },
  { trekNumber: 'TRK-2026-0012' },
  { trekNumber: null },
]

describe('searchByTrekNumber', () => {
  it('returns everything for a blank query', () => {
    expect(searchByTrekNumber(treks, '  ')).toEqual(treks)
  })

  it('finds a full or partial number, ignoring case and separators', () => {
    for (const query of ['TRK-2026-0012', 'trk 2026 0012', '0012']) {
      expect(searchByTrekNumber(treks, query)).toEqual([treks[1]])
    }
  })

  it('returns nothing when no number matches', () => {
    expect(searchByTrekNumber(treks, '9999')).toEqual([])
  })
})
