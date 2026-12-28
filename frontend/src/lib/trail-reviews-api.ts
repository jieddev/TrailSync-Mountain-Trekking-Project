import { requestJson } from './api'

// A hiker's written review with their stars, as the public sees it.
export type TrailReview = {
  id: string
  // First name and last initial, such as "Ana S.".
  reviewer: string
  stars: number
  comment: string
  commentedAt: string
}

export type LatestTrailReview = TrailReview & {
  trail: { id: string; slug: string; name: string }
}

export type CoordinatorTrailReview = TrailReview & {
  trail: { id: string; name: string }
  // Set while the comment is hidden from the public.
  hiddenAt: string | null
  hiddenBy: { id: string; fullName: string } | null
}

// The server's maximum (backend/src/lib/trail-reviews.ts).
export const MAX_COMMENT_LENGTH = 500

// Newest first. No sign-in needed.
export async function listTrailReviews(trailId: string) {
  const { items } = await requestJson<{ items: TrailReview[] }>(
    `/api/v1/trails/${encodeURIComponent(trailId)}/reviews`,
    {},
    'Could not load the reviews.',
  )
  return items
}

// The newest reviews of any trail, for the home page. No sign-in needed.
export async function listLatestTrailReviews() {
  const { items } = await requestJson<{ items: LatestTrailReview[] }>(
    '/api/v1/trail-reviews/latest',
    {},
    'Could not load the latest reviews.',
  )
  return items
}

const coordinatorPath = '/api/v1/coordinator/trail-reviews'

// Every written review, hidden ones included, newest first.
export async function listCoordinatorTrailReviews(idToken: string) {
  const { items } = await requestJson<{ items: CoordinatorTrailReview[] }>(
    coordinatorPath,
    { idToken },
    'Could not load the trail reviews.',
  )
  return items
}

// Hides or restores the comment. Its stars always count.
export function setTrailReviewHidden(
  idToken: string,
  reviewId: string,
  hidden: boolean,
) {
  return requestJson<CoordinatorTrailReview>(
    `${coordinatorPath}/${encodeURIComponent(reviewId)}/${hidden ? 'hide' : 'restore'}`,
    { idToken, method: 'POST' },
    'Could not change this review.',
  )
}
