import { describe, expect, it } from 'vitest'

import {
  formatPhotoLocation,
  formatPhotoTime,
  formatTrailDistance,
  photoMapUrl,
} from './trek-photos'

describe('formatPhotoTime', () => {
  it('shows the date and the exact time in Manila', () => {
    // 02:15:30 UTC is 10:15:30 AM in Manila (UTC+8).
    expect(formatPhotoTime('2026-11-01T02:15:30Z')).toBe(
      'Sun, Nov 1, 2026 · 10:15:30 AM',
    )
    // Late UTC evening is already the next day in Manila.
    expect(formatPhotoTime('2026-10-31T23:05:00Z')).toBe(
      'Sun, Nov 1, 2026 · 7:05:00 AM',
    )
  })
})

describe('photo location', () => {
  const location = { latitude: 11.0812, longitude: 124.7301, accuracyM: 7.6 }

  it('shows the coordinates and how accurate they are', () => {
    expect(formatPhotoLocation(location)).toBe('11.08120, 124.73010 · ±8 m')
    expect(formatPhotoLocation({ ...location, accuracyM: null })).toBe(
      '11.08120, 124.73010',
    )
  })

  it('links to the spot in Google Maps', () => {
    expect(photoMapUrl(location)).toBe(
      'https://www.google.com/maps/search/?api=1&query=11.0812,124.7301',
    )
  })
})

describe('formatTrailDistance', () => {
  it('says how far along the trail, in m or km', () => {
    expect(formatTrailDistance(0)).toBe('0 m along the trail')
    expect(formatTrailDistance(649.6)).toBe('650 m along the trail')
    expect(formatTrailDistance(1840)).toBe('1.8 km along the trail')
  })
})
