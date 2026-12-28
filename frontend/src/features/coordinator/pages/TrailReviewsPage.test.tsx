// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import TrailReviewsPage from './TrailReviewsPage'

const user = { getIdToken: async () => 'token' } as User
const review = {
  id: 'rating-1',
  reviewer: 'Ana S.',
  stars: 2,
  comment: 'Rude words',
  commentedAt: '2026-12-20T00:00:00.000Z',
  trail: { id: 'trl_peak', name: 'Peak' },
  hiddenAt: null as string | null,
  hiddenBy: null as { id: string; fullName: string } | null,
}
const hidden = {
  ...review,
  hiddenAt: '2026-12-21T00:00:00.000Z',
  hiddenBy: { id: 'coordinator-1', fullName: 'Office Coordinator' },
}

function openPage(items: object[], changeStatus = 200) {
  const posted: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, { method }: { method: string }) => {
      if (method === 'GET') return Response.json({ items })
      posted.push(new URL(url).pathname)
      return Response.json(url.endsWith('/hide') ? hidden : review, {
        status: changeStatus,
      })
    }),
  )
  render(
    <AuthContext value={{ user, isLoading: false }}>
      <TrailReviewsPage />
    </AuthContext>,
  )
  return posted
}

const button = (action: string) =>
  screen.findByRole('button', {
    name: `${action} the review of Peak by Ana S.`,
  })

describe('TrailReviewsPage', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('hides and restores a review', async () => {
    const posted = openPage([review])
    await userEvent.click(await button('Hide'))
    expect(await screen.findByText('Hidden by Office Coordinator')).toBeTruthy()
    expect(screen.getByRole('status').textContent).toContain('is hidden')

    await userEvent.click(await button('Restore'))
    await button('Hide')
    expect(screen.queryByText('Hidden by Office Coordinator')).toBeNull()
    expect(posted).toEqual([
      '/api/v1/coordinator/trail-reviews/rating-1/hide',
      '/api/v1/coordinator/trail-reviews/rating-1/restore',
    ])
  })

  it('keeps the review as it was when hiding fails', async () => {
    openPage([review], 500)
    await userEvent.click(await button('Hide'))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'couldn’t hide',
    )
    expect(await button('Hide')).toBeTruthy()
  })

  it('says when there are no reviews', async () => {
    openPage([])
    expect(
      await screen.findByText('No hiker has written a review yet.'),
    ).toBeTruthy()
  })
})
