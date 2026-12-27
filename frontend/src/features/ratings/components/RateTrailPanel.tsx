import { useEffect, useState, type FormEvent } from 'react'

import { useAuth } from '../../../app/AuthContext'
import { listMyTrailRatings, rateTrail } from '../../../lib/trail-ratings-api'
import Alert from '../../booking/components/Alert'
import StarInput from './StarInput'

type LoadState = 'loading' | 'loaded' | 'error'

// Lets a hiker rate a trail they completed, or change their earlier rating.
export default function RateTrailPanel({
  trail,
}: {
  trail: { id: string; name: string }
}) {
  const { user } = useAuth()
  const [loadState, setLoadState] = useState<LoadState>('loading')
  const [savedStars, setSavedStars] = useState<number | null>(null)
  const [stars, setStars] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [result, setResult] = useState<'saved' | 'failed' | null>(null)

  useEffect(() => {
    let isCurrent = true
    user!
      .getIdToken()
      .then(listMyTrailRatings)
      .then((ratings) => {
        if (!isCurrent) return
        const mine = ratings.find((rating) => rating.trailId === trail.id)
        setSavedStars(mine?.stars ?? null)
        setStars(mine?.stars ?? null)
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
      const rating = await rateTrail(await user!.getIdToken(), trail.id, stars)
      setSavedStars(rating.stars)
      setResult('saved')
    } catch {
      setResult('failed')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section
      aria-labelledby="rate-trail-title"
      className="rounded-2xl border border-[#d5e1da] bg-white p-6"
    >
      <h2 className="text-sm font-bold text-[#173a2e]" id="rate-trail-title">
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
        <form className="mt-3" onSubmit={handleSubmit}>
          <StarInput
            disabled={isSaving}
            legend={
              savedStars === null
                ? 'How was the trail? Other hikers see the average, not your name.'
                : 'You rated this trail. You can change your stars at any time.'
            }
            onChange={(next) => {
              setStars(next)
              setResult(null)
            }}
            value={stars}
          />
          {result === 'failed' && (
            <Alert className="mt-3" title="Rating not saved" tone="danger">
              We couldn’t save your rating. Please try again.
            </Alert>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              className="cursor-pointer rounded-lg bg-[#477a69] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3a6457] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008755] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || stars === null || stars === savedStars}
              type="submit"
            >
              {isSaving
                ? 'Saving…'
                : savedStars === null
                  ? 'Submit rating'
                  : 'Update rating'}
            </button>
            {result === 'saved' && (
              <p className="text-sm font-semibold text-[#006b43]" role="status">
                Your rating was saved. Thank you!
              </p>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
