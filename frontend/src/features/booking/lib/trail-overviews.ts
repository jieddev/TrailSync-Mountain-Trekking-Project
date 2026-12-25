export type TrailOverview = {
  introduction: string
  distance: string
  weather: string
  view: string
}

// Trails whose route has not been measured yet.
const UNKNOWN_DISTANCE = 'To be confirmed by the tourism office.'

// What hikers read about their trail while booking, keyed by catalog slug.
// Distances are estimates until the routes are verified.
const TRAIL_OVERVIEWS: Record<string, TrailOverview> = {
  sulfatara: {
    introduction:
      'A geothermal and forest route in Barangay Cabintan that highlights the volcanic character of the Ormoc highland corridor, best suited for hikers looking for steaming vents, mineral terrain, and shorter-to-moderate guided excursions managed through the local tourism check-in.',
    distance:
      'About 4–7 km estimated round trip, depending on the jump-off and turnaround point.',
    weather:
      'Cool to mild upland air with frequent morning mist and quick-shifting drizzle; generally about 18°C–24°C depending on cloud cover, with slicker footing after rain.',
    view: 'Sulfur fumaroles, altered rock formations, mossy canopy pockets, and glimpses of surrounding Cabintan ridges when the fog clears.',
  },
  'alto-peak': {
    introduction:
      'The signature major climb of Eastern Visayas (1,332 MASL) inside the Mt. Aminduen range, drawing endurance trekkers for sustained elevation gain, mossy forest transitions, and summit camping itineraries.',
    distance: 'About 14.6 km, out and back.',
    weather:
      'Cold and windy near the summit ridge, typically about 15°C–22°C across seasonal highs and lows, with heavy rain common during wet months (July–January) and brisk gusts at exposed points.',
    view: '360-degree highland panoramas across Leyte’s mountain spine, sea-of-clouds mornings, and distant coastal and valley silhouettes on clear days.',
  },
  'lake-janagdan': {
    introduction:
      'A crater-lake trek within the Aminduen range (about 1,120 MASL) that pairs a steady forested climb with a calm volcanic basin, ideal for eco-tourists seeking a scenic lakeside stopover and strict leave-no-trace stewardship.',
    distance:
      'About 6–10 km estimated round trip, typically around 2 hours uphill.',
    weather:
      'Crisp, damp highland conditions with lingering basin fog, cool water temperatures, and higher water levels during wetter months (roughly July–January).',
    view: 'Mirror-like crater waters framed by mossy trees, fallen storm timber along the shoreline, and quiet green caldera walls.',
  },
  'mt-malingatong': {
    introduction:
      'A rugged, ridge-focused Cabintan trail up to the view deck (around 1,075 MASL), built for experienced hikers comfortable with narrow traverses, loose rock, and exposure.',
    distance: 'About 7–12 km estimated round trip.',
    weather:
      'Breezy to strong ridge winds, cool mountain temperatures, and rapid visibility drops; wet rock and steep edges require extra caution after showers.',
    view: 'Dramatic knife-edge ridges, neighboring peaks (including Mt. Aslum), and iconic framing of Alto Peak rising in the backdrop.',
  },
  'malingatong-summit': {
    introduction:
      'A higher-commitment climb past the Malingatong view deck to the upper summit (about 1,205 MASL), suited for trekkers who want to reach the summit marker rather than stop at the viewpoint.',
    distance: 'Longer than the view deck trail. ' + UNKNOWN_DISTANCE,
    weather:
      'Cool upland air with stronger ridge gusts and morning mist; generally about 16°C–23°C, with slicker footing after rain.',
    view: 'Narrow forested and rocky summit approaches, open ridgelines, and views toward Mt. Aslum and Alto Peak when the clouds lift.',
  },
  'mt-aslum': {
    introduction:
      'A neighboring peak in the Cabintan ridge lineup, ideal for hikers looking for an alternative summit to Malingatong and Alto Peak.',
    distance: UNKNOWN_DISTANCE,
    weather:
      'Breezy upland conditions with cool temperatures and quick cloud build-up; the climb gets slicker after rain.',
    view: 'Ridge-to-peak views across the Ormoc highland corridor and the neighboring Malingatong and Aminduen mountains.',
  },
  'mag-aso-falls': {
    introduction:
      'A waterfall trek through a shaded ravine, with a cooler basin atmosphere than the exposed ridges, managed through the local tourism check-in.',
    distance: UNKNOWN_DISTANCE,
    weather:
      'Damp, cool gorge air with more mist near the falls and slippery rocks after showers.',
    view: 'Plunging falls framed by lush Cabintan greenery and volcanic rock walls.',
  },
  'alindahaw-falls': {
    introduction:
      'A scenic waterfall route geared toward hikers looking for a dedicated falls stopover and moderate forest pacing.',
    distance: UNKNOWN_DISTANCE,
    weather:
      'Mild to cool, humid upland air with spray near the falls and slick trail sections after rain.',
    view: 'A tall, slender waterfall drop set against forested slopes and rocky basin edges.',
  },
  'kwaknit-falls': {
    introduction:
      'A quieter waterfall destination, well suited for shorter-to-moderate guided outings and eco-tourism trips.',
    distance: UNKNOWN_DISTANCE,
    weather:
      'Cool, humid forest conditions with brisk mist near the plunge pool and muddy approaches during wet months.',
    view: 'A secluded falls pocket with mossy boulders and a dense highland canopy.',
  },
}

export function trailOverview(slug: string): TrailOverview | undefined {
  return TRAIL_OVERVIEWS[slug]
}
