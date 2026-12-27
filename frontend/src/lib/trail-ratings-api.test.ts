import { afterEach, describe, expect, it, vi } from 'vitest'

import { listMyTrailRatings, rateTrail } from './trail-ratings-api'

const rating = {
  trailId: 'trl_sulfatara',
  stars: 4,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
}

function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(body), { status }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('trail ratings API', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists the hiker’s own ratings', async () => {
    const fetchMock = stubFetch({ items: [rating] })
    await expect(listMyTrailRatings('token')).resolves.toEqual([rating])
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/trail-ratings/me',
      { method: 'GET', headers: { Authorization: 'Bearer token' } },
    )
  })

  it('saves the stars for one trail', async () => {
    const fetchMock = stubFetch(rating)
    await expect(rateTrail('token', 'trl/1', 4)).resolves.toEqual(rating)
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/trail-ratings/me/trl%2F1',
      {
        method: 'PUT',
        headers: {
          Authorization: 'Bearer token',
          'Content-Type': 'application/json',
        },
        body: '{"stars":4}',
      },
    )
  })
})
