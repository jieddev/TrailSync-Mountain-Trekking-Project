// Photos in src/assets/trails, named after the trail's slug. A missing photo is
// fine: the trail just shows none.
const photoUrls = import.meta.glob<string>(
  '../../../assets/trails/*.{jpg,jpeg,png,webp}',
  { eager: true, import: 'default', query: '?url' },
)

const photoBySlug = new Map(
  Object.entries(photoUrls).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')),
    url,
  ]),
)

export function trailPhotoUrl(slug: string) {
  return photoBySlug.get(slug)
}
