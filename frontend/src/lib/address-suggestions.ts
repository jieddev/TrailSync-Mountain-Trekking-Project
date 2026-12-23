import { requestJson } from './api'

// `text` is what goes in the address field: "Cabintan, Ormoc City, Leyte".
export type AddressSuggestion = { name: string; within: string; text: string }

export const MIN_ADDRESS_QUERY_LENGTH = 3

// Philippine barangays, cities and provinces matching the typed text.
// Suggestions are only a convenience, so a failed request gives null (an
// empty list means nothing matched) and the field still works as a text box.
export async function fetchAddressSuggestions(
  input: string,
): Promise<AddressSuggestion[] | null> {
  const query = input.trim()
  if (query.length < MIN_ADDRESS_QUERY_LENGTH) return []
  try {
    const { items } = await requestJson<{
      items: { name: string; within: string }[]
    }>(
      '/api/v1/places/search',
      { method: 'POST', body: { query } },
      'Could not load address suggestions.',
    )
    return items.map(({ name, within }) => ({
      name,
      within,
      text: within ? `${name}, ${within}` : name,
    }))
  } catch {
    return null
  }
}
