// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import AnalyticsPage from './AnalyticsPage'

const user = { getIdToken: async () => 'token' } as User
const none = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }

function openRatingsPage(analytics: object) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(analytics)),
  )
  render(
    <AuthContext value={{ user, isLoading: false }}>
      <MemoryRouter initialEntries={['/?from=2026-10-01&to=2026-10-20&page=6']}>
        <AnalyticsPage />
      </MemoryRouter>
    </AuthContext>,
  )
}

describe('analytics ratings page', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('shows each trail’s average, ratings and star counts', async () => {
    const ratings = {
      total: 4,
      average: 4.5,
      byTrail: [
        {
          trailId: 'a',
          name: 'Peak',
          average: 4.5,
          count: 4,
          byStars: { ...none, 4: 2, 5: 2 },
        },
        { trailId: 'b', name: 'Falls', average: null, count: 0, byStars: none },
      ],
    }
    openRatingsPage({ ratings })

    const cells = (row: HTMLElement) =>
      [...row.children].map((cell) => cell.textContent)
    expect(
      (await screen.findAllByRole('row')).map((row) => cells(row)),
    ).toEqual([
      ['Trail', 'Average', 'Ratings', '5★', '4★', '3★', '2★', '1★'],
      ['Peak', '4.5', '4', '2', '2', '0', '0', '0'],
      ['Falls', '—', '0', '0', '0', '0', '0', '0'],
      ['All trails', '4.5', '4', ''],
    ])
  })

  // The web app and the API are released separately.
  it('says so when the API does not send ratings yet', async () => {
    openRatingsPage({})
    expect(
      await screen.findByText('Ratings aren’t available yet.'),
    ).toBeTruthy()
  })
})
