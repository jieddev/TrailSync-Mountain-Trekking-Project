import { RATINGS_NEEDED, type TrailRating } from '../../../lib/trails-api'

export function ratingCountLabel(count: number) {
  return `${count} ${count === 1 ? 'rating' : 'ratings'}`
}

// Why a trail has no average yet.
export function noAverageLabel(rating: TrailRating) {
  return rating.count === 0
    ? 'No ratings yet'
    : `Not enough ratings yet (${rating.count} of ${RATINGS_NEEDED})`
}

const reviewDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

export function formatReviewDate(iso: string) {
  return reviewDate.format(new Date(iso))
}
