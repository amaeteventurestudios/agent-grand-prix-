// Lagos, raised: the Lagoon City Circuit the game already had, 2.4 times as large, on pillars between the city and the
// lagoon. The boats race on the lagoon, the aircraft over the lagoon and the city, and the road goes out over the water.
// No Three.js, so Node can test it.
import { SKY } from './venue.js';
import { loop, WATER_Y } from './skytrack.js';
import { raise } from './raise.js';

// the lagoon lies north of the start straight, between these two z values
export const SHORE = -165, FAR = -1260;
export const YARD = 8275;                      // where the cars join the road, metres into the lap
const J = { ramp: 70, rise: 7, gap: 160, fall: 7.2, land: 90, level: 60 };

const road = () => raise('lagos', { scale: 2.4, parts: [
  { id: 'start', at: 0 },
  { id: 'shore', at: 640, to: 5, over: 620 },            // up from the start straight, along the edge of the lagoon
  { id: 'climb', at: 1260, to: 16, over: 1180 },         // out over the water, round the hairpin and up to the top
  { id: 'top', at: 2440 },
  { id: 'fall', at: 3374, to: 8, over: 1030 },
  { id: 'town', at: 4404 },
  { id: 'rollin', at: 5628, roll: [0, 1] },
  { id: 'over', at: 5818, roll: [1, 1] },                // upside down
  { id: 'rollout', at: 5958, roll: [1, 2] },
  { id: 'settle', at: 6148 },
  { id: 'jump', at: 6402, jump: true, J },
  { id: 'runout', at: 6782 },
  { id: 'west', at: 6860, to: 4, over: 1100 },
  { id: 'pad', at: 7960 },                               // the cars from the landing platform join here
  { id: 'down', at: 8460, to: 2, over: 240 },
  { id: 'home', at: 8700, to: 1, over: 260 },
] });
const air = () => [
  { id: 'pier', len: 330, y: -5 },
  { id: 'climb', deg: 540, r: 128, to: 20, bank: 24 },   // round the tower in the lagoon, up to the top
  { id: 'top', len: 200 },
  { id: 'drop', deg: 90, r: 190, to: 10, bank: 24, more: 820 },      // over the start straight and into the city
  { id: 'city1', deg: 90, r: 190, bank: 40 },
  { id: 'city', len: 'a' },                              // west, across the middle of the course
  { id: 'city2', deg: 90, r: 190, bank: 40, more: 120 },
  { id: 'dive', deg: 90, r: 190, bank: 40, y: 27.4, over: 560 },
  { id: 'final', len: 1330 },                            // down past the landing platform
  { id: 'away', len: 800, y: 48, over: 420 },
  { id: 'turn1', deg: -90, r: 170, bank: 40 },
  { id: 'cross', len: 'b' },
  { id: 'turn2', deg: -90, r: 170, bank: 40, y: -5, over: 700, more: 480 },
];
const water = () => [
  { id: 'dock', len: 1140 },
  { id: 's1', deg: 45, r: 190 }, { id: 's2', deg: -90, r: 190 }, { id: 's3', deg: 45, r: 190 }, { id: 'west', len: 420 },
  { id: 'hair1', deg: 90, r: 160 }, { id: 'out', len: 'b' }, { id: 'hair2', deg: 90, r: 160 },
  { id: 'far1', len: 500 }, { id: 's4', deg: 40, r: 210 }, { id: 's5', deg: -80, r: 210 }, { id: 's6', deg: 40, r: 210 },
  { id: 'far2', len: 'a' }, { id: 's7', deg: 40, r: 210 }, { id: 's8', deg: -80, r: 210 }, { id: 's9', deg: 40, r: 210 }, { id: 'far3', len: 560 },
  { id: 'hair3', deg: 90, r: 160 }, { id: 'east', len: 220 }, { id: 'hair4', deg: 90, r: 160 },
  { id: 'near', len: 1500 },
];

export const LAGOS = {
  ...SKY, id: 'skylagos', city: 'Lagos', country: 'Nigeria', flag: '🇳🇬', region: 'West Africa', circuit: 'Lagoon City Skyway',
  sunAz: -2.42,                                // low over the lagoon, straight ahead at the jump
  levels: [1, 5, 16, 8, 4, 2, 1, 20, 10], water: 'lagoon', trees: 'palm', temp: 31,
  note: 'The Lagoon City Circuit, raised on pillars. Laps on the lagoon, then in the air, then on the road.',
  course: {
    road: (o) => loop(road(), { ...o, line: ['start', 0], even: ['climb', 'climb'] }), yard: () => YARD,
    air: (o) => loop(air, { ...o, y0: -5, line: ['pier', 134], even: ['city', 'city'], turn: 180 }), pad: (A) => A.marks.final[0] + 700,
    water: (o) => loop(water, { ...o, y0: WATER_Y, line: ['dock', 660], even: ['far2', 'far2'], turn: 180 }),
    land: (x, z) => Math.max(z - SHORE, FAR - z),
  },
};
