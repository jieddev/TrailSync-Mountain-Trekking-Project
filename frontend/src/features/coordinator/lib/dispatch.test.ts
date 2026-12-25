import { describe, expect, it } from 'vitest'

import { ApiError } from '../../../lib/api'
import {
  dispatchErrorMessage,
  extraGuidesNote,
  isStaleRefusal,
} from './dispatch'

describe('dispatch error handling', () => {
  it('maps refusal codes to coordinator wording and falls back otherwise', () => {
    expect(
      dispatchErrorMessage(
        new ApiError('x', 409, 'NO_GUIDE_AVAILABLE'),
        'fallback',
      ),
    ).toMatch(/No guide is available/)
    expect(
      dispatchErrorMessage(
        new ApiError('x', 500, 'INTERNAL_SERVER_ERROR'),
        'fallback',
      ),
    ).toBe('fallback')
    expect(dispatchErrorMessage(new Error('network'), 'fallback')).toBe(
      'fallback',
    )
  })

  it('reloads after stale-state conflicts but not when the queue is empty', () => {
    expect(isStaleRefusal(new ApiError('x', 409, 'BOOKING_NOT_WAITING'))).toBe(
      true,
    )
    expect(isStaleRefusal(new ApiError('x', 409, 'NO_GUIDE_AVAILABLE'))).toBe(
      false,
    )
    expect(isStaleRefusal(new ApiError('x', 500))).toBe(false)
  })
})

describe('extraGuidesNote', () => {
  it('reminds the coordinator only when a package has more than one guide', () => {
    expect(extraGuidesNote(1)).toBeNull()
    expect(extraGuidesNote(2)).toMatch(
      /2 guides.*arrange the other one by hand/,
    )
    expect(extraGuidesNote(3)).toMatch(/arrange the other 2 by hand/)
  })
})
