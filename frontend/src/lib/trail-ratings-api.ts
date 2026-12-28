import { requestJson } from './api'

// A hiker's own stars (1–5) for a trail they completed, and their review.
export type MyTrailRating = {
  trailId: string
  stars: number
  comment: string | null
  // True while a coordinator hides the comment from the public.
  commentHidden: boolean
  createdAt: string
  // When the stars last changed.
  updatedAt: string
}

export type MyTrailRatings = {
  // How the public sees the hiker on a review, such as "Ana S.". Missing only
  // while an API from before reviews is still being replaced; it can't save them.
  reviewerName?: string
  items: MyTrailRating[]
}

export function getMyTrailRatings(idToken: string) {
  return requestJson<MyTrailRatings>(
    '/api/v1/trail-ratings/me',
    { idToken },
    'Could not load your ratings.',
  )
}

// Rates a trail, or changes the hiker's earlier rating of it. A blank comment
// removes the review.
export function rateTrail(
  idToken: string,
  trailId: string,
  rating: { stars: number; comment: string },
) {
  return requestJson<MyTrailRating>(
    `/api/v1/trail-ratings/me/${encodeURIComponent(trailId)}`,
    { idToken, method: 'PUT', body: rating },
    'Could not save your rating.',
  )
}
