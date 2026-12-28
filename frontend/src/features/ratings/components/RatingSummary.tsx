import type { StarCounts, TrailRating } from '../../../lib/trails-api'
import { noAverageLabel, ratingCountLabel } from '../lib/rating-text'
import Stars from './Stars'

const STARS = [5, 4, 3, 2, 1] as const

// The average in large type, beside how many hikers gave each number of stars.
export default function RatingSummary({ rating }: { rating: TrailRating }) {
  if (rating.average === null || rating.byStars === null)
    return (
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#52675e]">
        <Stars size="size-5" value={0} />
        {noAverageLabel(rating)}
      </p>
    )

  return (
    <div className="flex items-center gap-6 sm:gap-8">
      <div className="shrink-0">
        <p className="font-serif text-6xl font-bold leading-none tracking-[-0.05em] text-[#002d20]">
          {rating.average.toFixed(1)}
          <span className="sr-only"> out of 5 stars</span>
        </p>
        <Stars className="mt-3" size="size-[18px]" value={rating.average} />
        <p className="mt-1 text-sm text-[#52675e]">
          {ratingCountLabel(rating.count)}
        </p>
      </div>
      <StarBars byStars={rating.byStars} total={rating.count} />
    </div>
  )
}

function StarBars({ byStars, total }: { byStars: StarCounts; total: number }) {
  return (
    <ul className="grid min-w-0 flex-1 gap-1.5">
      {STARS.map((stars) => {
        const count = byStars[stars]
        return (
          <li key={stars}>
            <span className="sr-only">
              {`${stars} ${stars === 1 ? 'star' : 'stars'}: ${ratingCountLabel(count)}`}
            </span>
            <span
              aria-hidden="true"
              className="flex items-center gap-3 text-xs font-semibold tabular-nums text-[#52675e]"
            >
              <span className="w-2">{stars}</span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#e7ece8]">
                <span
                  className="block h-full rounded-full bg-[#477a69]"
                  style={{ width: `${(count / total) * 100}%` }}
                />
              </span>
              <span className="min-w-5 text-right">{count}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
