// Photos in src/assets/trails, named after the trail's slug. A missing photo is
// fine: the trail just shows none.
const photoBySlug = bySlug(
  import.meta.glob<string>('../../../assets/trails/*.{jpg,jpeg,png,webp}', {
    eager: true,
    import: 'default',
    query: '?url',
  }),
)

// The booking page has its own photos, all 960 × 540.
const bookingPhotoBySlug = bySlug(
  import.meta.glob<string>(
    '../../../assets/trails/booking/*.{jpg,jpeg,png,webp}',
    { eager: true, import: 'default', query: '?url' },
  ),
)

function bySlug(photoUrls: Record<string, string>) {
  return new Map(
    Object.entries(photoUrls).map(([path, url]) => [
      path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')),
      url,
    ]),
  )
}

export function trailPhotoUrl(slug: string) {
  return photoBySlug.get(slug)
}

export function bookingPhotoUrl(slug: string) {
  return bookingPhotoBySlug.get(slug) ?? trailPhotoUrl(slug)
}
