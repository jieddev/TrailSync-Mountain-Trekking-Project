// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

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
    },
  },
] as unknown as Trail[]

const open = (items: Trail[]) =>
  render(
    <MemoryRouter>
      <TrailRatings trails={items} />
    </MemoryRouter>,
  )

describe('TrailRatings', () => {
  afterEach(cleanup)

  it('shows each trail’s place, average and star counts', () => {
    open(trails)
    const [peak, lake, falls] = within(
      screen.getByRole('list', { name: 'Trails by rating' }),
    )
      .getAllByRole('link')
      .map((link) => link.closest('li')!)

    expect(
      within(peak).getByRole('link', { name: 'Peak' }).getAttribute('href'),
    ).toBe('/trails/peak')
    expect(within(peak).getByText('Rank 1')).toBeTruthy()
    expect(peak.textContent).toContain('4.6')
    expect(peak.textContent).toContain('5 ratings')
    expect(within(peak).getByText('5 stars: 3 ratings')).toBeTruthy()
    expect(within(peak).getByText('4 stars: 2 ratings')).toBeTruthy()

    expect(
      within(lake).getByText('Not enough ratings yet (2 of 3)'),
    ).toBeTruthy()
    expect(within(lake).queryByText(/stars:/)).toBeNull()

    expect(within(falls).getByText('No ratings yet')).toBeTruthy()
    expect(within(falls).queryByText(/stars:/)).toBeNull()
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
