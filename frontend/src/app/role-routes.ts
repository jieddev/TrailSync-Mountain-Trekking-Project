export const coordinatorHomePath = '/coordinator'
export const hikerHomePath = '/home'

export function homePathForRole(role: string) {
  return role === 'COORDINATOR' ? coordinatorHomePath : hikerHomePath
}

// Router state that remembers which page asked the visitor to log in.
export type ReturnState = { from?: string }

// "/" sends each role to its own area (see RoleHome in App.tsx).
export function returnPath(state: unknown) {
  return (state as ReturnState | null)?.from ?? '/'
}
