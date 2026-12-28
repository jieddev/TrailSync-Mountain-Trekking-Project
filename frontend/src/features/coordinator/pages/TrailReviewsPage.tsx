import { useEffect, useState } from 'react'

import { useAuth } from '../../../app/AuthContext'
import {
  listCoordinatorTrailReviews,
  setTrailReviewHidden,
  type CoordinatorTrailReview,
} from '../../../lib/trail-reviews-api'
import PageHeader from '../../booking/components/PageHeader'
import StatusCard from '../../booking/components/StatusCard'
import Stars from '../../ratings/components/Stars'
import { formatReviewDate } from '../../ratings/lib/rating-text'
import type { Notice } from '../lib/dispatch'
import { cardClass, secondaryButtonClass } from '../lib/ui'

type PageState =
  | { status: 'loading' }
  | { status: 'loaded'; reviews: CoordinatorTrailReview[] }
  | { status: 'error' }

export default function TrailReviewsPage() {
  const { user } = useAuth()
  const [state, setState] = useState<PageState>({ status: 'loading' })
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then(listCoordinatorTrailReviews)
      .then((reviews) => {
        if (isCurrent) setState({ status: 'loaded', reviews })
      })
      .catch(() => {
        if (isCurrent) setState({ status: 'error' })
      })
    return () => {
      isCurrent = false
    }
  }, [user])

  async function setHidden(review: CoordinatorTrailReview, hidden: boolean) {
    setNotice(null)
    setBusyId(review.id)
    try {
      const updated = await setTrailReviewHidden(
        await user!.getIdToken(),
        review.id,
        hidden,
      )
      setState((current) =>
        current.status === 'loaded'
          ? {
              status: 'loaded',
              reviews: current.reviews.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            }
          : current,
      )
      setNotice({
        tone: 'success',
        text: hidden
          ? `The review by ${review.reviewer} is hidden from hikers.`
          : `The review by ${review.reviewer} is public again.`,
      })
    } catch {
      setNotice({
        tone: 'error',
        text: `We couldn’t ${hidden ? 'hide' : 'restore'} this review. Please try again.`,
      })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <PageHeader eyebrow="Coordinator" title="Trail reviews">
        Reviews appear as soon as hikers post them. Hide a comment that is
        inappropriate; its stars still count.
      </PageHeader>

      {notice && (
        <p
          className={`mb-6 rounded-xl border px-4 py-3 text-sm font-semibold ${notice.tone === 'success' ? 'border-[#b9d8c8] bg-[#eef7f1] text-[#006b43]' : 'border-rose-200 bg-rose-50 text-rose-700'}`}
          role={notice.tone === 'success' ? 'status' : 'alert'}
        >
          {notice.text}
        </p>
      )}

      {state.status === 'loading' && (
        <StatusCard role="status">Loading trail reviews…</StatusCard>
      )}
      {state.status === 'error' && (
        <StatusCard title="Trail reviews couldn’t load">
          We couldn’t load the trail reviews. Please try again later.
        </StatusCard>
      )}
      {state.status === 'loaded' && (
        <section aria-labelledby="reviews-title" className={cardClass}>
          <h2 className="text-sm font-bold text-[#173a2e]" id="reviews-title">
            Latest reviews ({state.reviews.length})
          </h2>
          {state.reviews.length === 0 ? (
            <p className="mt-3 text-sm text-[#52675e]">
              No hiker has written a review yet.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-[#e7ece8]">
              {state.reviews.map((review) => (
                <li
                  className="flex flex-col items-start justify-between gap-3 py-4 sm:flex-row sm:gap-6"
                  key={review.id}
                >
                  <ReviewDetails review={review} />
                  <button
                    aria-label={`${review.hiddenAt ? 'Restore' : 'Hide'} the review of ${review.trail.name} by ${review.reviewer}`}
                    className={`shrink-0 cursor-pointer ${secondaryButtonClass}`}
                    disabled={busyId !== null}
                    onClick={() => void setHidden(review, !review.hiddenAt)}
                    type="button"
                  >
                    {review.hiddenAt ? 'Restore' : 'Hide'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </>
  )
}

function ReviewDetails({ review }: { review: CoordinatorTrailReview }) {
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#52675e]">
        <span className="font-bold text-[#173a2e]">{review.trail.name}</span>
        <span className="sr-only">{review.stars} out of 5 stars</span>
        <Stars value={review.stars} />
        <span>
          {review.reviewer} · {formatReviewDate(review.commentedAt)}
        </span>
        {review.hiddenAt && (
          <span className="rounded-full bg-[#fdf3dc] px-2 py-0.5 text-xs font-bold text-[#7a5300]">
            {review.hiddenBy
              ? `Hidden by ${review.hiddenBy.fullName}`
              : 'Hidden'}
          </span>
        )}
      </p>
      <p
        className={`mt-2 max-w-2xl whitespace-pre-line wrap-anywhere text-sm leading-6 ${review.hiddenAt ? 'text-[#70857b]' : 'text-[#173a2e]'}`}
      >
        {review.comment}
      </p>
    </div>
  )
}
