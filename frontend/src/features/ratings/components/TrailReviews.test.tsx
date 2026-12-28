// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import TrailReviews from './TrailReviews'

const rating = {
  average: 4.6,
  count: 5,
  byStars: { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 },
  rank: 1,
}
const review = (id: number) => ({
  id: `rating-${id}`,
  reviewer: `Ana ${id}.`,
  stars: 4,
  comment: `Comment ${id}`,
  // Already Dec 20 in Manila.
  commentedAt: '2026-12-19T17:00:00.000Z',
})
const scrollIntoView = vi.fn()

function open(reviews: object[], { status = 200, hash = '' } = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ items: reviews }, { status })),
  )
  render(
    <MemoryRouter initialEntries={[`/trails/peak${hash}`]}>
      <TrailReviews rating={rating} trailId="trl_peak" />
    </MemoryRouter>,
  )
}

describe('TrailReviews', () => {
  beforeEach(() => {
    scrollIntoView.mockReset()
    Element.prototype.scrollIntoView = scrollIntoView
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows the star counts and each review', async () => {
    open([review(1)])
    expect(screen.getByText('5 stars: 3 ratings')).toBeTruthy()
    const item = (await screen.findByText('Comment 1')).closest('li')!
    expect(item.textContent).toContain('Ana 1.')
    expect(item.textContent).toContain('4 out of 5 stars, Dec 20, 2026')
    expect(screen.queryByRole('button')).toBeNull()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('opens and closes the full list', async () => {
    open([1, 2, 3, 4, 5].map(review))
    const seeAll = await screen.findByRole('button', {
      name: 'See all 5 reviews',
    })
    expect(screen.queryByText('Comment 4')).toBeNull()
    await userEvent.click(seeAll)
    expect(screen.getByText('Comment 5')).toBeTruthy()
    await userEvent.click(
      screen.getByRole('button', { name: 'Show fewer reviews' }),
    )
    expect(screen.queryByText('Comment 4')).toBeNull()
  })

  it('scrolls to the reviews when the link asks for them', async () => {
    open([review(1)], { hash: '#reviews' })
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1))
  })

  it.each([
    [200, /No written reviews yet/],
    [500, /couldn’t load the reviews/],
  ])('explains an empty list (status %s)', async (status, text) => {
    open([], { status })
    expect(await screen.findByText(text)).toBeTruthy()
  })
})
