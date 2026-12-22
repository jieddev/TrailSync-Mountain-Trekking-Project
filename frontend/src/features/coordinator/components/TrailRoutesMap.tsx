import { useEffect, useRef, useState } from 'react'

import {
  googleMapsApiKey,
  loadMaps2d,
  type GoogleMap,
  type LatLng,
  type LatLngBoundsLiteral,
  type Maps2DLibrary,
  type MapsEventListener,
  type Marker,
  type MarkerLabel,
  type Polyline,
} from '../../../lib/google-maps'
import { parseKmlLineStrings } from '../../home/lib/kml'
import { SULFATARA_PREVIEW, TRAIL_PREVIEWS } from '../../home/trail-previews'
import { trailGroupsLabel } from '../lib/on-the-trail'

type MapState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'error'; reason: 'missing-key' | 'load-failed' }

type LoadedMap = { map: GoogleMap; maps: Maps2DLibrary }

// What the map draws for one trail: its route lines (outline and colour) and,
// while groups are on it, a label at the route's end.
type TrailOverlay = {
  lines: { casing: Polyline; line: Polyline }[]
  end: LatLng | null
  marker: Marker | null
}

// Same look as the guide app's map: a trail with groups on it in TrailSync
// green with a white outline, on satellite imagery with labels. Trails with
// no one on them are drawn faded.
const TRAIL_COLOR = '#008755'
const IDLE_TRAIL_COLOR = '#d5e1da'
// Space kept between the trail routes and the map's edge, in pixels.
const ROUTE_PADDING = 40

// Draw order: faded trails under trails with groups. Markers always draw
// above lines on a flat map.
const Z_IDLE = 1
const Z_ACTIVE = 3

// The trail's name and group count, readable on dark imagery.
const markerLabel = (text: string): MarkerLabel => ({
  text,
  color: '#ffffff',
  fontSize: '12px',
  fontWeight: '700',
  className: '[text-shadow:0_1px_3px_rgb(0_0_0/0.9)]',
})

