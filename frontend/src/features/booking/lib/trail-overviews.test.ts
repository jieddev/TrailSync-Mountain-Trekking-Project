import { describe, expect, it } from 'vitest'

import { TRAIL_PREVIEWS } from '../../home/trail-previews'
import { trailOverview } from './trail-overviews'
import { bookingPhotoUrl, trailPhotoUrl } from './trail-photos'

const newTrailsWithPhotos = [
  'malingatong-summit',
  'mt-aslum',
  'mag-aso-falls',
  'alindahaw-falls',
]

describe('booking page trail content', () => {
  it.each([
    ...TRAIL_PREVIEWS.map((preview) => preview.id),
    ...newTrailsWithPhotos,
  ])('has a description and its own photo for %s', (slug) => {
    expect(trailOverview(slug)).toBeDefined()
    expect(bookingPhotoUrl(slug)).toContain(`booking/${slug}`)
    expect(trailPhotoUrl(slug) ?? '').not.toContain('booking/')
  })

  it('describes Kwaknit Falls, which has no photo yet', () => {
    expect(trailOverview('kwaknit-falls')).toBeDefined()
  })

  it('has nothing for a trail without content', () => {
    expect(trailOverview('unknown-trail')).toBeUndefined()
    expect(bookingPhotoUrl('unknown-trail')).toBeUndefined()
  })
})
