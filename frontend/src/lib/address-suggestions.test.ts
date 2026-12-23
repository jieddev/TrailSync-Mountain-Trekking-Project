import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchAddressSuggestions } from './address-suggestions'

const fetchMock = vi.fn()

describe('fetchAddressSuggestions', () => {
  beforeEach(() => vi.stubGlobal('fetch', fetchMock))
  afterEach(() => {
    vi.unstubAllGlobals()
    fetchMock.mockReset()
  })

  it('returns each place with its full address', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        items: [
          { name: 'Cabintan', within: 'Ormoc City, Leyte' },
          { name: 'Leyte', within: '' },
        ],
      }),
    )

    expect(await fetchAddressSuggestions(' Cabintan ')).toEqual([
      {
        name: 'Cabintan',
        within: 'Ormoc City, Leyte',
        text: 'Cabintan, Ormoc City, Leyte',
      },
      { name: 'Leyte', within: '', text: 'Leyte' },
    ])
  })

  it('keeps the typed address out of the URL, which the server logs', async () => {
    fetchMock.mockResolvedValue(Response.json({ items: [] }))
    await fetchAddressSuggestions('Cabintan')

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toMatch(/\/api\/v1\/places\/search$/)
    expect(options).toMatchObject({
      method: 'POST',
      body: JSON.stringify({ query: 'Cabintan' }),
    })
  })

  it('does not search for fewer than three characters', async () => {
    expect(await fetchAddressSuggestions(' Or ')).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns null, not an empty list, when the request fails', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline'))
    expect(await fetchAddressSuggestions('Ormoc')).toBeNull()
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 500 }))
    expect(await fetchAddressSuggestions('Ormoc')).toBeNull()
  })
})
