// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../../app/AuthContext'
import RateTrailPanel from './RateTrailPanel'

const user = { getIdToken: async () => 'token' } as User
const trail = { id: 'trl_sulfatara', name: 'Sulfatara' }

let myRatings: {
  trailId: string
  stars: number
  comment?: string
  commentHidden?: boolean
}[]
let reviewerName: string | undefined
let sent: { stars: number; comment: string }[]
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
const reviewBox = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Write a review/ })
const saveButton = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name })

describe('RateTrailPanel', () => {
  beforeEach(() => {
    myRatings = []
    reviewerName = 'Ana S.'
    sent = []
    saveStatus = 200
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, options: { method: string; body: string }) => {
        if (options.method === 'GET')
          return Response.json({ reviewerName, items: myRatings })
        const rating = JSON.parse(options.body) as (typeof sent)[number]
        sent.push(rating)
        return Response.json(
          {
            trailId: trail.id,
            stars: rating.stars,
            comment: rating.comment || null,
            commentHidden: false,
          },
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
    expect(sent).toEqual([{ stars: 4, comment: '' }])
  })

  it('shows the earlier rating and lets the hiker change it', async () => {
    myRatings = [
      { trailId: 'trl_other', stars: 1 },
      { trailId: trail.id, stars: 3 },
    ]
    const person = openPanel()
    expect((await star('3 stars')).checked).toBe(true)
    // Nothing to save until the stars change.
    expect(saveButton('Save changes').disabled).toBe(true)

    await person.click(await star('5 stars'))
    await person.click(saveButton('Save changes'))
    await screen.findByText(/Your rating was saved/)
    expect(sent).toEqual([{ stars: 5, comment: '' }])
  })

  it('posts a review with the stars, showing how the hiker is named', async () => {
    const person = openPanel()
    await person.click(await star('5 stars'))
    expect(screen.getByText('Excellent')).toBeTruthy()
    expect(screen.getByText('Ana S.')).toBeTruthy()
    await person.type(reviewBox(), ' Great view ')
    await person.click(saveButton('Post review'))

    expect((await screen.findByRole('status')).textContent).toContain(
      'Your review was saved',
    )
    expect(sent).toEqual([{ stars: 5, comment: 'Great view' }])
    // The spaces were not part of the review, so nothing is left to save.
    expect(saveButton('Save changes').disabled).toBe(true)
  })

  it('lets the hiker remove the review and keep the stars', async () => {
    myRatings = [{ trailId: trail.id, stars: 3, comment: 'Muddy' }]
    const person = openPanel()
    await star('3 stars')
    expect(reviewBox().value).toBe('Muddy')
    await person.clear(reviewBox())
    await person.click(saveButton('Save changes'))
    await screen.findByText(/Your rating was saved/)
    expect(sent).toEqual([{ stars: 3, comment: '' }])
  })

  it('tells the hiker when a coordinator hid the review', async () => {
    myRatings = [
      { trailId: trail.id, stars: 3, comment: 'Muddy', commentHidden: true },
    ]
    openPanel()
    expect(await screen.findByText('Your review is hidden')).toBeTruthy()
  })

  // The web app and the API are released separately.
  it('asks only for stars when the API can’t save reviews yet', async () => {
    reviewerName = undefined
    openPanel()
    await star('3 stars')
    expect(screen.queryByRole('textbox')).toBeNull()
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
