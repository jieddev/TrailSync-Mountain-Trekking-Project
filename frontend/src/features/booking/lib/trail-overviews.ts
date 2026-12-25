export type TrailOverview = {
  introduction: string
  distance: string
  weather: string
  view: string
}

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
      'A rugged, ridge-focused Cabintan trail (view deck around 1,075 MASL; summit about 1,205 MASL) built for experienced hikers comfortable with narrow traverses, loose rock, and exposure.',
    distance: 'About 7–12 km estimated round trip.',
    weather:
      'Breezy to strong ridge winds, cool mountain temperatures, and rapid visibility drops; wet rock and steep edges require extra caution after showers.',
    view: 'Dramatic knife-edge ridges, neighboring peaks (including Mt. Aslom), and iconic framing of Alto Peak rising in the backdrop.',
  },
}

export function trailOverview(slug: string): TrailOverview | undefined {
  return TRAIL_OVERVIEWS[slug]
}
