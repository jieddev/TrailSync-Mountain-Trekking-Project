import { beforeEach, describe, expect, it, vi } from 'vitest'

const maps = vi.hoisted(() => ({
  googleMapsApiKey: 'test-key' as string | undefined,
  loadPlaces: vi.fn(),
}))
vi.mock('./google-maps', () => maps)

import { fetchAddressSuggestions } from './address-suggestions'

const fetchAutocompleteSuggestions = vi.fn()

describe('fetchAddressSuggestions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    maps.googleMapsApiKey = 'test-key'
    maps.loadPlaces.mockResolvedValue({
      AutocompleteSuggestion: { fetchAutocompleteSuggestions },
    })
    fetchAutocompleteSuggestions.mockResolvedValue({ suggestions: [] })
  })

  it('asks for areas in the Philippines only', async () => {
    await fetchAddressSuggestions('  Cabintan ')

    const [request] = fetchAutocompleteSuggestions.mock.calls[0]
    expect(request).toMatchObject({
      input: 'Cabintan',
      includedRegionCodes: ['ph'],
    })
    expect(request.includedPrimaryTypes).toContain('locality')
    // Google rejects requests with more than five types.
    expect(request.includedPrimaryTypes.length).toBeLessThanOrEqual(5)
  })

  it('returns plain suggestions and skips results that are not places', async () => {
    fetchAutocompleteSuggestions.mockResolvedValue({
      suggestions: [
        {
          placePrediction: {
            placeId: 'a',
            text: { text: 'Cabintan, Ormoc City, Leyte' },
            mainText: { text: 'Cabintan' },
            secondaryText: { text: 'Ormoc City, Leyte' },
          },
        },
        { placePrediction: null },
        { placePrediction: { placeId: 'b', text: { text: 'Leyte' } } },
      ],
    })

    expect(await fetchAddressSuggestions('Cabintan')).toEqual([
      {
        id: 'a',
        text: 'Cabintan, Ormoc City, Leyte',
        mainText: 'Cabintan',
        secondaryText: 'Ormoc City, Leyte',
      },
      { id: 'b', text: 'Leyte', mainText: 'Leyte', secondaryText: '' },
    ])
  })

  it('does not search for fewer than three characters', async () => {
    expect(await fetchAddressSuggestions(' Or ')).toEqual([])
    expect(maps.loadPlaces).not.toHaveBeenCalled()
  })

  it('returns nothing without an API key', async () => {
    maps.googleMapsApiKey = undefined
    expect(await fetchAddressSuggestions('Ormoc')).toEqual([])
    expect(maps.loadPlaces).not.toHaveBeenCalled()
  })

  it('returns nothing when Google fails', async () => {
    fetchAutocompleteSuggestions.mockRejectedValue(new Error('denied'))
    expect(await fetchAddressSuggestions('Ormoc')).toEqual([])
  })
})