// Every trail route on one flat satellite map. Trails with groups on them are
// highlighted and labelled with how many groups are out. Where the groups are
// on the trail is not tracked.
export default function TrailRoutesMap({
  groupsByTrail,
}: {
  // Groups on the trail now, by trail slug.
  groupsByTrail: Map<string, number>
}) {
  const mapHostRef = useRef<HTMLDivElement>(null)
  const overlaysRef = useRef(new Map<string, TrailOverlay>())
  const apiKey = googleMapsApiKey
  const [mapState, setMapState] = useState<MapState>(
    apiKey ? { status: 'loading' } : { status: 'error', reason: 'missing-key' },
  )
  const [loadedMap, setLoadedMap] = useState<LoadedMap | null>(null)
  // Bumped once the routes are drawn, so the styling effect runs on them.
  const [routesDrawn, setRoutesDrawn] = useState(0)

  // The map and the trail routes are created once.
  useEffect(() => {
    if (!apiKey) return

    let isCurrent = true
    const overlays = overlaysRef.current
    let resizeObserver: ResizeObserver | null = null
    let idleListener: MapsEventListener | null = null

    async function initializeMap(key: string) {
      try {
        const maps = await loadMaps2d(key)
        if (!isCurrent || !mapHostRef.current) return

        const { lat, lng } = SULFATARA_PREVIEW.camera.center
        const map = new maps.Map(mapHostRef.current, {
          center: { lat, lng },
          zoom: 14,
          mapTypeId: 'hybrid',
          streetViewControl: false,
          clickableIcons: false,
          // The view is fixed to the whole route: no dragging or zooming.
          gestureHandling: 'none',
          draggable: false,
          zoomControl: false,
          scrollwheel: false,
          disableDoubleClickZoom: true,
          keyboardShortcuts: false,
        })
        setMapState({ status: 'ready' })
        setLoadedMap({ map, maps })

        // A missing route shouldn't take the other trails down with it.
        const routes = await Promise.all(
          TRAIL_PREVIEWS.map((preview) =>
            loadRoute(preview.kmlUrl).catch((error: unknown) => {
              console.error(`${preview.name} route failed to load:`, error)
              return []
            }),
          ),
        )
        if (!isCurrent) return
        TRAIL_PREVIEWS.forEach((preview, index) => {
          const paths = routes[index]
          const lastPath = paths[paths.length - 1]
          overlays.set(preview.id, {
            lines: paths.map((path) => ({
              casing: new maps.Polyline({
                map,
                path,
                strokeColor: '#ffffff',
                strokeWeight: 8,
                clickable: false,
              }),
              line: new maps.Polyline({
                map,
                path,
                strokeWeight: 5,
                clickable: false,
              }),
            })),
            end: lastPath?.[lastPath.length - 1] ?? null,
            marker: null,
          })
        })
        setRoutesDrawn((count) => count + 1)

        const bounds = boundsOf(routes.flat(2))
        if (!bounds) return

        // Fits every route from start to end, then pins the zoom there so
        // pinch gestures can't change it either. Re-fits when the map resizes.
        const fitRoute = () => {
          idleListener?.remove()
          map.setOptions({ minZoom: null, maxZoom: null })
          map.fitBounds(bounds, ROUTE_PADDING)
          idleListener = map.addListener('idle', () => {
            idleListener?.remove()
            idleListener = null
            const zoom = map.getZoom()
            if (zoom !== undefined)
              map.setOptions({ minZoom: zoom, maxZoom: zoom })
          })
        }
        fitRoute()
        if (mapHostRef.current) {
          resizeObserver = new ResizeObserver(fitRoute)
          resizeObserver.observe(mapHostRef.current)
        }
      } catch (error) {
        console.error('Trail map failed to load:', error)
        if (isCurrent) setMapState({ status: 'error', reason: 'load-failed' })
      }
    }

    void initializeMap(apiKey)

    return () => {
      isCurrent = false
      resizeObserver?.disconnect()
      idleListener?.remove()
      for (const overlay of overlays.values()) {
        for (const { casing, line } of overlay.lines) {
          casing.setMap(null)
          line.setMap(null)
        }
        overlay.marker?.setMap(null)
      }
      overlays.clear()
    }
  }, [apiKey])

  // Each refresh restyles the routes in place, so nothing flickers.
  useEffect(() => {
    if (!loadedMap) return
    const { map, maps } = loadedMap

    for (const preview of TRAIL_PREVIEWS) {
      const overlay = overlaysRef.current.get(preview.id)
      if (!overlay) continue
      const count = groupsByTrail.get(preview.id) ?? 0
      const active = count > 0
      for (const { casing, line } of overlay.lines) {
        casing.setOptions({
          strokeOpacity: active ? 1 : 0.5,
          zIndex: active ? Z_ACTIVE : Z_IDLE,
        })
        line.setOptions({
          strokeColor: active ? TRAIL_COLOR : IDLE_TRAIL_COLOR,
          strokeOpacity: active ? 1 : 0.7,
          zIndex: (active ? Z_ACTIVE : Z_IDLE) + 1,
        })
      }

      if (!active || !overlay.end) {
        overlay.marker?.setMap(null)
        overlay.marker = null
        continue
      }
      const label = markerLabel(trailGroupsLabel(preview.name, count))
      if (overlay.marker) {
        overlay.marker.setLabel(label)
        overlay.marker.setTitle(label.text)
        continue
      }
      overlay.marker = new maps.Marker({
        map,
        position: overlay.end,
        icon: {
          path: maps.SymbolPath.CIRCLE,
          scale: 7,
          fillColor: TRAIL_COLOR,
          fillOpacity: 1,
          strokeColor: '#ffffff',
          strokeWeight: 3,
          // Puts the label above the dot instead of on it.
          labelOrigin: new maps.Point(0, -2.6),
        },
        label,
        title: label.text,
        zIndex: 1000,
      })
    }
  }, [loadedMap, groupsByTrail, routesDrawn])

  return (
    <div className="relative h-[28rem] overflow-hidden rounded-xl border border-[#d5e1da] bg-[#e8f1eb] lg:h-[36rem]">
      <div ref={mapHostRef} className="absolute inset-0" />
      {mapState.status !== 'ready' && (
        <div
          aria-live="polite"
          className="absolute inset-0 grid place-items-center bg-[#e8f1eb] p-6 text-center text-sm text-[#52675e]"
          role={mapState.status === 'loading' ? 'status' : undefined}
        >
          {mapState.status === 'loading' && <span>Loading the trail map…</span>}
          {mapState.status === 'error' && mapState.reason === 'missing-key' && (
            <span>
              Add VITE_GOOGLE_MAPS_API_KEY to frontend/.env.local, then restart
              the dev server.
            </span>
          )}
          {mapState.status === 'error' && mapState.reason === 'load-failed' && (
            <span>
              The map could not load. Check that the Maps JavaScript API is
              enabled, billing is active, and your key allows this site's
              referrer.
            </span>
          )}
        </div>
      )}
    </div>
  )
}

async function loadRoute(kmlUrl: string): Promise<LatLng[][]> {
  const response = await fetch(kmlUrl)
  if (!response.ok)
    throw new Error(`Failed to fetch trail KML: ${response.status}`)
  return parseKmlLineStrings(await response.text()).map((line) =>
    line.map(({ lat, lng }) => ({ lat, lng })),
  )
}

function boundsOf(points: LatLng[]): LatLngBoundsLiteral | null {
  if (points.length === 0) return null
  const lats = points.map((p) => p.lat)
  const lngs = points.map((p) => p.lng)
  return {
    north: Math.max(...lats),
    south: Math.min(...lats),
    east: Math.max(...lngs),
    west: Math.min(...lngs),
  }
}
