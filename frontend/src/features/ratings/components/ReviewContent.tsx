import type { TrailReview } from '../../../lib/trail-reviews-api'
import { formatReviewDate } from '../lib/rating-text'
import Stars from './Stars'

// Who wrote a review, their stars, and what they said.
export default function ReviewContent({ review }: { review: TrailReview }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-[#e8f1eb] text-sm font-bold text-[#006b43]"
        >
          {review.reviewer.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="wrap-anywhere text-sm font-bold text-[#173a2e]">
            {review.reviewer}
          </p>
          <p className="flex items-center gap-1 text-xs text-[#52675e]">
            <svg
              aria-hidden="true"
              className="size-3.5 text-[#008755]"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.4}
              viewBox="0 0 24 24"
            >
              <path
                d="m5 12.5 4.5 4.5L19 7.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Completed this trail
          </p>
        </div>
      </div>
      <p className="mt-3 flex items-center gap-2 text-xs text-[#52675e]">
        <span className="sr-only">{review.stars} out of 5 stars, </span>
        <Stars value={review.stars} />
        {formatReviewDate(review.commentedAt)}
      </p>
      <p className="mt-2 whitespace-pre-line wrap-anywhere text-sm leading-6 text-[#173a2e]">
        {review.comment}
      </p>
    </>
  )
}
