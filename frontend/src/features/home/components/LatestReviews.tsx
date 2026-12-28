import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import {
  listLatestTrailReviews,
  type LatestTrailReview,
} from '../../../lib/trail-reviews-api'
import ReviewContent from '../../ratings/components/ReviewContent'

// The newest written reviews. An extra, so it stays hidden when there are none
// or loading fails.
export default function LatestReviews() {
  const [reviews, setReviews] = useState<LatestTrailReview[]>([])

  useEffect(() => {
    let isCurrent = true
    listLatestTrailReviews()
      .then((items) => {
        if (isCurrent) setReviews(items)
      })
      .catch(() => {})
    return () => {
      isCurrent = false
    }
  }, [])

  if (!reviews.length) return null

  return (
    <div className="mt-2 border-t border-[#e7ece8] pt-5">
      <h3
        className="text-sm font-bold text-[#173a2e]"
        id="latest-reviews-title"
      >
        Latest reviews
      </h3>
      <ul
        aria-labelledby="latest-reviews-title"
        className="mt-3 grid gap-4 md:grid-cols-2"
      >
        {reviews.map((review) => (
          <li
            className="flex min-w-0 flex-col rounded-xl border border-[#e7ece8] bg-[#f9fbf9] p-5"
            key={review.id}
          >
            <ReviewContent review={review} />
            <p className="mt-auto pt-3">
              <Link
                className="rounded-sm text-sm font-bold text-[#007e4f] hover:text-[#006b43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                to={`/trails/${encodeURIComponent(review.trail.slug)}#reviews`}
              >
                {review.trail.name}
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}
