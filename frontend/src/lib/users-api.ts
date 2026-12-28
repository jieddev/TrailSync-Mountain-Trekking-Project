import { ApiError, apiBaseUrl } from './api'

export { ApiError }

type CreateUserInput = {
  acceptedTermsVersion: string
  // YYYY-MM-DD.
  birthDate: string
  firstName: string
  // Blank is saved as no middle name / no suffix.
  middleName: string
  lastName: string
  suffix: string
  idToken: string
}

export type CurrentUserProfile = {
  id: string
  // Built by the backend from the name parts.
  fullName: string
  // Null for accounts made before sign-up asked for name parts, and for guides.
  firstName: string | null
  middleName: string | null
  lastName: string | null
  suffix: string | null
  email: string
  // Worked out from the birthdate. Null for accounts with no birthdate or saved
  // age; they cannot book.
  age: number | null
  role: string
}

export async function createUser({ idToken, ...user }: CreateUserInput) {
  const response = await fetch(`${apiBaseUrl}/users`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(user),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string
    } | null

    throw new ApiError(
      payload?.message ?? 'Could not save your TrailSync profile.',
      response.status,
    )
  }
}

export async function getCurrentUserProfile(idToken: string) {
  const response = await fetch(`${apiBaseUrl}/api/v1/users/me`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { code?: string }
    } | null

    throw new ApiError(
      'Could not load your TrailSync profile.',
      response.status,
      payload?.error?.code,
    )
  }

  return (await response.json()) as CurrentUserProfile
}
