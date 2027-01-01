// The courses. One for now: the grey test run, a bit of everything (fast, slow, jumps, traps).
import { CANNONS, SHOTS, shotKind, volleys } from './cannons.ts';
import { MAZE, mazeKind, MAZES, mazes } from './arrows.ts';
import { COLORS, dyeKind, DYES, dyes, rounds } from './colors.ts';
import { asedio, SIEGES, siegeKind, sieges } from './asedio.ts';
import { carpet, carpetKind, CARPETS, carpets } from './carpet.ts';
import { breadth, delta, deltaKind, DELTAS, deltas, type Fork } from './delta.ts';
import { HALFPIPE, swinging, swingKind, swings, SWINGS } from './halfpipe.ts';
import { HERD, herdKind, HERDS, herds, stampede } from './herd.ts';
import { ARCHES, flightKind, flights, FLIGHTS } from './arches.ts';
import { coil, coilKind, COILS, coils, PIPE, PIPE_R } from './pipe.ts';
import { DIVE, diveKind, DIVES, dives } from './dive.ts';
import { rapidKind, RAPIDS, rapids, RIVER } from './rapids.ts';
import { PINBALL, tableKind, TABLES, tables } from './pinball.ts';
import { LEAVES, leaves, leavesKind, TALL } from './leaves.ts';
import { CORKSCREW, TWISTS, twistKind, twists } from './corkscrew.ts';
import { FANS, WINDS, windKind, winds as windy } from './fans.ts';
import { boreKind, BORES, bores, TUBE } from './tube.ts';
import { BENDS, weaveKind, WEAVES, weaves } from './bends.ts';
import { leapKind, LEAPS, leaps, RAMP } from './leaps.ts';
import { shellKind, SHELLS, shells, SNAIL } from './snail.ts';
import { TURNS, turns, UTURN, uturnKind } from './uturns.ts';
import { boostRows, braidKind, BRAIDS, braids, HELIX, HELIX_R } from './helix.ts';
import { FINAL, finalKind, FINALS, finals } from './finals.ts';
import { LEDGE, ledgeKind, LEDGES, ledges } from './ledges.ts';
import { VOID, voidKind, VOIDS, voids } from './voids.ts';
import { cabled, CABLES, cablesOriginal, lineKind, LINES } from './cables.ts';
import { SPIRAL, whirlKind, WHIRLS, whirls } from './spiral.ts';
import { START, startKind, STARTS, starts } from './start.ts';
import { DOORS, doorRows, GATES, gateKind, gates as gateways } from './doors.ts';
import { PRESSES, pressRows, stampKind, STAMPS, stamps } from './presses.ts';
import { ROTORS, spinKind, SPINS, spins } from './rotors.ts';
import { BALANCE, plankKind, PLANKS, planks } from './balance.ts';
import { beatKind, BEATS, beats, POPPERS, popping } from './poppers.ts';
import { PLATE_KINDS, plateKind, PLATES, plates as platforms } from './plates.ts';
import { SOAR, soarKind, SOARS, soars } from './soar.ts';
import { bridged, type Out } from './well.ts';
import { swallowed } from './hole.ts';
import { lifted, type Over } from './upfall.ts';
import { spun, YARNS, type Yarn } from './yarn.ts';
import { HUMPS, rollKind, rolls, ROLLS } from './humps.ts';
import { ladera, SLOPES, slopeKind, slopes } from './ladera.ts';
import { bridge, stack, type Spine } from './crags.ts';
import { storm, stormKind, storms, STORMS } from './storm.ts';
import { LOGS, logs, logsKind } from './logs.ts';
import { lured } from './lures.ts';
import { FLUME_R, TORRENT, torrent, torrentKind, TORRENTS, torrents } from './torrent.ts';
import { CROSSINGS, crossingKind, crossings, lanes, TRAFFIC } from './traffic.ts';
import { swell, swellKind, SWELLS, swells, WAVES } from './waves.ts';
import { cook, cut, draw, join, type Maker, type Piece, type Recipe, sound } from './pieces.ts';
import { HELIX_LEN, type Course, type Placed, type TrapIn } from './track.ts';

const pins: Placed<TrapIn>[] = [];
for (let row = 0; row < 6; row++)
  for (let k = -2; k <= 2; k++) {
    const lat = k * 4.4 + (row % 2 ? 2.2 : 0);
    if (Math.abs(lat) < 10) pins.push({ in: 'Pinball', at: 20 + row * 11, lat, kind: 'pin', r: 0.7 });
  }

const tube: Placed<TrapIn>[] = [];
for (const [at, lats] of [[72, [-6, -2, 2, 6]], [84, [-4, 0, 4]], [104, [15, 19]], [160, [-6, -2, 2, 6]]] as const) for (const lat of lats) tube.push({ in: 'Tubo', at, lat, kind: 'pin', r: 0.7 });
// these throw you right across, to the other side of the tube
for (const lat of [-4.6, 0, 4.6]) tube.push({ in: 'Tubo', at: 130, lat, kind: 'popper', half: 1.9, period: 1.5, phase: lat * 0.07 });

// two floors: plates sliding from side to side up here, and for whoever falls off, mud and rows of bars down there. The rows
// step down first, then go level, then climb: only where you see a plate's front do you have to jump
const plates: Placed<TrapIn>[] = [], bars: Placed<TrapIn>[] = [];
([[5.2, 4.3, 1.5, [0], 79, 9.6], [3.6, 2.2, 1.9, [-5.4, 5.4], 113, 8.4], [5, 4, 1.7, [0], 147, 7.2], [3.6, 2.2, 1.9, [-5.4, 5.4], 179, 7.2], [5, 4, 1.7, [0], 211, 7.2], [5.4, 3.4, 1.6, [0], 245, 8.6], [5.4, 3.4, 1.6, [0], 279, 10]] as const).forEach(([hx, travel, speed, lats, at, up], i) => {
  for (const lat of lats) plates.push({ in: 'Plataformas', at, lat, kind: 'plate', hx, hz: 14, up, travel, speed, phase: i * 1.9 + (lat > 0 ? Math.PI : 0) });
});
for (let row = 0; row < 7; row++)
  for (let k = -2; k <= 2; k++) {
    const lat = k * 4.4 + (row % 2 ? 2.2 : 0);
    if (Math.abs(lat) < 10) bars.push({ in: 'Plataformas', at: 92 + row * 29, lat, kind: 'pin', r: 0.45, tall: 4.5 });
  }

