// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'

import Stars from './Stars'

afterEach(cleanup)

it.each([
  [0, [0, 0, 0, 0, 0]],
  [3.5, [100, 100, 100, 50, 0]],
  [5, [100, 100, 100, 100, 100]],
])('fills the stars to %s', (value, expected) => {
  const { container } = render(<Stars value={value} />)
  const widths = [...container.querySelectorAll<HTMLElement>('[style]')].map(
    (star) => parseFloat(star.style.width),
  )
  expect(widths).toEqual(expected)
})
