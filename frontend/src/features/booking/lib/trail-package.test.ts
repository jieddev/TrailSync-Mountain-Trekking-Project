import { describe, expect, it } from 'vitest'

import type { Trail } from '../../../lib/trails-api'
import { fullGroupPricePerPerson } from './trail-package'

describe('fullGroupPricePerPerson', () => {
  it('splits the full group total, fees included', () => {
    expect(
      fullGroupPricePerPerson({
        package: {
          price: { amount: 1000, currency: 'PHP' },
          maximumParticipants: 5,
          guideCount: 1,
        },
        fees: { garbage: 20, environmental: 30, entrancePerPerson: 50 },
        paymentRequirement: { downpaymentPercent: 50 },
      } as Trail),
    ).toEqual({ amount: 260, currency: 'PHP' })
  })
})