// huge balls swinging from wall to wall in half a pipe
const boulders = swinging([0, 1, 2, 3, 4].map((i) => [62 + i * 38, 3.8, 9.5, 1.5 + i * 0.1, i * 2.1] as const));

// wind: three across, to the side with the posts and the mud; then two in the floor, to fly over the bars
const fans: Placed<TrapIn>[] = [];
for (const [at, side] of [[42, -1], [84, 1], [126, -1]] as const) {
  fans.push({ in: 'Ventiladores', at, lat: side * 13, kind: 'fan', r: 4.6, len: 22, force: 48 });
  for (const lat of [3.6, 7]) fans.push({ in: 'Ventiladores', at: at + 15, lat: -side * lat, kind: 'pin', r: 0.7 });
}
for (const lat of [-4.6, 4.6]) fans.push({ in: 'Ventiladores', at: 172, lat, kind: 'fan', r: 3, len: 6, force: 20, up: true });
for (const row of [0, 1]) for (let k = -2; k <= 2; k++) if (!row || k < 2) fans.push({ in: 'Ventiladores', at: 190 + row * 11, lat: k * 3.9 + row * 1.95, kind: 'pin', r: 0.45, tall: 3 });

// petals across the second half of the tube, standing still: roll round to the gap. By the sides; then the left one shut; then only
// the floor or the ceiling; then only the ceiling
([[2, 80, 90], [3, 62, 0], [2, 118, 0], [1, 240, -90]] as const).forEach(([n, wide, at0], i) => tube.push({ in: 'Tubo', at: 212 + i * 58, kind: 'blades', r: 5.5, n, wide, at0, slips: true }));

// round the outside of the pipe: 206° one way, and back
const around = coil([0, 12, 24, 36, 24, 12, 0]);

// arches in the air: the first on the lip of the ramp, everyone goes through it; the rest from side to side, further apart as you go faster
const gates: Placed<TrapIn>[] = ([[101, 0, 4, 0], [163, 7, 10.5, 0], [231, -4, 10.5, 0], [305, 6, 10, 0], [385, -3, 9, 95]] as const).map(([at, lat, up, land]) => ({ in: 'Vuelo de arcos', at, lat, kind: 'gate', half: at < 110 ? 7.4 : 4.4, high: 4.4, up, ...(land && { land }) }));

// the inside of the spiral is the short way: between posts
const spiral: Placed<TrapIn>[] = [];
[90, 118, 146, 196, 224].forEach((at, i) => { for (const lat of i % 2 ? [6.5, 13.5] : [10, 16]) spiral.push({ in: 'Espiral', at, lat, kind: 'pin', r: 0.8 }); });

// a corridor of mushrooms: there's a way between them, tight; touch one and off you go, often onto another
const mushrooms: Placed<TrapIn>[] = [];
for (let row = 0; row < 15; row++) for (const lat of row % 2 ? [-4.25, 4.25] : [-8.5, 0, 8.5]) mushrooms.push({ in: 'Hongos', at: 74 + row * 14, lat, kind: 'mushroom', r: 2.8 });
// (and small ones by the walls, or along them you'd go by without touching any)
for (let row = 1; row < 15; row += 2) for (const lat of [-11.3, 11.3]) mushrooms.push({ in: 'Hongos', at: 74 + row * 14, lat, kind: 'mushroom', r: 1.6 });

// arrows: from the entrance only two columns are quick, and none goes straight; the others send you round and round, but never for ever
const ARROWS = [
  'FFFFFFF',
  'RFRRFRF',
  'FFRBFFL',
  'RRFLFFB',
  'FFLBLFF',
  'RFRBBFF',
  'FFFFRRF',
  'RFFFRBF',
  'FLLRRFL',
  'FBLLFFB',
  'FRRRFRF',
  'RFBLFLF',
  'RFBLFLF',
  'BRBLRFF',
];

const presses = pressRows([[1.9, 0.33], [1.9, -0.33], [2.1, 0], [1.7, 0.33], [1.9, 0]]);

// tall bars: two that sweep the edges, turning opposite ways, and one behind them for the middle; ever faster
const tallBars: Placed<TrapIn>[] = [];
([[52, 1.6], [116, -1.9], [180, 2.2]] as const).forEach(([at, speed], i) => {
  for (const k of [-1, 1]) tallBars.push({ in: 'Aspas altas', at, lat: k * 5.4, kind: 'sweeper', arm: 5.2, n: 2, speed: k * speed, phase: k > 0 ? Math.PI / 2 : 0 });
  tallBars.push({ in: 'Aspas altas', at: at + 19, kind: 'sweeper', arm: 8, n: 2, speed: -speed * 0.8, phase: i });
});

// things crossing, each lane always the same way; ever faster and closer, the last two lanes together and against each other
const traffic = lanes([
  [64, 'ball', 3.4, 3.4, 22, 10], [110, 'log', 2.8, 6, 21, -12], [160, 'cube', 2.8, 2.8, 20, 11], [206, 'ball', 4.2, 4.2, 24, -16],
  [254, 'log', 2.8, 6, 21, 17], [298, 'cube', 3.2, 3.2, 23, -14], [346, 'ball', 3.2, 3.2, 23, 18], [357, 'ball', 3.2, 3.2, 23, -18],
]);

// flying free: rings that push, from side to side and up and down, and great rocks between them: stacks, straight and leaning, and bridges to go under or over. Straight from
// ring to ring there is always room
const rings: Placed<TrapIn>[] = ([[112, 0, 1, 4.6], [160, 5, 3], [206, 9, -1], [252, 4, -6], [298, -3, -4], [344, -9, 1], [390, -5, 6], [436, 2, 3], [482, 8, -2], [528, 3, -7], [574, -4, -2], [620, -8, 4], [664, 0, 2], [708, 0, 0]] as const).map(([at, lat, up, r = 3.6]) => ({ in: SOAR, at, lat, kind: 'ring', r, up }));
const crags: Placed<TrapIn>[] = [];
const crag = (at: number, spine: Spine) => crags.push({ in: SOAR, at, kind: 'crag', spine });
for (const [at, lat, r] of [[184, -4, 3.6], [230, 13, 3.4], [230, -6, 3.4], [321, 6, 3.6], [413, 8, 3.4], [413, -11, 3.6], [552, 10, 3.6], [552, -10, 3.4]] as const) crag(at, stack(lat, r));
for (const [at, up] of [[321, 10.5], [367, -7], [505, 4]] as const) for (const x of bridge(0, 33, up, 2.9)) crag(at, x); // (its legs beyond the edge of the sky: at it, they pushed you out)
crag(460, stack(4, 3.2, 14, -69));
crag(600, stack(-2, 3.2, 14, 66));
for (const [at, half, up, r] of [[276, 11, 6, 2.9], [642, 10.5, 11, 2.4]] as const) for (const x of bridge(0, half, up, r)) crag(at, x); // (the last one slimmer: the sky is closing there)

