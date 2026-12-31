// Every handling number of the fluffball. Tweaked live in dev.html, checked by the lab.
export interface Tuning {
  gravity: number;
  fallGravity: number; // × gravity while falling in the air
  accel: number; // W, m/s² (up to KICK times more when slow)
  brake: number; // S, m/s²
  topSpeed: number; // m/s; above it (boosts, drops) the extra speed fades
  rollDrag: number; // 1/s
  steer: number; // side push, m/s²
  steerSpeed: number; // more side push the faster it goes, 1/s
  sideGrip: number; // sideways drift dying out, 1/s
  airControl: number; // share of accel and steer kept in the air
  jump: number; // m/s off the floor
  puffFall: number; // jump held in the air, on the double helix only: puffs up and falls this slowly, m/s
  bounce: number; // restitution
  hit: number; // knock of a moving trap, m/s
  hitUp: number; // and how much of it goes up, m/s
  pinHit: number; // knock of a pin, m/s
  armReach: number; // how far an arm can grab, m
  armRest: number; // the arm pulls down to this share of the shortest it has been
  armPull: number; // elastic, m/s² per metre stretched
  armSwing: number; // speed gained while holding on, m/s²
  armFling: number; // extra speed letting go in time (half if not), m/s
  preyPull: number; // grabbing a rival: how hard it pulls you to them, m/s²
  boost: number; // boost strips, m/s²
  mud: number; // its drag, 1/s
  giantTime: number; // the giant ball: s it lasts
  giantSize: number; // × its usual size
  giantSpeed: number; // × top speed
  bouncerSize: number; // the great bouncing ball: its radius, and how far from its middle it hits, m
  bouncerSpeed: number; // m/s down the course, with nobody to make for
  bouncerTime: number; // s each bounce lasts
  bouncerHigh: number; // and how high it goes, m
  bouncerHops: number; // bounces, until it bursts
  turboTime: number; // the turbo: s it lasts, rolling
  turboSpeed: number; // m/s it takes you to; whatever you bring over that, it leaves you
  turboPush: number; // how hard, m/s²
  turboSteer: number; // × the usual steering and grip, for the bends
  bubbleTime: number; // the bubble: s it lasts, if nothing hits you
  bubbleSpare: number; // and burst by a hit, s nothing else can hit you
  clockTime: number; // the clock: s it slows down those ahead
  clockRate: number; // the share of their speed they go at meanwhile
  clockWarn: number; // s from its use until it strikes them
  clockSafe: number; // and once it lets go of them, s no other clock can
  gumReach: number; // the gum: how far ahead it gets to somebody, m
  gumWarn: number; // s from its throw until it sticks to them
  gumRate: number; // the share of their speed they go at with all of it on
  gumJumps: number; // jumps it takes to shake it all off, a piece each
  gumTime: number; // s until it falls off by itself
  gumSafe: number; // and once rid of it, s no other sticks
  bombWarn: number; // the bomb: s its fuse burns, on whoever uses it
  bombReach: number; // how far round them its wave gets, m
  bombGrow: number; // and s it takes to
  bombPush: number; // how hard it throws aside, m/s
  bombSafe: number; // and s no other does anything to whoever it got
  soapTime: number; // the soap: s its path lies there
  soapPour: number; // s it goes on pouring out behind them
  soapWidth: number; // from its middle to its side, m
  soapSpin: number; // s whoever rolls over it skids
  soapSteer: number; // × the usual steering meanwhile
  soapSlow: number; // how fast they lose speed skidding, 1/s
  soapSafe: number; // and s no other makes them skid again
}

export const DEFAULT_TUNING: Tuning = {
  gravity: 22,
  fallGravity: 2.05,
  accel: 20,
  brake: 21,
  topSpeed: 42,
  rollDrag: 0.13,
  steer: 25,
  steerSpeed: 0.95,
  sideGrip: 2.8,
  airControl: 0.5,
  jump: 9.5,
  puffFall: 4.5,
  bounce: 0.35,
  hit: 12,
  hitUp: 8,
  pinHit: 9,
  armReach: 34,
  armRest: 0.75,
  armPull: 11,
  armSwing: 18,
  armFling: 17,
  preyPull: 34,
  boost: 75,
  mud: 1.6,
  giantTime: 5,
  giantSize: 5,
  giantSpeed: 1.1,
  bouncerSize: 3,
  bouncerSpeed: 58,
  bouncerTime: 1.35,
  bouncerHigh: 10,
  bouncerHops: 5,
  turboTime: 4.5,
  turboSpeed: 60,
  turboPush: 80,
  turboSteer: 1.4,
  bubbleTime: 12,
  bubbleSpare: 0.6,
  clockTime: 3,
  clockRate: 0.4,
  clockWarn: 0.8,
  clockSafe: 8,
  gumReach: 70,
  gumWarn: 0.8,
  gumRate: 0.66,
  gumJumps: 3,
  gumTime: 3,
  gumSafe: 5,
  bombWarn: 0.8,
  bombReach: 18,
  bombGrow: 0.4,
  bombPush: 15,
  bombSafe: 4,
  soapTime: 15,
  soapPour: 0.8,
  soapWidth: 2.4,
  soapSpin: 1.4,
  soapSteer: 0.12,
  soapSlow: 0.7,
  soapSafe: 3,
};

