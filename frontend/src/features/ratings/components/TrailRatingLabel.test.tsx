// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import TrailRatingLabel from './TrailRatingLabel'

const hidden = { average: null, byStars: null, rank: null }
const byStars = { 1: 0, 2: 0, 3: 1, 4: 0, 5: 2 }

describe('TrailRatingLabel', () => {
  afterEach(cleanup)

  it.each([
    ['No ratings yet', { ...hidden, count: 0 }],
    ['Not enough ratings yet (1 of 3)', { ...hidden, count: 1 }],
    [
      '★ 4.3 out of 5 stars (3 ratings)',
      { average: 4.3, count: 3, byStars, rank: 1 },
    ],
    // An older API sends no rating.
    ['', undefined],
  ])('reads "%s"', (text, rating) => {
    const { container } = render(<TrailRatingLabel rating={rating} />)
    expect(container.textContent).toBe(text)
  })
})
