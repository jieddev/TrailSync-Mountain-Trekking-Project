import { requestJson } from './api'

// A hiker's own stars (1–5) for a trail they completed.
export type MyTrailRating = {
  trailId: string
  stars: number
  createdAt: string
  // When the stars last changed.
  updatedAt: string
}

export async function listMyTrailRatings(idToken: string) {
  const { items } = await requestJson<{ items: MyTrailRating[] }>(
    '/api/v1/trail-ratings/me',
    { idToken },
    'Could not load your ratings.',
  )
  return items
}

// Rates a trail, or changes the hiker's earlier rating of it.
export function rateTrail(idToken: string, trailId: string, stars: number) {
  return requestJson<MyTrailRating>(
    `/api/v1/trail-ratings/me/${encodeURIComponent(trailId)}`,
    { idToken, method: 'PUT', body: { stars } },
    'Could not save your rating.',
  )
}
