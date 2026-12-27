// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import RateTrailPanel from './RateTrailPanel'

const user = { getIdToken: async () => 'token' } as User
const trail = { id: 'trl_sulfatara', name: 'Sulfatara' }

let myRatings: { trailId: string; stars: number }[]
let sentStars: number[]
let saveStatus: number

function openPanel() {
  render(
    <AuthContext value={{ user, isLoading: false }}>
      <RateTrailPanel trail={trail} />
    </AuthContext>,
  )
  return userEvent.setup()
}

const star = (name: string) =>
  screen.findByRole<HTMLInputElement>('radio', { name })
const saveButton = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name })

describe('RateTrailPanel', () => {
  beforeEach(() => {
    myRatings = []
    sentStars = []
    saveStatus = 200
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, options: { method: string; body: string }) => {
        if (options.method === 'GET') return Response.json({ items: myRatings })
        const { stars } = JSON.parse(options.body) as { stars: number }
        sentStars.push(stars)
        return Response.json(
          { trailId: trail.id, stars },
          { status: saveStatus },
        )
      }),
    )
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('saves a first rating', async () => {
    const person = openPanel()
    await star('4 stars')
    expect(saveButton('Submit rating').disabled).toBe(true)

    await person.click(await star('4 stars'))
    await person.click(saveButton('Submit rating'))

    expect((await screen.findByRole('status')).textContent).toContain(
      'Your rating was saved',
    )
    expect(sentStars).toEqual([4])
  })

  it('shows the earlier rating and lets the hiker change it', async () => {
    myRatings = [
      { trailId: 'trl_other', stars: 1 },
      { trailId: trail.id, stars: 3 },
    ]
    const person = openPanel()
    expect((await star('3 stars')).checked).toBe(true)
    // Nothing to save until the stars change.
    expect(saveButton('Update rating').disabled).toBe(true)

    await person.click(await star('5 stars'))
    await person.click(saveButton('Update rating'))
    await screen.findByText(/Your rating was saved/)
    expect(sentStars).toEqual([5])
  })

  it('keeps the chosen stars when saving fails', async () => {
    saveStatus = 500
    const person = openPanel()
    await person.click(await star('2 stars'))
    await person.click(saveButton('Submit rating'))

    expect(await screen.findByText(/couldn’t save your rating/)).toBeTruthy()
    expect((await star('2 stars')).checked).toBe(true)
    expect(saveButton('Submit rating').disabled).toBe(false)
  })
})
