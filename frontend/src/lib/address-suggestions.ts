import { googleMapsApiKey, loadPlaces } from './google-maps'

export type AddressSuggestion = {
  id: string
  text: string
  mainText: string
  secondaryText: string
}

export const MIN_ADDRESS_QUERY_LENGTH = 3

// Areas only (barangay, city or municipality), never streets or businesses.
// Google allows at most five types.
const AREA_TYPES = [
  'locality',
  'sublocality',
  'neighborhood',
  'administrative_area_level_3',
  'administrative_area_level_5',
]

// Loads Google Places ahead of the first search. Failures stay quiet: the
// address field still works as a plain text box.
export function preloadAddressSuggestions() {
  if (googleMapsApiKey) loadPlaces(googleMapsApiKey).catch(() => {})
}

// Philippine places matching the typed text. Suggestions are only a
// convenience, so a missing key or a failed request gives an empty list.
export async function fetchAddressSuggestions(
  input: string,
): Promise<AddressSuggestion[]> {
  const query = input.trim()
  if (!googleMapsApiKey || query.length < MIN_ADDRESS_QUERY_LENGTH) return []
  try {
    const { AutocompleteSuggestion } = await loadPlaces(googleMapsApiKey)
    // No session token: sessions only matter when place details are fetched.
    const { suggestions } =
      await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: query,
        includedRegionCodes: ['ph'],
        includedPrimaryTypes: AREA_TYPES,
      })
    return suggestions.flatMap(({ placePrediction }) =>
      placePrediction
        ? [
            {
              id: placePrediction.placeId,
              text: placePrediction.text.text,
              mainText:
                placePrediction.mainText?.text ?? placePrediction.text.text,
              secondaryText: placePrediction.secondaryText?.text ?? '',
            },
          ]
        : [],
    )
  } catch {
    return []
  }
}