/** The giant ball, the rest of it. s it takes to grow, and to shrink; from `finds` m before a door, a log or a boulder it makes for the way by, and how firmly, 1/s; m it gets a shut door open, to each side; the thinnest
 * it squeezes, as a share of itself, aside and up; how firmly the walls keep all of it in, 1/s; and how hard two giants push each other apart, m/s². Whoever it rolls over: s they are flat, share of their speed kept
 * and the least, m/s; m/s aside; and s it can't be done to them again. Under a checkpoint's arch: how high it clears it, m, and the least it ducks. In a cannon: s it takes to fit in, and to grow again in the air. Run
 * over by what crosses: how flat it goes. */
export const GIANT = { grow: 0.3, shrink: 0.45, finds: 16, turn: 9, gap: 1.35, thin: 0.45, low: 0.07, wall: 14, shove: 60, flat: 0.8, keep: 0.45, least: 15, side: 7, again: 1.6, clears: 5.2, ducks: 0.7, packs: 0.2, fills: 0.7, rolled: 0.16 };
/** The great bouncing ball, the rest of it. s it takes to grow to its size; it lands on somebody if it can get to them going between `slow` and `fast` m/s, by where they are going (`leads` s of what they drift
 * aside), and up to `aside` m to the side each bounce; s it still flattens once down; the longest it bounces to clear a gap, m (it takes more, and it bursts at the edge); it never lands on the last `runUp` m before one, and bounces no shorter than `least` m to come down before them; and past a step down, m on for each m of it; and how high the first bounce goes, as a share of the rest. */
export const BOUNCER = { grow: 0.35, slow: 42, fast: 74, leads: 0.5, aside: 7, stays: 0.08, over: 135, runUp: 45, least: 30, clears: 1.3, first: 0.6 };
/** The turbo, the rest of it. Share of the push it has in the air; how gently it eases into its top speed, 1/s; and what you bring over that, how slowly it fades, 1/s. */
export const TURBO = { air: 0.5, ease: 12, fade: 0.5 };
/** The bubble, the rest of it. However long you take to get clear of what burst it, that can't hit you again: `clear` m past it, s at the most; nor a giant, for `again` s more than usual. */
export const BUBBLE = { clear: 2, most: 2, again: 1 };
/** The clock, the rest of it. s it takes to slow them down, and, at the end of its time, to let them go. */
export const CLOCK = { in: 0.12, out: 0.45 };
/** The gum, the rest of it. s it takes to hold with all its strength, or to let go; and with no floor to jump from, s until a piece comes off by itself, and how much longer the first (an ordinary jump is over by then). */
export const GUM = { gives: 0.12, air: 0.6, first: 0.4 };
/** The bomb, the rest of it. A jump of your own with this much air under it lets its wave by, m; and it reaches no higher nor lower than `tall`; the least of its push, for those right ahead or behind, as a share; share of their speed they keep, and on a mountainside; those with a gap this near ahead it only
 * shakes, m; and s its last wisps take to be gone. */
export const BOMB = { clears: 0.8, tall: 6, least: 0.35, keep: 0.45, steep: 0.68, runUp: 60, fades: 0.35 };
/** The soap, the rest of it. m behind whoever pours it out that it goes, and that it begins (whoever is on their tail skids at once); the longest it gets, m; s it takes to swell up, and to be gone; how high over the floor it still gets you, m; never with a gap less
 * than `runUp` m on, nor `past` m back; m before one it lets go of whoever still skids; and how hard it swerves them, to one side and back, m/s². */
export const SOAP = { back: 1, first: 6, most: 60, grow: 0.16, fades: 0.45, tall: 1.1, runUp: 100, past: 25, frees: 40, swerves: 16 };
/** A capsule: how big it is, m; how near its middle takes it, aside and up, m; and s until it is whole again (whoever comes meanwhile gets theirs all the same). */
export const CAPSULE = { size: 1.9, wide: 2.45, high: 4.6, back: 0.8 };

const KEY = 'racer.tuning.v11';
export function loadTuning(): Tuning {
  try {
    return { ...DEFAULT_TUNING, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULT_TUNING };
  }
}
export const saveTuning = (t: Tuning): void => localStorage.setItem(KEY, JSON.stringify(t));
export const clearTuning = (): void => localStorage.removeItem(KEY);
