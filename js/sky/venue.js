// The 2091 practice track. It is not in the calendar: it opens only with ?practice in the address or from
// practice.html, so dailies, seasons and saved races never see it.
//
// Two things here are meant to be changed:
//   city, country, flag   where the race is set (the words on screen)
//   topFeet               how high the road goes; every other height on the lap follows it
export const SKY = {
  id: 'sky2091', city: 'Detroit', country: 'USA', flag: '🇺🇸', region: 'North America',
  circuit: 'Riverfront Skyway, 2091', topFeet: 600,
  // Heights round the lap, in steps: 1 is the start, 20 is the top (topFeet)
  levels: [1, 20, 10, 5, 16, 8, 4, 2, 1],
  // the look of the place, read by the same code that builds the other venues
  biome: 'city', time: 'dusk', water: 'river', trees: 'none', treeDensity: 0, city01: 1, hills: 'none', kit: true,
  temp: 25, rain: 0, storm: 0, wear: 1, street: false, vmax: 1.3, sky: true,
  note: 'A practice build. Car, boat, eVTOL and car again, with a stop at each change.',
  biomeColors: { ground: '#a3a79a', verge: '#8fa070', soil: '#8b7b6a' },
};
// layout number of this track (1 and 2 are the generated flat circuits)
export const SKY_LAYOUT = 3;

// every boat has a name, painted on its deck (names.js): one for each of a team's two drivers
export const BOATS = {
  you: ['Mack Avenue', 'Second Shift'], atlas: ['Good Order', 'Clear Water'], lagoon: ['Eko Queen', 'Third Mainland'], sakura: ['First Light', 'Paper Crane'],
  harmattan: ['Red Wind', 'Teranga'], pampas: ['Sunday Lunch', 'Silver River'], kili: ['Snow Line', 'Long Rains'], monsoon: ['Umbrella', 'Downpour'],
  aurora: ['Cold Coffee', 'Late Sunset'], volta: ['Loud Music', 'Akwaba'],
};
