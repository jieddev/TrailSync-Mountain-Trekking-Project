import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  listCoordinatorTrailReviews,
  listLatestTrailReviews,
  listTrailReviews,
  setTrailReviewHidden,
} from './trail-reviews-api'

const review = { id: 'rating-1', reviewer: 'Ana S.', stars: 5 }

function stubFetch(body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(Response.json(body))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('trail reviews API', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('lists public reviews without signing in', async () => {
    const fetchMock = stubFetch({ items: [review] })
    await expect(listTrailReviews('trl/1')).resolves.toEqual([review])
    fetchMock.mockResolvedValue(Response.json({ items: [review] }))
    await expect(listLatestTrailReviews()).resolves.toEqual([review])
    expect(fetchMock.mock.calls).toEqual([
      [
        'http://localhost:3000/api/v1/trails/trl%2F1/reviews',
        { method: 'GET', headers: {} },
      ],
      [
        'http://localhost:3000/api/v1/trail-reviews/latest',
        { method: 'GET', headers: {} },
      ],
    ])
  })

  it('lists reviews for the coordinator', async () => {
    const fetchMock = stubFetch({ items: [review] })
    await expect(listCoordinatorTrailReviews('token')).resolves.toEqual([
      review,
    ])
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:3000/api/v1/coordinator/trail-reviews',
      { method: 'GET', headers: { Authorization: 'Bearer token' } },
    )
  })

  it.each([
    [true, 'hide'],
    [false, 'restore'],
  ])('sets hidden to %s', async (hidden, action) => {
    const fetchMock = stubFetch(review)
    await setTrailReviewHidden('token', 'rating-1', hidden)
    expect(fetchMock).toHaveBeenCalledWith(
      `http://localhost:3000/api/v1/coordinator/trail-reviews/rating-1/${action}`,
      { method: 'POST', headers: { Authorization: 'Bearer token' } },
    )
  })
})
