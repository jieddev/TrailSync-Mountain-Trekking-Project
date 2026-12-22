import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from './api'
import { listTreksOnTrail } from './live-treks-api'

function stubFetch(body: unknown, status = 200) {
  const fetchMock = vi
    .fn()
    .mockImplementation(
      async () => new Response(JSON.stringify(body), { status }),
    )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('treks on the trail API', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists the treks in progress with the coordinator token', async () => {
    const trek = { bookingId: 'booking-1', trekStartedAt: null }
    const fetchMock = stubFetch({ items: [trek] })
    await expect(listTreksOnTrail('token')).resolves.toEqual([trek])
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/coordinator/live-treks',
      { method: 'GET', headers: { Authorization: 'Bearer token' } },
    )
  })

  it('throws an ApiError with a safe message', async () => {
    stubFetch({ error: { code: 'FORBIDDEN' } }, 403)
    await expect(listTreksOnTrail('token')).rejects.toEqual(
      new ApiError('Could not load the groups on the trail.', 403, 'FORBIDDEN'),
    )
  })
})
