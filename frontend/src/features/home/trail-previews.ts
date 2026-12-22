export type TrailPreviewCamera = {
  center: { lat: number; lng: number; altitude: number }
  range: number
  tilt: number
  heading: number
  mode: 'SATELLITE'
}

export type TrailPreview = {
  // Matches the trail's catalog slug.
  id: string
  name: string
  subtitle: string
  kmlUrl: string
  camera: TrailPreviewCamera
}

// Every route is a provisional section of the Wikiloc track "Alto peak via
// lake janagdan and malingatong" by James Pialago, starting at the Cabintan
// jump-off. Replace them once verified route data is collected.
export const SULFATARA_PREVIEW: TrailPreview = {
  id: 'sulfatara',
  name: 'Sulfatara',
  subtitle: 'Provisional working trail',
  kmlUrl: '/trails/sulfatara.kml',
  camera: {
    center: { lat: 11.0901, lng: 124.728, altitude: 0 },
    range: 5000,
    tilt: 60,
    heading: 0,
    mode: 'SATELLITE',
  },
}

// The source track only reaches the 1,069 m high point on the Malingatong
// side trail (likely the view deck), not the summit.
export const MT_MALINGATONG_PREVIEW: TrailPreview = {
  id: 'mt-malingatong',
  name: 'Mt. Malingatong',
  subtitle: 'Provisional working trail, up to the view deck',
  kmlUrl: '/trails/mt-malingatong.kml',
  camera: {
    center: { lat: 11.0903, lng: 124.7284, altitude: 0 },
    range: 5200,
    tilt: 60,
    heading: 0,
    mode: 'SATELLITE',
  },
}

// Ends at the source track's highest point, 1,254 m, which is not confirmed as
// the summit.
export const ALTO_PEAK_PREVIEW: TrailPreview = {
  id: 'alto-peak',
  name: 'Alto Peak',
  subtitle: 'Provisional working trail, up to the highest recorded point',
  kmlUrl: '/trails/alto-peak.kml',
  camera: {
    center: { lat: 11.0953, lng: 124.732, altitude: 0 },
    range: 7500,
    tilt: 60,
    heading: 0,
    mode: 'SATELLITE',
  },
}

export const LAKE_JANAGDAN_PREVIEW: TrailPreview = {
  id: 'lake-janagdan',
  name: 'Lake Janagdan',
  subtitle: 'Provisional working trail, up to the lake',
  kmlUrl: '/trails/lake-janagdan.kml',
  camera: {
    center: { lat: 11.0897, lng: 124.7228, altitude: 0 },
    range: 5000,
    tilt: 60,
    heading: 0,
    mode: 'SATELLITE',
  },
}

export const TRAIL_PREVIEWS = [
  SULFATARA_PREVIEW,
  MT_MALINGATONG_PREVIEW,
  ALTO_PEAK_PREVIEW,
  LAKE_JANAGDAN_PREVIEW,
]