// flying through a storm: its currents take you, faster, and wind between the rocks
const STORM = 'La Tormenta';
const winds = storm(STORM, { at: 236, every: 108, way: 'RU LDR ULD' });

// a flying carpet over a road, and the clouds that blow you off it: one at a time, then by turns from either side, then blow after blow on the narrowest of it
const CARPET = 'La Alfombra';
const flying = carpet(CARPET, { at: 84, first: 172, every: 61, up: 11, acts: [
  { half: 7.4, period: 3, way: 'C> R</ L>/' },
  { half: 6, period: 2.6, way: 'R> L</ C> R</' },
  { half: 5, period: 2.6, way: 'L>/ R</ Cx Lx' },
] });

// straight down, dodging platforms: one side, the other, the middle, a slot... Seen from far above, one after another
const slabs: Placed<TrapIn>[] = ([
  [200, -9, 0, 8, 13], [258, 9, 0, 8, 13], [316, 0, 7, 17, 6], [372, 0, 0, 6, 6], [426, -11, 0, 6, 13], [426, 11, 0, 6, 13],
  [482, 0, -6, 17, 7], [536, 9, 0, 9, 13], [588, -9, 0, 9, 13],
] as const).map(([at, lat, up, hx, hy]) => ({ in: DIVE, at, lat, kind: 'slab', hx, hy, up }));

// arches that paint you, and rows of boosts of either colour. First as many of one as of the other; then hardly any of the first (B = 0, the left
// arch at first), and at last hardly any of the second: better to change
const painted = rounds([[-1, ['BYBY', 'YBYB', 'BYYB']], [1, ['YBYY', 'YYYB', 'BYYY']], [1, ['BBYB', 'YBBB', 'BBBY']]]);

// rocks in the river: some part the good streak, some wait where a short one dies out
const rocks: Placed<TrapIn>[] = ([
  [112, 3, 1.5], [146, -5.5, 1.7], [168, 7.5, 1.9], [196, -3, 1.6], [212, 7.6, 1.6], [236, -8, 1.9], [262, 1.5, 1.7], [290, -6.4, 1.8], [318, 4.6, 1.5], [350, -3.6, 1.2],
] as const).map(([at, lat, r]) => ({ in: 'Río bravo', at, lat, kind: 'rock', r, tall: 4 }));

// a river that parts twice: first in two, then in three; the quick arm on the inside of each bend, where the dark water leads
const DELTA = 'El Delta';
const FORKS: Fork[] = [
  { at: 206, len: 250, isle: 20, from: [70, 0], arms: [{ kind: 'quick', wide: 17, rows: 'RlrXlRrlL' }, { kind: 'calm', wide: 21, rows: '-L--R' }] },
  { at: 640, len: 250, isle: 12, from: [492, -4], arms: [{ kind: 'calm', wide: 20, rows: '--R--' }, { kind: 'mixed', wide: 16, rows: 'L-rL-' }, { kind: 'quick', wide: 16, rows: 'LrlXrLlrX' }] },
];
const arms = delta(DELTA, FORKS), [TWO, THREE] = FORKS.map(breadth);

// a mountainside: over its brow the floor drops away, and down through three woods, ever steeper and thicker; between them a shelf throws you out over the next
const SLOPE = 'La Ladera';
const wild = ladera(SLOPE, [
  { at: 176, rows: ['..T.S.T..', 'T...>..T.', '.S.T..S.T', '..T>..T..', 'T...T..T.'] },
  { at: 410, rows: ['T..S..TT.', '.T.>.T..T', '..TT.S.T.', 'T..S>.T..', '.TT..T.ST'] },
  { at: 650, rows: ['.T.ST.T.T', 'T.T..>.T.', '.ST.TT..T', 'T..T>.S.T', '.T.S.TT..'] },
]);

// down along the ramparts, under fire: their balls stay where they fall and draw the way, until the next ones redraw it; then between two walls, whole volleys going on ahead; and the wall at the end, blown open for you to fly out
const SIEGE = 'El Asedio';
const siege = asedio(SIEGE, [
  { at: 98, every: 42, side: -1, wide: 21, rows: ['..X.. X....', 'X...X ..X..|.>...', '.XX.. X.X..', 'X..X. ...X.|..>..', '.X..X .XX..'] },
  { at: 322, every: 42, side: 1, wide: 21, rows: ['X...X .X..X|..>..', '.XX.. ..XX.', 'X.X.. ..X.X|.>...', '..XX. .XX..', 'X...X X...X .X..X|..>..'] },
  { at: 556, every: 52, side: 0, wide: 21, march: 0.8, rows: ['XX..X XXX..', '..XXX X..XX', 'XXX.. XX..X', 'XX.XX X..XX|..>..'] },
]);
const breach: Placed<TrapIn> = { in: SIEGE, at: 846, kind: 'breach' };

// a stampede of sheep down a road that winds: they come in over the wall, fill it from side to side, for you to go over their backs, and leave the same way
const herd = stampede(HERD, { at: 40, long: 790, width: 24 });

// cannons, and what is down there for whoever rolls past them
const cannons: Placed<TrapIn>[] = [];
for (const lat of [-5.2, 5.2]) cannons.push({ in: 'Cañones', at: 62, lat, kind: 'cannon', r: 2.7, range: 95, to: Math.sign(lat) * 6.4 });
cannons.push({ in: 'Cañones', at: 232, kind: 'cannon', r: 2.7, range: 110, to: 0 });
for (const from of [84, 256]) for (let row = 0; row < 4; row++) for (let k = -2; k <= 2; k++) if (row % 2 === 0 || k < 2) cannons.push({ in: 'Cañones', at: from + row * 14, lat: k * 4.4 + (row % 2 ? 2.2 : 0), kind: 'pin', r: 0.7 });

