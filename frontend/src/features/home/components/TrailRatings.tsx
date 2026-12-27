import { Link } from 'react-router-dom'

import {
  RATINGS_NEEDED,
  type StarCounts,
  type Trail,
} from '../../../lib/trails-api'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
import { ratedTrails } from '../lib/rated-trails'

// Every trail by what hikers thought of it. Popular trails is separate: it
// counts bookings.
export default function TrailRatings({ trails }: { trails: Trail[] }) {
  const rated = ratedTrails(trails)
  if (!rated.length) return null

  return (
    <section
      aria-labelledby="ratings-title"
      className="min-w-0 rounded-2xl border border-[#d5e1da] bg-white p-4 sm:p-6"
    >
      <h2
        className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
        id="ratings-title"
      >
        Trail ratings
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#52675e]">
        Stars from hikers who completed each trail. Averages appear from{' '}
        {RATINGS_NEEDED} ratings.
      </p>
      <ol
        aria-label="Trails by rating"
        className="mt-3 divide-y divide-[#e7ece8]"
      >
        {rated.map(({ id, slug, name, rating }) => (
          <li
            className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3"
            key={id}
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e8f1eb] text-sm font-bold text-[#006b43]">
              {rating.rank === null ? (
                <>
                  <span aria-hidden="true">–</span>
                  <span className="sr-only">Not ranked</span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">{rating.rank}</span>
                  <span className="sr-only">{`Rank ${rating.rank}`}</span>
                </>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <Link
                className="rounded-sm font-bold text-[#173a2e] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                to={`/trails/${encodeURIComponent(slug)}`}
              >
                {name}
              </Link>
              <TrailRatingLabel rating={rating} />
            </div>
            {rating.byStars && (
              <StarBreakdown byStars={rating.byStars} total={rating.count} />
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}

const STARS = [5, 4, 3, 2, 1] as const

// How many hikers gave each number of stars.
function StarBreakdown({
  byStars,
  total,
}: {
  byStars: StarCounts
  total: number
}) {
  return (
    <ul className="grid w-full grid-cols-5 gap-2 sm:w-64">
      {STARS.map((stars) => {
        const count = byStars[stars]
        return (
          <li className="text-xs text-[#52675e]" key={stars}>
            <span className="sr-only">
              {`${stars} ${stars === 1 ? 'star' : 'stars'}: ${count} ${count === 1 ? 'rating' : 'ratings'}`}
            </span>
            <span aria-hidden="true">
              <span className="flex justify-between tabular-nums">
                <span>{stars}★</span>
                <span className="font-bold text-[#173a2e]">{count}</span>
              </span>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-[#e7ece8]">
                <span
                  className="block h-full rounded-full bg-[#477a69]"
                  style={{ width: `${(count / total) * 100}%` }}
                />
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
