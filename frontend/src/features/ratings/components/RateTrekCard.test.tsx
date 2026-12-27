// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import RateTrekCard from './RateTrekCard'

const user = { getIdToken: async () => 'token' } as User
const booking = {
  id: 'booking-1',
  status: 'COMPLETED',
  scheduledDate: '2026-11-20',
  scheduledTime: '07:00',
  trail: { id: 'trl_sulfatara', name: 'Sulfatara' },
  participants: [{ kind: 'BOOKING_OWNER', attendance: 'PRESENT' }],
}

function openCard(ratings: object[], status = 200) {
  const fetchMock = vi.fn(async (url: string) =>
    Response.json(
      { items: url.endsWith('/trail-ratings/me') ? ratings : [booking] },
      { status },
    ),
  )
  vi.stubGlobal('fetch', fetchMock)
  const view = render(
    <AuthContext value={{ user, isLoading: false }}>
      <MemoryRouter>
        <RateTrekCard />
      </MemoryRouter>
    </AuthContext>,
  )
  return { ...view, fetchMock }
}

describe('RateTrekCard', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('links to the completed trek to rate', async () => {
    openCard([])
    const link = await screen.findByRole('link', { name: /Rate Sulfatara/ })
    expect(link.getAttribute('href')).toBe('/bookings/booking-1')
  })

  it.each([
    ['the trail is already rated', [{ trailId: 'trl_sulfatara' }], 200],
    ['loading fails', [], 500],
  ])('shows nothing when %s', async (_reason, ratings, status) => {
    const { container, fetchMock } = openCard(ratings, status)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(container.innerHTML).toBe('')
  })
})