// the capsules: only where nothing else happens, ~30 m or more before the next trap; each row its own section's (dev/docs/aros-y-capsulas.md).
// Four abreast, the middle ones so many metres from the centre and the others as far apart: at 2.4, however you come you get one
const capsules: Placed<TrapIn>[] = ([['Rampa', 160], ['Plataformas', 27], [TORRENT, 1060], ['Hongos', 34], [HUMPS, 615], [STORM, 1165], ['Flechas', 183, 5.2], [SLOPE, 60], [DIVE, 960], ['Cañones', 26], [SOAR, 827]] as [string, number, number?][])
  .flatMap(([at, m, apart = 2.4]) => [-3, -1, 1, 3].map((k) => ({ in: at, at: m, lat: k * apart, kind: 'capsule' as const })));

export const TEST_COURSE: Course = {
  name: 'Pista de pruebas',
  stretches: [
    { name: 'Salida', len: 30, slope: -6, width: 13 },
    { len: 110, slope: -20, width: 13 },
    { name: 'Eses', len: 115, turn: 75, slope: -11, width: 13, wall: 2 },
    { len: 135, turn: -120, slope: -11, width: 13, wall: 2 },
    { len: 85, turn: 45, slope: -11, width: 13, wall: 2 },
    { name: 'Rampa', len: 60, slope: -16, width: 13 },
    { len: 18, slope: 5, width: 13 },
    { len: 34, slope: -17, width: 16, gap: true },
    { len: 85, drop: 2, slope: -17, width: 19, wall: 2.2 },
    { name: 'Pinball', len: 96, slope: -9, width: 22, wall: 2 },
    { name: 'Vuelta en U', len: 45, slope: -9, width: 15 },
    { len: 78, turn: -180, slope: -6, width: 15, wall: 1.4 },
    { name: 'Hueco', len: 85, slope: -9, width: 13 },
    { len: 46, slope: -9, width: 15, gap: true },
    { len: 80, drop: 5.4, slope: -12, width: 19, wall: 2 }, // (so that a jump from the very edge makes it)
    { name: 'Botadores', len: 95, slope: -10, width: 16, wall: 1.6 },
    // two ways, one level and the other over it upside down, and further on the other way round
    { name: HELIX, len: 40, slope: -11, width: 18, to: 22, wall: 1 },
    { len: HELIX_LEN, slope: -11, width: 22, wall: 0.5, helix: { r: HELIX_R, wide: 11 } },
    { len: 40, slope: -11, width: 22, to: 20, wall: 1 },
    { name: 'Balanza', len: 40, slope: -11, width: 20, wall: 2 },
    { len: 150, slope: -11, width: 20, wall: 2, tilts: true },
    { name: 'Plataformas', len: 60, slope: -10, width: 22, wall: 1.6 },
    { len: 275, drop: 11, slope: -10, width: 22, wall: 2.2 },
    // a dive into a tube of water, winding down; at the end it spits you out
    { name: TORRENT, len: 40, slope: -11, width: 20, wall: 2 },
    { len: 30, slope: -19, width: 20, to: 9, wall: 2 },
    { len: 130, slope: -17, width: 20, flume: FLUME_R },
    { len: 220, turn: 55, slope: -11, width: 20, flume: FLUME_R },
    { len: 250, turn: -75, slope: -15, width: 20, flume: FLUME_R },
    { len: 190, turn: 20, slope: -26, width: 20, flume: FLUME_R },
    { len: 110, slope: -9, width: 20, flume: FLUME_R },
    { len: 90, slope: -13, width: 24, wall: 4 },
    { len: 70, slope: -10, width: 24, to: 15, wall: 2 },
    { name: 'Aspas', len: 135, slope: -9, width: 15, wall: 1.5 },
    { name: 'Media luna', len: 290, slope: -10, width: 18, wall: 0.4, bowl: 9 },
    { name: 'Rodillo', len: 200, slope: -10, width: 22, wall: 2.4 },
    // a huge ramp, and off through the arches; miss one and there is a floor down there to go on by
    { name: 'Vuelo de arcos', len: 80, slope: -18, width: 18, wall: 1.6 },
    { len: 24, slope: 14, width: 18, wall: 1.6 },
    { len: 470, drop: 9, slope: -11, width: 28, wall: 2.2 },
    { name: 'Hongos', len: 300, slope: -10, width: 26, wall: 2 },
    // sheep, all the way
    { name: HERD, len: 90, slope: -10, width: 24, wall: 2 },
    { len: 150, turn: 35, slope: -10, width: 24, wall: 2 },
    { len: 200, turn: -65, slope: -10, width: 24, wall: 2 },
    { len: 200, turn: 60, slope: -10, width: 24, wall: 2 },
    { len: 210, turn: -30, slope: -10, width: 24, wall: 2 },
    // big humps in a row, ever further apart: jump at the foot of one to come down behind the next, and it shoots you on
    { name: HUMPS, len: 50, slope: -10, width: 20, wall: 1.6 },
    { len: 540, slope: -10, width: 20, wall: 1.6, humps: { n: 7, lean: 15, last: 1.4 } },
    { len: 60, slope: -10, width: 20, wall: 1.6 },
    // over the edge and down along the ramparts, ever faster, and off a ramp through the breach
    { name: SIEGE, len: 34, slope: -9, width: 20, to: 26, wall: 2 },
    { len: 230, turn: 45, slope: -19, width: 26, wall: 2, rush: 1.08 },
    { len: 36, slope: -15, width: 26, wall: 2, rush: 1.08 },
    { len: 200, turn: -75, slope: -20, width: 26, wall: 2, rush: 1.08 },
    { len: 260, slope: -23, width: 26, wall: 2, rush: 1.08 },
    { len: 64, turn: 30, slope: -15, width: 26, wall: 2, rush: 1.08 },
    { len: 22, slope: 6, width: 26, wall: 2, rush: 1.08 },
    { len: 120, drop: 5, slope: -14, width: 28, to: 22, wall: 2.2 },
    { name: 'Aspas altas', len: 235, slope: -10, width: 22, wall: 2 },
    // a ramp into the storm, and out of it onto a broad landing
    { name: STORM, len: 60, slope: -16, width: 22, wall: 2 },
    { len: 22, slope: 14, width: 22, wall: 2 },
    { len: 230, drop: 14, slope: -5, width: 48, sky: 14 },
    { len: 270, turn: 40, slope: -7, width: 48, sky: 14 },
    { len: 290, turn: -60, slope: -6, width: 48, sky: 14 },
    { len: 230, turn: 20, slope: -9, width: 48, to: 26, sky: 14 },
    { len: 100, slope: -11, width: 28, to: 23.4, wall: 2.2 },
    { name: 'Colores', len: 410, slope: -10, width: 23.4, wall: 2 },
    // the floor turns right over, twice, and you with it: nothing but boosts
    { name: 'Sacacorchos', len: 40, slope: -11, width: 18, wall: 1.4 },
    { len: 400, slope: -11, width: 18, wall: 1.4, twist: 720 },
    { len: 40, slope: -11, width: 18, wall: 1.4 },
    { name: WAVES, len: 380, slope: -10, width: 20, wall: 2 },
    // a ramp onto a flying carpet, and a plain road below for whoever comes off it
    { name: CARPET, len: 60, slope: -16, width: 20, wall: 2 },
    { len: 22, slope: 14, width: 20, wall: 2 },
    { len: 150, drop: 11, slope: -9, width: 36, wall: 2.2 },
    { len: 230, turn: 40, slope: -10, width: 36, wall: 2.2 },
    { len: 250, turn: -60, slope: -9, width: 36, wall: 2.2 },
    { len: 100, turn: 20, slope: -10, width: 36, wall: 2.2 },
    { len: 98, slope: -10, width: 36, to: 20, wall: 2.2 },
    { name: 'Flechas', len: 60, slope: -10, width: 20, to: 50, wall: 2 },
    { len: 108, slope: -10, width: 50, wall: 2 },
    { len: 50, slope: -10, width: 50, to: 19.6, wall: 2 },
    // a dive into it, rapids, narrower and faster, and over the waterfall into the pool
    { name: 'Río bravo', len: 34, slope: -10, width: 19.6, wall: 2 },
    { len: 26, slope: -20, width: 19.6, to: 24, wall: 2 },
    { len: 90, drop: 7, turn: 30, slope: -8, width: 26, wall: 4, water: 2.4 },
    { len: 150, turn: -65, slope: -8, width: 26, wall: 4, water: 2.4 },
    { len: 90, turn: 35, slope: -9, width: 26, to: 13, wall: 4, water: 2.4 },
    { len: 60, slope: -11, width: 13, wall: 4, water: 2.4 },
    { len: 22, slope: 0, width: 13, wall: 3, water: 2.4, waterTo: 1.2 },
    { len: 130, drop: 30, slope: -5, width: 30, wall: 6, water: 4 },
    { len: 40, slope: -5, width: 30, to: 19.6, wall: 5, water: 4, waterTo: 0 },
    { len: 40, slope: -10, width: 19.6, wall: 2 },
    { name: 'Prensas', len: 245, slope: -10, width: 19.6, wall: 2 },
    // over the brow of a mountain and down it, ever steeper and faster, thrown off two shelves on the way; then off its edge in a huge jump: there is floor all the way under it
    { name: SLOPE, len: 30, slope: -8, width: 19.6, wall: 2 },
    { len: 70, slope: -8, bend: -5, width: 19.6, to: 62, wall: 2 },
    { len: 30, slope: -5, bend: -34, width: 62, wall: 2, rush: 1.4 },
    { len: 170, turn: 16, slope: -34, width: 62, wall: 2, rush: 1.4 },
    { len: 30, slope: -34, bend: -11, width: 62, wall: 2, rush: 1.4 },
    { len: 14, slope: -11, width: 62, wall: 2, rush: 1.4 },
    { len: 190, turn: -32, slope: -38, width: 62, wall: 2, rush: 1.4 },
    { len: 32, slope: -38, bend: -10, width: 62, wall: 2, rush: 1.4 },
    { len: 14, slope: -10, width: 62, wall: 2, rush: 1.4 },
    { len: 200, turn: 16, slope: -42, width: 62, wall: 2, rush: 1.4 },
    { len: 60, slope: -42, bend: 3, width: 62, to: 50, wall: 2, rush: 1.4 },
    { len: 18, slope: 4, width: 50, to: 46, wall: 2, rush: 1.4 },
    { len: 335, drop: 16, slope: -28, width: 50, wall: 2.4, leap: true, rush: 1.4 },
    { len: 100, slope: -28, bend: -10, width: 50, to: 19.6, wall: 2.4 },
    // the tube inside out: all speed, bending one way and then the other
    { name: PIPE, len: 70, slope: -11, width: 19.6, wall: 0.4, pipe: PIPE_R },
    { len: 200, turn: 45, slope: -11, width: 19.6, wall: 0.4, pipe: PIPE_R },
    { len: 200, turn: -45, slope: -11, width: 19.6, wall: 0.4, pipe: PIPE_R },
    { len: 70, slope: -11, width: 19.6, wall: 0.4, pipe: PIPE_R },
    { name: DOORS, len: 240, slope: -10, width: 19.6, wall: 2 },
    // off a ramp and straight down, ever faster, and a curve that turns the fall into speed
    { name: DIVE, len: 60, slope: -12, width: 19.6, wall: 2 },
    { len: 20, slope: 12, width: 19.6, wall: 2 },
    { len: 100, drop: 14, slope: -5, bend: -82, width: 34, sky: 13 },
    { len: 560, slope: -82, width: 34, sky: 13 },
    { len: 130, slope: -82, bend: -10, width: 34, to: 22, wall: 4 },
    { len: 130, slope: -10, width: 22, to: 18, wall: 2 },
    // a broad banked spiral, once round and down under itself; then a push and a ramp, and off you fly
    { name: 'Espiral', len: 50, slope: -8, width: 18, to: 34, wall: 2.4 },
    { len: 220, turn: 360, slope: -9, width: 34, wall: 3 },
    { len: 50, slope: -8, width: 34, to: 16, wall: 2.4 },
    { len: 20, slope: 7, width: 16 },
    { len: 40, slope: -15, width: 18, gap: true },
    { len: 90, drop: 2, slope: -14, width: 20, wall: 2.2 },
    // over a ledge into a river that opens into arms between islands, gathers, opens again, and falls all together
    { name: DELTA, len: 40, slope: -10, width: 20, wall: 2 },
    { len: 26, slope: -20, width: 20, to: 26, wall: 2 },
    { len: 134, drop: 7, slope: -11, width: 28, to: TWO, wall: 4, water: 2.4 },
    { len: 270, turn: -45, slope: -8, width: TWO, wall: 4, water: 2.4 },
    { len: 70, slope: -8, width: TWO, to: 38, wall: 4, water: 2.4 },
    { len: 95, slope: -11, width: 38, to: THREE, wall: 4, water: 2.4 },
    { len: 270, turn: 45, slope: -8, width: THREE, wall: 4, water: 2.4 },
    { len: 90, slope: -10, width: THREE, to: 28, wall: 4, water: 2.4 },
    { len: 24, slope: 0, width: 28, wall: 3, water: 2.4, waterTo: 1.2 },
    { len: 140, drop: 32, slope: -5, width: 40, wall: 6, water: 4 },
    { len: 44, slope: -5, width: 40, to: 22, wall: 5, water: 4, waterTo: 0 },
    { len: 40, slope: -10, width: 22, wall: 2 },
    { name: 'Cañones', len: 400, slope: -10, width: 22, wall: 2 },
    { name: TRAFFIC, len: 400, slope: -10, width: 28, wall: 0.4 },
    // a ramp, and no more floor: you fly, through rings and between stones, until it brings you down
    { name: SOAR, len: 60, slope: -16, width: 20, wall: 2 },
    { len: 22, slope: 14, width: 20, wall: 2 },
    { len: 110, drop: 14, slope: -3, width: 36, sky: 10 },
    { len: 200, turn: 50, slope: -7, width: 36, sky: 10 },
    { len: 200, turn: -70, slope: -4, width: 36, sky: 10 },
    { len: 170, turn: 20, slope: -13, width: 36, to: 24, sky: 10 },
    { len: 100, slope: -11, width: 26, to: 19, wall: 2.2 },
    { name: 'Ventiladores', len: 245, slope: -10, width: 19, wall: 1 },
    { name: 'Cornisa', len: 165, turn: 40, slope: -9, width: 10, wall: 1.4 },
    { name: 'Tubo', len: 470, slope: -11, width: 14, wall: 0.4, tube: 5.5 },
    { name: 'Caracol', len: 290, turn: 440, slope: -12, width: 11, wall: 3.2 },
    // the road ends, and on you go hanging from rails
    ...cablesOriginal.stretches,
    { name: 'Final', len: 110, slope: -22, width: 14 },
    { len: 18, slope: 3, width: 14 },
    { len: 34, slope: -19, width: 17, gap: true },
    { len: 100, drop: 2, slope: -14, width: 20, wall: 2.2 },
    { len: 75, slope: -3, width: 16, wall: 2.2, court: 14 },
  ],
  strips: [
    { in: 'Salida', at: 14, len: 14, width: 7, kind: 'boost' },
    { in: 'Salida', at: 80, len: 16, width: 5, lat: -3, kind: 'boost' },
    { in: 'Eses', at: 110, len: 16, width: 5, lat: -3, kind: 'boost' },
    { in: 'Eses', at: 240, len: 16, width: 5, lat: 3, kind: 'boost' },
    { in: 'Rampa', at: 28, len: 17, width: 6, kind: 'boost' },
    { in: 'Pinball', at: 76, len: 16, width: 9, kind: 'boost' },
    { in: 'Hueco', at: 30, len: 16, width: 6, kind: 'boost' },
    // the edges hinder, the middle pays: nobody wants to end up on the low side
    { in: 'Balanza', at: 74, len: 84, width: 4, lat: -7.4, kind: 'mud' },
    { in: 'Balanza', at: 74, len: 84, width: 4, lat: 7.4, kind: 'mud' },
    { in: 'Balanza', at: 88, len: 14, width: 4, kind: 'boost' },
    { in: 'Balanza', at: 132, len: 14, width: 4, kind: 'boost' },
    ...[74, 103, 132, 161, 190, 219, 248].map((at) => ({ in: 'Plataformas', at, len: 13, width: 20.6, kind: 'mud' as const })),
    // up the walls it pays
    { in: 'Media luna', at: 74, len: 16, width: 4, lat: 9, kind: 'boost' },
    { in: 'Media luna', at: 112, len: 16, width: 4, lat: -9, kind: 'boost' },
    { in: 'Media luna', at: 150, len: 16, width: 4, lat: 9, kind: 'boost' },
    // where the cannons land you: it pays; and mud in the rest
    ...[155, 340].flatMap((at) => [-6.4, 0, 6.4].map((lat) => ({ in: 'Cañones', at, len: 20, width: 3.8, lat, kind: 'boost' as const }))),
    ...[155, 340].map((at) => ({ in: 'Cañones', at, len: 20, width: 20.6, kind: 'mud' as const })),
    { in: 'Cañones', at: 78, len: 58, width: 20.6, kind: 'mud' },
    { in: 'Cañones', at: 250, len: 66, width: 20.6, kind: 'mud' },
    { in: 'Aspas', at: 58, len: 14, width: 5, lat: 4, kind: 'boost' },
    { in: 'Aspas', at: 100, len: 12, width: 6, lat: -3.5, kind: 'mud' },
    { in: 'Ventiladores', at: 34, len: 24, width: 3, lat: 7.6, kind: 'mud' },
    { in: 'Ventiladores', at: 76, len: 24, width: 3, lat: -7.6, kind: 'mud' },
    { in: 'Ventiladores', at: 118, len: 24, width: 3, lat: 7.6, kind: 'mud' },
    { in: 'Ventiladores', at: 184, len: 24, width: 17, kind: 'mud' },
    // out by the edge it is longer, but it pushes you
    ...[66, 100, 134, 168, 202, 236].map((at) => ({ in: 'Espiral', at, len: 24, width: 6, lat: -10, kind: 'boost' as const })),
    { in: 'Río bravo', at: 648, len: 20, width: 9, kind: 'boost' },
    { in: DELTA, at: 1210, len: 20, width: 9, kind: 'boost' },
    { in: SOAR, at: 34, len: 20, width: 9, kind: 'boost' },
    { in: STORM, at: 34, len: 20, width: 9, kind: 'boost' },
    { in: CARPET, at: 34, len: 20, width: 9, kind: 'boost' },
    { in: DIVE, at: 34, len: 20, width: 9, kind: 'boost' },
    { in: DIVE, at: 884, len: 20, width: 12, kind: 'boost' },
    ...wild.strips,
    ...siege.strips,
    { in: SIEGE, at: 14, len: 18, width: 9, kind: 'boost' },
    { in: SIEGE, at: 790, len: 20, width: 12, kind: 'boost' },
    ...around.strips,
    ...boostRows('LRRLRLLRLRRLR'),
    ...painted.strips,
    { in: 'Vuelo de arcos', at: 48, len: 20, width: 9, kind: 'boost' },
    ...Array.from({ length: 10 }, (_, i) => ({ in: 'Sacacorchos', at: 44 + i * 38, len: 16, width: 5, lat: i % 2 ? -4.2 : 4.2, kind: 'boost' as const, chain: true })),
    { in: 'Espiral', at: 290, len: 24, width: 8, kind: 'boost' },
    { in: 'Cornisa', at: 8, len: 16, width: 5, kind: 'boost' },
    // round the tube: the ceiling (lat ±17) and the sides pay, the bottom hinders
    { in: 'Tubo', at: 56, len: 18, width: 6, lat: 17.3, kind: 'boost' },
    { in: 'Tubo', at: 92, len: 16, width: 5, lat: -8.6, kind: 'boost' },
    { in: 'Tubo', at: 112, len: 16, width: 5, lat: 8.6, kind: 'boost' },
    { in: 'Tubo', at: 146, len: 20, width: 6, lat: 17.3, kind: 'boost' },
    { in: 'Caracol', at: 40, len: 18, width: 4, lat: 2.5, kind: 'boost' },
    { in: 'Caracol', at: 130, len: 18, width: 4, lat: -2.5, kind: 'boost' },
    { in: 'Caracol', at: 220, len: 18, width: 4, lat: 2.5, kind: 'boost' },
    { in: 'Final', at: 72, len: 18, width: 6, kind: 'boost' },
  ],
  traps: [
    ...pins,
    ...popping(4),
    ...tube,
    ...boulders,
    ...fans,
    ...doorRows(),
    ...mushrooms,
    ...capsules,
    ...spiral,
    ...around.traps,
    ...gates,
    ...rings,
    ...crags,
    ...torrent('I-/Hl=rX+d#u\\X', 165, 56),
    ...slabs,
    ...rocks,
    ...arms.rocks,
    ...wild.posts,
    ...herd,
    ...siege.guns,
    breach,
    ...winds.rocks,
    ...flying.traps,
    ...presses,
    ...tallBars,
    ...cannons,
    ...traffic,
    ...painted.traps,
    swell,
    { in: 'Flechas', at: 64, kind: 'arrows', rows: ARROWS, size: 7 },
    ...plates,
    ...bars,
    // a fat post before it tips: everyone starts it off to one side (one, not two side by side: balls get stuck in the groove)
    { in: 'Balanza', at: 38, kind: 'pin', r: 2 },
    { in: 'Rodillo', at: 48, kind: 'roller', r: 3.6, hh: 8, travel: 6.5, speed: 1.8 },
    { in: 'Rodillo', at: 104, kind: 'roller', r: 3.6, hh: 8, travel: 6.5, speed: 1.8, phase: 2.4 },
    { in: 'Rodillo', at: 160, kind: 'roller', r: 3.6, hh: 8, travel: 7.4, speed: 2.2, phase: 1 }, // this one goes right up to the walls
    { in: 'Aspas', at: 38, kind: 'spinner', arm: 6.5, speed: 1.7 },
    { in: 'Aspas', at: 86, kind: 'spinner', arm: 6.5, speed: -2.1, phase: 1 },
    { in: 'Cornisa', at: 48, kind: 'hammer', swing: 1.05, speed: 2 },
    { in: 'Cornisa', at: 78, kind: 'hammer', swing: 1.05, speed: 2, phase: 1.6 },
    { in: 'Cornisa', at: 108, kind: 'hammer', swing: 1.05, speed: 2, phase: 3.2 },
    { in: 'Cornisa', at: 138, kind: 'hammer', swing: 1.05, speed: 2, phase: 4.8 },
    { in: 'Final', at: 225, kind: 'slider', travel: 5.5, speed: 1.6 },
    { in: 'Final', at: 268, kind: 'slider', travel: 5.5, speed: 1.6, phase: 2.2 },
  ],
  hooks: [
    { in: 'Eses', at: 62, lat: 9, up: 3, from: 27, out: 4 },
    { in: 'Eses', at: 185, lat: -9, up: 3, from: 27, out: 4 },
    { in: 'Eses', at: 290, lat: 9, up: 3, from: 27, out: 4 },
    // the middle of the U: hold on and swing round
    { in: 'Vuelta en U', at: 84, lat: -25, up: 6, from: 36, out: 28 },
    { in: 'Hueco', at: 105, up: 11, from: 24, out: 1, floats: true },
    // the inside of the spiral: hold on and swing round it, tight
    { in: 'Espiral', at: 165, lat: 20, up: 6, from: 27, out: 6, floats: true },
    // the inside of the snail, as you go in (its next lap goes by out of reach)
    { in: 'Caracol', at: 45, lat: 10, up: 5, from: 28, out: 7, floats: true },
    // fakes: the spots keep clear of the traps and the gap
    { in: 'Rodillo', at: 12, lat: -4.5, up: 4.2, from: 20, out: 0, floats: true, reach: 24, trick: [-50, -28, 62, 118] },
    { in: 'Final', at: 188, lat: 4.5, up: 4.2, from: 20, out: 0, floats: true, reach: 24, trick: [-78, -20, 24, 60] },
  ],
  streaks: [
    // the good one, from bank to bank and on down to the waterfall
    { in: 'Río bravo', at: 60, half: 3, path: [[0, 0], [45, -5], [95, 3], [150, 6.5], [200, -4], [250, 3], [290, 0], [426, 0]] },
    // short ones that die out before a rock
    { in: 'Río bravo', at: 80, half: 2.4, path: [[0, 6], [40, 8.2], [72, 7.8]] },
    { in: 'Río bravo', at: 186, half: 2.4, path: [[0, -7.5], [40, -8.5], [90, -7]] },
    // out of the pool
    { in: 'Río bravo', at: 442, half: 4.5, path: [[40, 0], [90, 3], [162, 0]] },
    ...arms.streaks,
    // all of it gathering into the waterfall; and out of the pool
    { in: DELTA, at: 900, half: 5, path: [[0, 0], [119, 0]] },
    { in: DELTA, at: 1070, half: 5, path: [[0, 0], [60, -4], [130, 0]] },
  ],
  isles: arms.isles,
  currents: winds.currents,
  rugs: flying.rugs,
  cables: cablesOriginal.cables,
};

