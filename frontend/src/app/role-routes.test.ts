import { describe, expect, it } from 'vitest'

import { homePathForRole, returnPath } from './role-routes'

describe('homePathForRole', () => {
  it('sends coordinators to their dashboard', () => {
    expect(homePathForRole('COORDINATOR')).toBe('/coordinator')
  })

  it('sends hikers and any other role to the hiker home', () => {
    expect(homePathForRole('HIKER')).toBe('/home')
    expect(homePathForRole('GUIDE')).toBe('/home')
  })
})

describe('returnPath', () => {
  it('returns to the page that asked for a login, with its query', () => {
    expect(returnPath({ from: '/bookings/new?trailId=trl_sulfatara' })).toBe(
      '/bookings/new?trailId=trl_sulfatara',
    )
  })

  it('falls back to the role home', () => {
    expect(returnPath(null)).toBe('/')
    expect(returnPath({ email: 'hiker@example.com' })).toBe('/')
  })
})
