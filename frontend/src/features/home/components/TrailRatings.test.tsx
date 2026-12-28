// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Trail } from '../../../lib/trails-api'
import TrailRatings from './TrailRatings'

const trails = [
  {
    id: 'trl_falls',
    slug: 'falls',
    name: 'Falls',
    rating: {
      average: null,
      count: 0,
      byStars: null,
      rank: null,
    },
  },
  {
    id: 'trl_lake',
    slug: 'lake',
    name: 'Lake',
    rating: { average: null, count: 2, byStars: null, rank: null },
  },
  {
    id: 'trl_peak',
    slug: 'peak',
    name: 'Peak',
    rating: {
      average: 4.6,
      count: 5,
      byStars: { 1: 0, 2: 0, 3: 0, 4: 2, 5: 3 },
      rank: 1,
      reviewCount: 4,
    },
  },
  {
    id: 'trl_deck',
    slug: 'deck',
    name: 'Deck',
    rating: {
      average: 4,
      count: 3,
      byStars: { 1: 0, 2: 0, 3: 0, 4: 3, 5: 0 },
      rank: 2,
      reviewCount: 0,
    },
  },
] as unknown as Trail[]

const open = (items: Trail[]) =>
  render(
    <MemoryRouter>
      <TrailRatings trails={items} />
    </MemoryRouter>,
  )

const latest = {
  id: 'rating-1',
  reviewer: 'Ana S.',
  stars: 5,
  comment: 'Sea of clouds!',
  commentedAt: '2026-12-20T00:00:00.000Z',
  trail: { id: 'trl_lake', slug: 'lake', name: 'Lake' },
}
const stubLatest = (items: object[], status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ items }, { status })),
  )
const linkTarget = (name: string) =>
  screen.getByRole('link', { name }).getAttribute('href')

describe('TrailRatings', () => {
  beforeEach(() => stubLatest([]))
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('features the top rated trail and lists the others', () => {
    open(trails)
    const top = screen.getByRole('article')
    expect(within(top).getByRole('heading', { name: 'Peak' })).toBeTruthy()
    expect(top.textContent).toContain('4.6')
    expect(top.textContent).toContain('See all 4 reviews')
    expect(within(top).getByText('5 stars: 3 ratings')).toBeTruthy()
    expect(linkTarget('See reviews of Peak')).toBe('/trails/peak#reviews')

    const others = within(
      screen.getByRole('list', { name: 'Other rated trails' }),
    ).getAllByRole('listitem')
    expect(others).toHaveLength(1)
    expect(others[0].textContent).toContain('Deck')
    // Stars only, so the link doesn't promise reviews.
    expect(linkTarget('See ratings of Deck')).toBe('/trails/deck#reviews')
  })

  it('names the trails without enough ratings', () => {
    open(trails)
    expect(
      screen.getByText('Still collecting ratings:').parentElement!.textContent,
    ).toBe('Still collecting ratings: Lake, Falls')
  })

  it('explains when no trail has a score yet', () => {
    open(trails.slice(0, 2))
    expect(screen.getByText('No trail has a score yet')).toBeTruthy()
    expect(screen.queryByText('Top rated')).toBeNull()
  })

  it('shows the latest reviews with their trail', async () => {
    stubLatest([latest])
    open(trails)
    const reviews = await screen.findByRole('list', { name: 'Latest reviews' })
    expect(reviews.textContent).toContain('Ana S.')
    expect(reviews.textContent).toContain('Sea of clouds!')
    expect(
      within(reviews).getByRole('link', { name: 'Lake' }).getAttribute('href'),
    ).toBe('/trails/lake#reviews')
  })

  it('leaves out the latest reviews when they fail to load', async () => {
    stubLatest([], 500)
    open(trails)
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled())
    expect(screen.queryByText('Latest reviews')).toBeNull()
  })

  it('shows nothing while the catalog is missing', () => {
    expect(open([]).container.innerHTML).toBe('')
  })

  // The web app and the API are released separately.
  it('shows nothing when the API does not send ratings yet', () => {
    const older = trails.map((trail) => ({ ...trail, rating: undefined }))
    expect(open(older).container.innerHTML).toBe('')
  })
})