/** Every section, by itself, as it is in the test course. */
export const PIECES: Piece[] = TEST_COURSE.stretches.flatMap((x) => (x.name ? [cut(TEST_COURSE, x.name)] : []));
/** Every section by its seed. Those with a recipe have variants; the rest give the original whatever the seed (dev/docs/semillas.md). */
const RECIPES: Record<string, { kinds: readonly string[]; kind: (seed: number) => string; make: (original: Piece, seed: number) => Piece }> = {
  Rodillo: { kinds: LOGS, kind: logsKind, make: logs },
  [STORM]: { kinds: STORMS, kind: stormKind, make: storms },
  [SLOPE]: { kinds: SLOPES, kind: slopeKind, make: slopes },
  [SIEGE]: { kinds: SIEGES, kind: siegeKind, make: sieges },
  [DELTA]: { kinds: DELTAS, kind: deltaKind, make: deltas },
  [CARPET]: { kinds: CARPETS, kind: carpetKind, make: carpets },
  [TORRENT]: { kinds: TORRENTS, kind: torrentKind, make: torrents },
  [MAZE]: { kinds: MAZES, kind: mazeKind, make: mazes },
  [COLORS]: { kinds: DYES, kind: dyeKind, make: dyes },
  [TRAFFIC]: { kinds: CROSSINGS, kind: crossingKind, make: crossings },
  [HALFPIPE]: { kinds: SWINGS, kind: swingKind, make: swings },
  [WAVES]: { kinds: SWELLS, kind: swellKind, make: swells },
  [HUMPS]: { kinds: ROLLS, kind: rollKind, make: rolls },
  [ARCHES]: { kinds: FLIGHTS, kind: flightKind, make: flights },
  [PIPE]: { kinds: COILS, kind: coilKind, make: coils },
  [RIVER]: { kinds: RAPIDS, kind: rapidKind, make: rapids },
  [PINBALL]: { kinds: TABLES, kind: tableKind, make: tables },
  [POPPERS]: { kinds: BEATS, kind: beatKind, make: beats },
  [BALANCE]: { kinds: PLANKS, kind: plankKind, make: planks },
  [ROTORS]: { kinds: SPINS, kind: spinKind, make: spins },
  [TALL]: { kinds: LEAVES, kind: leavesKind, make: leaves },
  [PRESSES]: { kinds: STAMPS, kind: stampKind, make: stamps },
  [CANNONS]: { kinds: SHOTS, kind: shotKind, make: volleys },
  [FANS]: { kinds: WINDS, kind: windKind, make: windy },
  [CORKSCREW]: { kinds: TWISTS, kind: twistKind, make: twists },
  [TUBE]: { kinds: BORES, kind: boreKind, make: bores },
  [START]: { kinds: STARTS, kind: startKind, make: starts },
  [BENDS]: { kinds: WEAVES, kind: weaveKind, make: weaves },
  [RAMP]: { kinds: LEAPS, kind: leapKind, make: leaps },
  [SNAIL]: { kinds: SHELLS, kind: shellKind, make: shells },
  [UTURN]: { kinds: TURNS, kind: uturnKind, make: turns },
  [HELIX]: { kinds: BRAIDS, kind: braidKind, make: braids },
  [HERD]: { kinds: HERDS, kind: herdKind, make: herds },
  [FINAL]: { kinds: FINALS, kind: finalKind, make: finals },
  [LEDGE]: { kinds: LEDGES, kind: ledgeKind, make: ledges },
  [VOID]: { kinds: VOIDS, kind: voidKind, make: voids },
  [CABLES]: { kinds: LINES, kind: lineKind, make: cabled },
  [SPIRAL]: { kinds: WHIRLS, kind: whirlKind, make: whirls },
  [DOORS]: { kinds: GATES, kind: gateKind, make: gateways },
  [PLATES]: { kinds: PLATE_KINDS, kind: plateKind, make: platforms },
  [SOAR]: { kinds: SOARS, kind: soarKind, make: soars },
  [DIVE]: { kinds: DIVES, kind: diveKind, make: dives },
};
export const SECTIONS: Maker[] = PIECES.map((p) => {
  const own = RECIPES[p.name], kind = (seed: number) => (own && seed ? own.kind(seed) : 'original');
  return { name: p.name, kinds: own?.kinds ?? ['original'], kind, make: (seed) => (seed ? lured(own ? own.make(p, seed) : p, kind(seed), seed) : p) };
});
/** The test course with one of its sections by another seed (0 = as it is); and, asked for, a well after it (well.ts). */
export const varied = (name: string, seed: number, end?: Out): Course => (seed || end ? join(`${name} ${seed}`, SECTIONS.map((x) => (x.name !== name ? x.make(0) : end ? bridged(x.make(seed), end) : x.make(seed)))) : TEST_COURSE);
const isYarn = (by: Over | Yarn): by is Yarn => (YARNS as readonly string[]).includes(by);
/** The same, with a black hole after it (hole.ts), the water going up (upfall.ts) or the yarn (yarn.ts), into another section, whichever. */
export const holedInto = (name: string, seed: number, to: string, by?: Over | Yarn): Course => join(`${name} ${seed} > ${to}`, SECTIONS.filter((x) => x.name !== to).flatMap((x) => (x.name !== name ? [x.make(0)] : [!by ? swallowed(x.make(seed)) : isYarn(by) ? spun(x.make(seed), by, seed) : lifted(x.make(seed), by), SECTIONS.find((y) => y.name === to)!.make(0)])));
/** A course by its seed: which sections, in what order, and the seed of each. */
export const drawn = (seed: number, n = 10): Course => draw(seed, SECTIONS.slice(1, -1), n, SECTIONS[0], SECTIONS.at(-1)!);
/** Those to choose from for one of your own: all but the start and the end, which every course has. */
export const OFFERED: Maker[] = SECTIONS.slice(1, -1);
/** A course by its recipe (pieces.ts), and whether something is one. */
export const cooked = (r: Recipe) => cook(r, OFFERED, SECTIONS[0], SECTIONS.at(-1)!);
export const recipeOf = (x: unknown): Recipe | null => sound(x, OFFERED);
