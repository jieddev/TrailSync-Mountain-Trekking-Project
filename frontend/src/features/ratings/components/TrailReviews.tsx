import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

import {
  listTrailReviews,
  type TrailReview,
} from '../../../lib/trail-reviews-api'
import type { TrailRating } from '../../../lib/trails-api'
import RatingSummary from './RatingSummary'
import ReviewContent from './ReviewContent'

const FIRST_SHOWN = 3

type ReviewsState =
  | { status: 'loading' }
  | { status: 'loaded'; reviews: TrailReview[] }
  | { status: 'error' }

// A trail's rating and written reviews. Links to #reviews land here.
export default function TrailReviews({
  trailId,
  rating,
}: {
  trailId: string
  rating: TrailRating
}) {
  const { hash } = useLocation()
  const sectionRef = useRef<HTMLElement>(null)
  const [state, setState] = useState<ReviewsState>({ status: 'loading' })
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let isCurrent = true
    listTrailReviews(trailId)
      .then((reviews) => {
        if (isCurrent) setState({ status: 'loaded', reviews })
      })
      .catch(() => {
        if (isCurrent) setState({ status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [trailId])

  // The section only exists once the trail has loaded, so the browser can't
  // jump to it. Waiting for the reviews makes the page tall enough to scroll.
  const isSettled = state.status !== 'loading'
  useEffect(() => {
    if (isSettled && hash === '#reviews') sectionRef.current?.scrollIntoView()
  }, [isSettled, hash])

  const reviews = state.status === 'loaded' ? state.reviews : []

  return (
    <section
      aria-labelledby="reviews-title"
      className="scroll-mt-20 rounded-2xl border border-[#d5e1da] bg-white p-4 sm:p-6"
      id="reviews"
      ref={sectionRef}
    >
      <h2
        className="mb-5 font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
        id="reviews-title"
      >
        Ratings and reviews
      </h2>
      <RatingSummary rating={rating} />
      <div className="mt-5 border-t border-[#e7ece8]">
        {state.status === 'loading' && (
          <p className="pt-5 text-sm text-[#52675e]" role="status">
            Loading reviews…
          </p>
        )}
        {state.status === 'error' && (
          <p className="pt-5 text-sm leading-6 text-[#52675e]">
            We couldn’t load the reviews. Please try again later.
          </p>
        )}
        {state.status === 'loaded' && reviews.length === 0 && (
          <p className="pt-5 text-sm leading-6 text-[#52675e]">
            No written reviews yet. Hikers can add one after completing this
            trail.
          </p>
        )}
        {reviews.length > 0 && (
          <ul aria-label="Reviews" className="divide-y divide-[#e7ece8]">
            {(showAll ? reviews : reviews.slice(0, FIRST_SHOWN)).map(
              (review) => (
                <li className="py-5" key={review.id}>
                  <ReviewContent review={review} />
                </li>
              ),
            )}
          </ul>
        )}
        {reviews.length > FIRST_SHOWN && (
          <button
            aria-expanded={showAll}
            className="cursor-pointer rounded-lg border border-[#d5e1da] bg-white px-5 py-2.5 text-sm font-bold text-[#173a2e] hover:bg-[#f3f6f2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2"
            onClick={() => setShowAll((shown) => !shown)}
            type="button"
          >
            {showAll
              ? 'Show fewer reviews'
              : `See all ${reviews.length} reviews`}
          </button>
        )}
      </div>
    </section>
  )
}
