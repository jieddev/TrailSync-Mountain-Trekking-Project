import type { TrailRating } from '../../../lib/trails-api'
import { noAverageLabel, ratingCountLabel } from '../lib/rating-text'
import Stars from './Stars'

// "4.6 ★★★★★ 25 ratings", or why there is no average yet.
export default function TrailRatingLabel({
  rating,
  className = '',
}: {
  rating: TrailRating | undefined
  className?: string
}) {
  if (!rating) return null
  return (
    <p
      className={`flex flex-wrap items-center gap-x-2 text-sm text-[#52675e] ${className}`}
    >
      {rating.average === null ? (
        <>
          <Stars value={0} />
          {noAverageLabel(rating)}
        </>
      ) : (
        <>
          <span className="font-bold text-[#173a2e]">
            {rating.average.toFixed(1)}
            <span className="sr-only"> out of 5 stars, </span>
          </span>
          <Stars value={rating.average} />
          {ratingCountLabel(rating.count)}
        </>
      )}
    </p>
  )
}
