import { useEffect, useId, useState, type FormEvent } from 'react'

import { useAuth } from '../../../app/AuthContext'
import {
  getMyTrailRatings,
  rateTrail,
  type MyTrailRating,
} from '../../../lib/trail-ratings-api'
import { MAX_COMMENT_LENGTH } from '../../../lib/trail-reviews-api'
import Alert from '../../booking/components/Alert'
import StarInput from './StarInput'

type LoadState = 'loading' | 'loaded' | 'error'

// Lets a hiker rate and review a trail they completed, or change what they said.
export default function RateTrailPanel({
  trail,
}: {
  trail: { id: string; name: string }
}) {
  const { user } = useAuth()
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [reviewerName, setReviewerName] = useState<string>()
  const [saved, setSaved] = useState<MyTrailRating | null>(null)
  const [stars, setStars] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [result, setResult] = useState<'saved' | 'failed' | null>(null)
  const commentId = useId()

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then(getMyTrailRatings)
      .then((ratings) => {
        if (!isCurrent) return
        const mine = ratings.items.find((item) => item.trailId === trail.id)
        setReviewerName(ratings.reviewerName)
        setSaved(mine ?? null)
        setStars(mine?.stars ?? null)
        setComment(mine?.comment ?? '')
        setLoadState('loaded')
      })
      .catch(() => {
        if (isCurrent) setLoadState('error')
      })
    return () => {
      isCurrent = false
    }
  }, [user, trail.id])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (stars === null) return
    setIsSaving(true)
    setResult(null)
    try {
      setSaved(
        await rateTrail(await user!.getIdToken(), trail.id, {
          stars,
          comment: comment.trim(),
        }),
      )
      setResult('saved')
    } catch {
      setResult('failed')
    } finally {
      setIsSaving(false)
    }
  }

  const isUnchanged =
    stars === (saved?.stars ?? null) &&
    comment.trim() === (saved?.comment ?? '')

  return (
    <section
      aria-labelledby="rate-trail-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <h2
        className="font-serif text-2xl font-bold tracking-[-0.03em] text-[#002d20]"
        id="rate-trail-title"
      >
        Rate {trail.name}
      </h2>
      {loadState === 'loading' && (
        <p className="mt-3 text-sm text-[#52675e]" role="status">
          Loading your rating…
        </p>
      )}
      {loadState === 'error' && (
        <p className="mt-3 text-sm leading-6 text-[#52675e]">
          We couldn’t load your rating. Please try again later.
        </p>
      )}
      {loadState === 'loaded' && (
        <form className="mt-1" onSubmit={handleSubmit}>
          <StarInput
            disabled={isSaving}
            legend={
              saved === null
                ? 'How was the trail?'
                : 'You rated this trail. You can change your rating at any time.'
            }
            onChange={(next) => {
              setStars(next)
              setResult(null)
            }}
            value={stars}
          />
          {reviewerName !== undefined && (
            <div className="mt-5">
              <label
                className="text-sm font-bold text-[#173a2e]"
                htmlFor={commentId}
              >
                Write a review{' '}
                <span className="font-normal text-[#52675e]">(optional)</span>
              </label>
              <textarea
                aria-describedby={`${commentId}-note`}
                className="mt-2 block w-full rounded-lg border border-[#d5e1da] bg-white px-3 py-2 text-sm leading-6 text-[#173a2e] focus:border-[#008755] focus:outline-none focus:ring-2 focus:ring-[#008755]/30"
                disabled={isSaving}
                id={commentId}
                maxLength={MAX_COMMENT_LENGTH}
                onChange={(event) => {
                  setComment(event.target.value)
                  setResult(null)
                }}
                placeholder="What was the trail like? Any tips for other hikers?"
                rows={4}
                value={comment}
              />
              <p className="mt-1 text-right text-xs tabular-nums text-[#52675e]">
                {comment.length} of {MAX_COMMENT_LENGTH}
              </p>
              <p
                className="mt-2 rounded-lg bg-[#eef7f1] px-4 py-3 text-sm leading-6 text-[#2f5a4b]"
                id={`${commentId}-note`}
              >
                Your review will be public as{' '}
                <strong className="font-bold">{reviewerName}</strong>, with your
                stars. If you leave only stars, your name is not shown.
              </p>
            </div>
          )}
          {saved?.commentHidden && (
            <Alert
              className="mt-3"
              title="Your review is hidden"
              tone="warning"
            >
              A tourism coordinator hid your comment from other hikers. Your
              stars still count.
            </Alert>
          )}
          {result === 'failed' && (
            <Alert className="mt-3" title="Rating not saved" tone="danger">
              We couldn’t save your rating. Please try again.
            </Alert>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              className="cursor-pointer rounded-lg bg-[#477a69] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3a6457] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || stars === null || isUnchanged}
              type="submit"
            >
              {isSaving
                ? 'Saving…'
                : saved !== null
                  ? 'Save changes'
                  : comment.trim()
                    ? 'Post review'
                    : 'Submit rating'}
            </button>
            {result === 'saved' && (
              <p className="text-sm font-semibold text-[#006b43]" role="status">
                {saved?.comment ? 'Your review' : 'Your rating'} was saved.
                Thank you!
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
