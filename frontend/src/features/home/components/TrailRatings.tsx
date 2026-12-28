import { Link } from 'react-router-dom'

import { RATINGS_NEEDED, type Trail } from '../../../lib/trails-api'
import TrailPhoto from '../../booking/components/TrailPhoto'
import { trailPhotoUrl } from '../../booking/lib/trail-photos'
import RatingSummary from '../../ratings/components/RatingSummary'
import Stars from '../../ratings/components/Stars'
import TrailRatingLabel from '../../ratings/components/TrailRatingLabel'
import { ratedTrails, type RatedTrail } from '../lib/rated-trails'
import { secondaryLinkClass } from '../lib/ui'
import LatestReviews from './LatestReviews'

const reviewsPath = (trail: Trail) =>
  `/trails/${encodeURIComponent(trail.slug)}#reviews`

// What hikers thought of each trail, best rated first. Popular trails is
// separate: it counts bookings.
export default function TrailRatings({ trails }: { trails: Trail[] }) {
  const rated = ratedTrails(trails)
  if (!rated.length) return null
  const [top, ...others] = rated.filter((trail) => trail.rating.rank !== null)
  const waiting = rated.filter((trail) => trail.rating.rank === null)

  return (
    <section
      aria-labelledby="ratings-title"
      className="min-w-0 rounded-2xl border border-[#d5e1da] bg-white p-4 sm:p-6"
    >
      <h2
        className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
        id="ratings-title"
      >
        Ratings and reviews
      </h2>
      <p className="mt-1 text-sm leading-6 text-[#52675e]">
        From hikers who completed each trail.
      </p>

      {top ? (
        <TopRatedTrail trail={top} />
      ) : (
        <div className="mt-5 rounded-xl bg-[#f3f6f2] px-5 py-8 text-center">
          <Stars size="size-7" value={0} />
          <p className="mt-2 text-sm font-bold text-[#173a2e]">
            No trail has a score yet
          </p>
          <p className="mt-1 text-sm leading-6 text-[#52675e]">
            A trail’s score appears once {RATINGS_NEEDED} hikers have rated it.
          </p>
        </div>
      )}

      {others.length > 0 && (
        <ol
          aria-label="Other rated trails"
          className="mt-3 divide-y divide-[#e7ece8]"
        >
          {others.map((trail) => (
            <li className="flex items-center gap-4 py-3.5" key={trail.id}>
              <RowPhoto trail={trail} />
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-[#173a2e]">{trail.name}</h3>
                <TrailRatingLabel className="mt-1" rating={trail.rating} />
              </div>
              <Link
                aria-label={`${reviewsLabel(trail)} of ${trail.name}`}
                className="shrink-0 rounded-sm text-sm font-bold text-[#007e4f] hover:text-[#006b43] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                to={reviewsPath(trail)}
              >
                {reviewsLabel(trail)} →
              </Link>
            </li>
          ))}
        </ol>
      )}

      <LatestReviews />

      {waiting.length > 0 && (
        <p className="mt-5 text-sm leading-6 text-[#52675e]">
          <span className="font-bold text-[#173a2e]">
            Still collecting ratings:
          </span>{' '}
          {waiting.map((trail, index) => (
            <span key={trail.id}>
              {index > 0 && ', '}
              <Link
                className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755]"
                to={reviewsPath(trail)}
              >
                {trail.name}
              </Link>
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

// Many trails have stars before anyone writes a review.
function reviewsLabel({ rating }: RatedTrail) {
  return rating.reviewCount ? 'See reviews' : 'See ratings'
}

function RowPhoto({ trail }: { trail: Trail }) {
  const photoUrl = trailPhotoUrl(trail.slug)
  // The name is right beside it, so the photo needs no description.
  return photoUrl ? (
    <img
      alt=""
      className="h-14 w-20 shrink-0 rounded-lg object-cover"
      height={56}
      src={photoUrl}
      width={80}
    />
  ) : (
    <span className="h-14 w-20 shrink-0 rounded-lg bg-linear-to-br from-[#e8f1eb] to-[#c8dcd1]" />
  )
}

function TopRatedTrail({ trail }: { trail: RatedTrail }) {
  const { reviewCount = 0 } = trail.rating
  return (
    <article className="mt-5 grid overflow-hidden rounded-xl border border-[#d5e1da] md:grid-cols-[270px_minmax(0,1fr)]">
      <div className="relative">
        <TrailPhoto
          className="md:absolute md:inset-0 md:aspect-auto md:h-full"
          photoUrl={trailPhotoUrl(trail.slug)}
          trail={trail}
        />
        <div className="absolute inset-0 bg-linear-to-t from-[#002d20]/85 via-[#002d20]/10 to-transparent" />
        <p className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#006b43]">
          Top rated
        </p>
        <h3 className="absolute inset-x-4 bottom-4 font-serif text-2xl font-bold tracking-[-0.03em] text-white">
          {trail.name}
        </h3>
      </div>
      <div className="flex flex-col justify-center gap-5 p-5 sm:p-6">
        <RatingSummary rating={trail.rating} />
        <Link
          aria-label={`${reviewsLabel(trail)} of ${trail.name}`}
          className={`self-start ${secondaryLinkClass}`}
          to={reviewsPath(trail)}
        >
          {reviewCount > 1
            ? `See all ${reviewCount} reviews`
            : reviewsLabel(trail)}
        </Link>
      </div>
    </article>
  )
}
