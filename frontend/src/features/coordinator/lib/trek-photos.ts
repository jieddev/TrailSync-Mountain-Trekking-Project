// "Sun, Nov 1, 2026 · 10:15:30 AM" in Manila time: the exact moment the guide's
// phone took the photo.
export function formatPhotoTime(iso: string) {
  const date = new Date(iso)
  const day = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
  const time = new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
  return `${day} · ${time}`
}

type PhotoLocation = {
  latitude: number
  longitude: number
  accuracyM: number | null
}

// "650 m" or "1.8 km along the trail": how far from the trail start the photo
// was taken.
export function formatTrailDistance(meters: number) {
  const distance =
    meters < 1000
      ? `${Math.round(meters)} m`
      : `${(meters / 1000).toFixed(1)} km`
  return `${distance} along the trail`
}

// "11.08120, 124.73010 · ±8 m": the photo's geotag, to 5 decimals (about 1 m).
export function formatPhotoLocation(location: PhotoLocation) {
  const coordinates = `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
  return location.accuracyM === null
    ? coordinates
    : `${coordinates} · ±${Math.round(location.accuracyM)} m`
}

// Opens the spot in Google Maps.
export function photoMapUrl(location: PhotoLocation) {
  return `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`
}
