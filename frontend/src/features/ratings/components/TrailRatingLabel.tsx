import { RATINGS_NEEDED, type TrailRating } from '../../../lib/trails-api'

// "★ 4.6 (25 ratings)", or why there is no average yet.
export default function TrailRatingLabel({
  rating,
  className = '',
}: {
  rating: TrailRating | undefined
  className?: string
}) {
  if (!rating) return null
  if (rating.average === null)
    return (
      <p className={`text-sm text-[#52675e] ${className}`}>
        {rating.count === 0
          ? 'No ratings yet'
          : `Not enough ratings yet (${rating.count} of ${RATINGS_NEEDED})`}
      </p>
    )
  return (
    <p className={`text-sm text-[#52675e] ${className}`}>
      <span aria-hidden="true" className="text-[#b97700]">
        ★
      </span>{' '}
      <span className="font-bold text-[#173a2e]">
        {rating.average.toFixed(1)}
        <span className="sr-only"> out of 5 stars</span>
      </span>{' '}
      ({rating.count} {rating.count === 1 ? 'rating' : 'ratings'})
    </p>
  )
}
