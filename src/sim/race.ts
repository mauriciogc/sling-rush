// The race: world, balls, checkpoints and clock. Pure simulation (runs in node for the lab). A ball only knows its
// Input, whoever makes it: keyboard, pad, a bot, later a friend over the network.
import RAPIER from '@dimforge/rapier3d-compat';
import { GLOBE, GUSTS, leaves, RISES, tossed } from './globe.ts';
import { LANDS, SEATS, SLING, SQUEEZE, stretched, throws } from './start.ts';
import { lob } from './cannons.ts';
import { across, buildTrack, inCourt, locate, onTrack, sticks, trackMesh, type Course, type Frame, type Sample, type Track, type TrackMesh } from './track.ts';
import { airAt } from './air.ts';
import { Blast } from './blast.ts';
import { Bouncer } from './bouncer.ts';
import { Foam } from './foam.ts';
import type { Led } from './friend.ts';
import { PULL } from './hole.ts';
import { LIFT } from './upfall.ts';
import { QUICK, unrolled, yarnOf } from './yarn.ts';
import { bendAt, between, cableAt, railAt, railsBy } from './cables.ts';
import { rugAt, rugUnder } from './carpet.ts';
import { armAt, flow, isleAt, level, SHALLOW } from './river.ts';
import { seeded, seedOf } from './seed.ts';
import { Tilt } from './tilt.ts';
import { LEAF, PRESS, Trap } from './traps.ts';
import { BUBBLE, CAPSULE, CLOCK, GIANT, GUM, SOAP, TURBO, type Tuning } from './tuning.ts';
import { add, cross, dot, len, norm, qBasis, scale, sub, type V3 } from './vec.ts';

export interface Input {
  throttle: number; // -1 brake .. 1
  steer: number; // -1 left .. 1 right
  lift: number; // -1 down .. 1 up, flying
  jump: boolean; // held
  grab: boolean; // held: an arm holds on to the nearest hook, or a rival ahead
  use: boolean; // pressed: the power it holds
}
/** What a capsule gives. */
export type Power = 'giant' | 'bouncer' | 'turbo' | 'bubble' | 'clock' | 'gum' | 'bomb' | 'soap';
export const POWERS: Power[] = ['giant', 'bouncer', 'turbo', 'bubble', 'clock', 'gum', 'bomb', 'soap'];
/** Those that need somebody ahead: never for whoever goes first. */
const AHEAD: Power[] = ['bouncer', 'clock', 'gum'];
/** How they wait in a court: how many places, rad from one to the next, m from its wall; and how hard they make for theirs. */
const ROW = { n: 8, apart: 0.2, off: 5, pull: 0.25, calm: 0.12 };
export const NO_INPUT: Input = { throttle: 0, steer: 0, lift: 0, jump: false, grab: false, use: false };

export const DT = 1 / 120;
export const RADIUS = 0.6;
const FALL_DEPTH = 7; // m under the course = fallen: it bounces back up, further on
const BOUNCE = { time: 1.05, high: 9, on: 14, vast: 50 }; // the arc: s, m, and how far past the gap's end it lands; over a vast gap, how fast it goes, m/s
const THROW = { speed: 1.3, back: 9, up: 6 }; // a hidden hook: × top speed on landing; let go at the wrong moment, the elastic yanks it back, m/s
const WHIRL = { time: 1.1, reel: 0.3, r: 2.8, turns: 3 }; // a fake hook: s it has you, s of them reeling you in, how wide and how many times round
const TOSS = { time: 1.2, high: 12, speed: 0.8 }; // and then throws you: the arc, and × top speed on landing
const CUT_DEPTH = 3; // and in a gap of a corkscrew, where down is anywhere
const SHORT = { on: 8, lift: 14 }; // rolling off one of its pieces: a little low, from so many m before the next one on, up onto it, 1/s
const MOST_UP = 13; // m/s off the floor, whatever throws it (ramps, edges, knocks)
const KICK = 2.5; // × accel from standing still, down to 1 at KICK_TO m/s
const KICK_TO = 25;
const KEEP = 0.5, HIT_LEAST = 16; // a trap throws it on: at least this share of its speed, or this many m/s
/** A roller: share of the speed kept on touching it, the least it lets you go on at, and how much faster than itself it pushes
 * you aside: hardly, so it takes you along to the wall (`off` if it is going the other way), m/s; and s it leaves you flat. */
const ROLL = { keep: 0.25, least: 9, side: 1.5, off: 9, flat: 0.55 };
/** A boulder: the same, and it leaves you flat for `time` s: with this share of your push, and rolling lopsided, m/s². */
const CRUSH = { keep: 0.4, least: 13, side: 9, time: 0.9, accel: 0.3, wobble: 60, beat: 16 };
/** A hammer: flattens you for `flat` s and sends you off its way, m/s aside and up; for `time` s you bounce from wall to wall, keeping this share each time. */
const SMASH = { side: 30, up: 12, flat: 0.5, time: 1.3, keep: 0.85 };
const POP = { up: 23, keep: 0.5, time: 0.5, under: 0.6 }; // a popper: m/s up, share of the speed kept, s before another can; this far below its plate you're under it, with the post, m
/** A shut door (or a blade: always the least) throws you back up the course, m/s: the longer until it opens, the further, so whoever just comes back at it finds
 * it open. Being back there takes `t0` s and `t1` more for each m/s. A petal that slips throws you over toward its gap too, `slips` m/s for each m to it; and
 * whoever hits the same one again is led through, whatever it steers, 1/s, `side` m/s at most. */
export const SLAM = { least: 15, most: 28, up: 7, t0: 0.34, t1: 0.041, slips: 1.5, leads: 5, side: 14 };
/** A fan: × its force in the air, up to `high` m; one in the floor lifts at `lift` m/s, and for `reach` m past it whoever it lifted is taken on by the wind, m/s², coming down no faster than `sink` m/s. */
const WIND = { air: 1.4, high: 8, lift: 18, on: 45, reach: 26, sink: 4.5, shoots: 0.45 /* of the way up its own wall, to be shot across */, climbs: 8, most: 46, press: 20 };
/** A flying carpet: × top speed it takes you to, how hard, m/s², and how gently at the last, 1/s; how much of its winding it takes you along; from how far over it it still holds you down, m; and off its end, s that speed takes to start fading. */
const RUG = { fast: 1.32, push: 32, ease: 3, carry: 0.5, holds: 0.3, last: 1.4 };
/** Thrown up onto it by a fan in the road: to so many m over it; until it is that high, beside its edge, so many m clear of it, then drawn in over it, 1/s, m/s at most; × what you steer meanwhile; s it can take; and s it still has you once you are on it, ever less, or its next bend would leave you behind. */
const LOFT = { over: 3.2, clear: 1.1, draw: 6, side: 26, steer: 0.25, on: 12, time: 3, settle: 0.6 };
/** A cloud that blows across it: m/s² aside, on it and in the air; and from how high over the road, m: down there nothing blows. */
const GUST = { force: 130, air: 0.9, over: 5 };
/** A mushroom: straight up, more or less: m/s up, on (at least; or this share of yours) and aside. */
const SPRING = { up: 22, on: 9, keep: 0.25, side: 6 };
/** A wave: met with your feet on the floor, share of the speed kept, and m/s up; `clear` = how much of a crest a jump may be short by, m. */
const WAVE = { keep: 0.4, up: 8, clear: 0.55, wait: 0.5 };
/** Arrows: m/s they take you at, whatever yours: on, across and back; how hard, 1/s; and how high up they still reach, so a jump doesn't save you. */
const ARROW = { on: 50, side: 34, back: 30, grip: 18, high: 6 };
/** A press flattens whoever it touches, coming down or already there: on they go under it, with `keep` of their speed (`least` m/s), and flat for `flat` s more once out. */
const PINNED = { flat: 0.6, keep: 0.65, least: 16 };
/** A sweeper's leaf: how much faster than itself it knocks whoever runs into it, m/s, and then keeps them off it; share kept of what they had along it.
 * The `most`-th knock in a row (less than `row` s apart) it scoops them up and over instead, so it never holds anyone: how far past it, and the arc. */
const LEAFED = { knock: 13, off: 3, up: 4, keep: 0.6, most: 3, row: 4, past: 12, time: 1, high: 9, speed: 0.7 };
/** Traffic: whoever it runs over goes tumbling its way, but on: share of the speed kept and the least, m/s; how much faster than itself it throws you aside, and up;
 * s you are flat, bouncing off the walls, and s it can't touch you again. */
const RUN_OVER = { keep: 0.5, least: 17, side: 9, up: 9, flat: 0.55, time: 0.9, safe: 0.8 };
/** Wool: run into a sheep on the floor, you keep that share of your speed, and at least so much more than theirs, m/s, and off its side and up you go; for `again` s no other takes speed from you, they only push you aside; `flat` = s you are squashed.
 * Touch one in the air, from `over` m up on, and you hop off its back, m/s up, nothing lost nor gained; coming down it takes you from `reach` m further, so that you needn't aim. */
const WOOL = { keep: 0.67, faster: 5, side: 10, off: 5, up: 3, again: 0.6, flat: 0.25, over: 0.5, hop: 9.5, reach: 0.6 };
/** Humps: a flight of at least `air` s that comes down on a downslope (`down` = how steep, share of its steepest) shoots you on: m/s, and `more` with each one in a row, up to `most`,
 * never past `fast` × top speed and `faster` more with each; `last` = s that speed takes to start fading. Come down anywhere else after such a flight, and the row starts again. */
const SWOOP = { air: 0.72, down: 0, push: 11, more: 2, most: 5, fast: 1.3, faster: 0.07, last: 1.3 };
/** Someone else's colour: share of mud's drag; and it is washed off `last` m past the last strip of colours, with none within `ahead` m. */
const PAINT = { drag: 1, last: 14, ahead: 120 };
/** A cannon: s it holds you before it fires; the arc, and × top speed on landing. */
/** Where the great cannon's shot comes down, m over the floor: on it, or in the middle of a well's mouth. */
const falls = (f: Sample): number => (f.sky ? f.mid : RADIUS + 0.2);
const SHOT = { wait: 0.4, time: 1.25, high: 13, speed: 1.15, plunge: 2 };
/** Turbo arches in the air: × top speed out of the first, and more out of each one after; out of the last, s that speed takes to start fading; and how firmly the next one draws you to its height, 1/s: sideways it is up to you. */
const GATE = { first: 1.2, more: 0.13, last: 2.5, reach: 100, aim: 9 };
/** Boosts in a chain: what each one after the first adds to the push and to the top speed (shares), up to `most` of them; a push never takes you past `fast` × top speed, `faster` more with each; past the last, m that speed takes to start fading. */
const CHAIN = { push: 0.14, top: 0.08, most: 6, fast: 1.47, faster: 0.05, last: 90 };
/** Afloat: m its middle rides over the water; m/s your own push adds to the water's, or takes from it; how fast you take its speed, or lose what you bring, 1/s (`flung`, just thrown; `dazed`, off some rocks);
 * share of the steering, and how fast it takes you aside, 1/s; how hard it holds you up, 1/s, and more the deeper you go in; how much it rolls you; and up to `over` m above it, it still tells how fast you go. */
const WATER = { ride: 0.27, push: 12, back: 10, take: 2, lose: 0.8, flung: 0.3, steer: 0.8, side: 2.4, hold: 14, deeper: 22, up: 7, roll: 0.35, over: 2.6, dazed: 0.35 };
/** Off a rock: s it goes spinning, and share of the steering meanwhile; and of its speed, once round one that dazes. */
const SPIN = { time: 0.8, steer: 0.35, keep: 0.6 };
/** Flying: m/s it goes aside and up or down, and how fast it answers, 1/s (`held`, hanging on to a rival); how gently the edges of the sky turn it back, 1/s; how it picks up
 * its speed (top speed, by itself), and loses what it has over that, 1/s (`fresh`, just out of a ring); s a W already held when it takes off means nothing yet; s its last speed lasts on the floor. */
const FLY = { side: 23, climb: 18, answer: 6, held: 2, edge: 4, gain: 2.5, lose: 1.2, fresh: 0.45, wait: 0.7, last: 2 };
/** The air of a storm (air.ts). A current: m/s² it speeds you up at, up to `fast` × top speed, and s that lasts once out of it; how much of its winding it takes you along, and how firmly it draws you
 * to its middle, 1/s, both only a part, so it doesn't fly for you. Beside one, and from `near` m before it, the air is still: you go at only that share of top speed. */
const AIR = { push: 75, fast: 1.65, last: 0.5, carry: 0.7, draw: 1.1, still: 0.82, near: 30 };
/** Hanging from a rail (cables.ts). m from it to its middle; × top speed it takes you to, how hard, m/s², and how gently at the last, 1/s; braking, the share of that you still go at; how what you bring over it fades, 1/s,
 * and × it, the most a green gives. The swing: rad, the furthest; how hard it is drawn to where the bend throws it, 1/s², and how it dies out, 1/s; and rad your steering leans it. How firmly it is held to its place, 1/s.
 * s it takes to grab one as the floor ends. */
export const HANG = { arm: 1.75, fast: 1.35, push: 34, ease: 3, brake: 0.6, fade: 0.55, green: 1.32, most: 1.25, draws: 32, dies: 4.2, lean: 0.35, firm: 18, grabs: 0.28 };
/** From one rail to another, or up off it and back: s it takes, m it goes up over its way there, s before the next; the furthest it reaches, m; m of rail there must be left where it lands; and how far before
 * one stops, m, a jump to nowhere goes to the nearest. Carried on by the buffer at its end: s, m up, and share of the speed kept. */
const LEAPS = { time: 0.46, high: 1, rest: 0.12, reach: 15, left: 14, helps: 130, thrown: 0.62, over: 2.4, keep: 0.5 };
/** A ring to fly through: m/s it adds, up to `fast` × top speed; s before that starts fading as usual; and how much wider than it looks it is, m. */
const RING = { push: 10, fast: 1.55, last: 1.6, spare: 0.4, dive: 1, from: 0.26, most: 0.3, more: 30 }; // (down a dive it pushes harder, `more` × that, and its limit goes up: `dive` for each part of the way that points down past `from`, `most` at the most)
/** A crag: m/s it slips off it (`out`, where there is only one way), and share of the speed it has back once round it; it only picks up again once it stops spinning. */
const CRAG = { round: 20, out: 30, keep: 0.22, least: 9, back: 12 };
/** Falling (a sky that points down more than `steep`): m/s² it gains, up to `fast` × top speed; a slab in the way: m/s it slides off it, and on again from there; s that speed lasts on the floor; and
 * from `ahead` m before it, a W already held when it took off means nothing until let go of. */
const FALL = { steep: 0.7, gain: 19, fast: 1.95, slide: 24, least: 24, last: 4.5, ahead: 90 };
/** In a tube full of water: m/s the current takes you at, and how hard, m/s²; m/s you swim aside, up and down; how near its wall you get, m; off a stone, share of the speed
 * you have back once round it; and s its speed lasts on the floor, once it spits you out. */
export const FLUME = { heavy: 2 /* going up, share of its speed the climb takes off it, × how steep (14° up: about half) */, tires: 12 /* and how fast, 1/s */, plunge: 0.7 /* × your speed, falling into one: a knock, and the current takes you again */, speed: 80, gain: 30, swim: 24, wall: 1.1, keep: 0.3, last: 2.4 };
/** A mountainside: past the usual top speed, m/s² it goes on speeding you up; how slowly what a boost gives beyond that fades, 1/s; and off a tree or a rock, m/s you slip aside, and the share of your speed you have back once round it. */
const RUSH = { gain: 9, fade: 0.35, round: 22, keep: 0.65 };
/** A huge jump: the most you leave its edge with, m/s (or you'd fly over the floor that waits below), and s the speed you come down with takes to start fading. */
const LEAP = { most: 70, last: 1 };
/** Into a ball buried in the floor: back up the course, as off a door, m/s, and up; and aside, to where it is open, as fast as takes you there in about this many s, m/s at most. Only grazed (its side more than its front, 0..1), you go round it. Then for `helps` s, down on the floor, you get going again sooner, m/s², up to `upTo` m/s. */
const BUMP = { back: 9, up: 5, clear: 0.5, side: 13, front: 0.55, helps: 1.6, push: 34, upTo: 40 };
const NEAR = { step: 16, back: 35, ahead: 100 }; // m
const SHORTCUT = 160; // m of course a cut can skip
const ARM_MAX = 90; // m/s², the hardest an arm pulls
const LET_GO = 0.8; // how far past the hook it slips off (1 = straight behind)
const GRAB_MAX = 3; // s an arm holds at most
const FLING_TOP = 1.45; // × top speed, the fastest a fling leaves it
const FLUNG = 1.1; // s the extra speed of a fling takes to start fading as usual
const PREY = { reach: 16, max: 1.3, rest: 2, back: 0.4, afloat: 1, rug: 1, aside: 1.7, safe: 2.5 }; // grabbing a rival: `back` = share of the pull they get (`afloat`, both in the water: you change places; `rug`, on a flying carpet, and `aside` × that of it that is to the side: off you both go), `safe` = s they can't be grabbed again
/** Holding a rival who is holding on too (a hook, or another): the whip. It charges by the link; let go once `ready` and the
 * longer it charged the harder it throws, up to `most`; past `max` s it throws you aside instead, with `keep` of your speed. */
const WHIP = { ready: 0.35, max: 2.4, most: 1.7, gain: 0.6, rest: 6, out: 26, swing: 14, top: 1.7, aside: 15, keep: 0.35 };
const GRID = { s: 9, across: 2.2, rows: 2.6 };
/** Gliding, by holding the jump: ONLY on the double helix (user, 2026-12-26: nowhere else, however high it flies). s it lasts each flight, and how fast it comes down to the floor at the least, m/s. */
const GLIDE = { time: 0.8, sink: 2 };
/** Jumping again before rolling `rest` s: `most` in a row, each this share of the last (not on a wave: there it is the rhythm; and on the humps `hump` s of rolling will do). */
const HOP = { rest: 0.35, hump: 0.17, share: 0.65, most: 2 };
/** A pipe or a corkscrew never lets go of you, however fast you go round: how hard it draws you to its floor, 1/s; in a jump, up to `high` m, and gentler. */
const STUCK = { grip: 12, high: 3, jump: 4, over: 0.03 }; // (`over` = m off the floor of a double helix, or where the solid one begins again its edge would trip it)
/** And its posts never stop you dead: met head on, m/s it slips aside, and the share of its speed it has back once round it. */
const SLIP = { round: 24, keep: 0.7 };
/** What a ball goes through (Rapier's groups): nothing; the trap that has just hit it; or, giant, traps, posts and the rest of the balls: only the course holds it. */
const GROUPS = { solid: (1 << 16) | 0xffff, hit: (1 << 16) | (0xffff & ~2), giant: (1 << 16) | (0xffff & ~7) };
const ASTRAY = 1.2; // m past the edge of a landing that is off to one side: any less and its wall still takes you in
const BOARD = { back: 5, up: 11.5, side: 0.5 }; // off one of the long boards of the last straight, or a key: m/s back, and up, enough to come down past it as you go on; share of a knock's push aside
const COYOTE = 0.1, JUMP_BUFFER = 0.12, HIT_PAUSE = 0.3, POST_PAUSE = 0.12, GIANT_PAUSE = 1; // (a giant hammer's: you are thrown about under it, and it hits you once)
const ROUND = 14; // m/s, how fast it goes round a post met head on
const SLIDE = 36; // m/s² to the low side of a tilting floor, right over
export const HOOK_POLE = 0.35; // radius
export const COUNTDOWN = 3;

export type RaceEvent = { kind: 'rail' | 'stopped' | 'jump' | 'land' | 'hit' | 'fall' | 'finish' | 'grab' | 'fling' | 'thrown' | 'grabbed' | 'free' | 'tricked' | 'whip' | 'gate' | 'link' | 'swoop' | 'paint' | 'splash' | 'ring' | 'current' | 'rug' | 'loft' | 'gust' | 'capsule' | 'grow' | 'shrink' | 'plough' | 'squash' | 'throw' | 'bonk' | 'turbo' | 'spent' | 'bubble' | 'burst' | 'clock' | 'warned' | 'slowed' | 'released' | 'gum' | 'aimed' | 'gummed' | 'peel' | 'lit' | 'fizz' | 'boom' | 'blasted' | 'rocked' | 'soap' | 'skid' | 'slid' | 'grip' | 'nope' | 'tug'; force: number };
/** Those whose `force` is somebody: an index in race.balls. */
export const WHOSE: RaceEvent['kind'][] = ['warned', 'aimed', 'gum', 'fizz', 'blasted', 'slid', 'bonk'];

/** Falling, or about to: up on the stick is up on the screen, not as in a plane. */
export const dives = ({ samples }: Track, s: number): boolean => [0, FALL.ahead].some((k) => samples[Math.min(samples.length - 1, s + k)].fwd.y < -FALL.steep);

export class Ball {
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  s = 0; // metres along the course
  lat = 0;
  height = 0; // over the course's floor
  frame!: Frame; // which way is up, right and on, where it is
  grounded = false;
  puffed = false; // gliding, or flapping as something throws it
  windy = false; // a fan is blowing on it
  flat = 0; // s left squashed by a boulder, a roller or a hammer
  afloat = false; // in the river
  spun = 0; // s left spinning, off a rock
  private dazed = 0; // and s the water hardly takes it on
  hook = -1; // held, index in track.hooks
  prey = -1; // held, index in race.balls
  aim = -1; // the hook an arm would grab now
  aimBall = -1; // or the rival
  sweet = false; // holding on, and this is the moment to let go
  charge = 0; // of the whip it is the tail of, s × links
  chain = 0; // boosts in a row, none missed
  link = -1; // the last of them, index in track.links
  color = -1; // painted by an arch
  swoops = 0; // good landings in a row on the humps
  plate: Trap | null = null; // the moving one it is on
  rug = -1; // the flying carpet it is on, index in track.rugs
  lofted: { up: number; t: number; down: number } | null = null; // thrown up by a fan onto the one that goes by, `up` m over the road; for how long, and how long since it came down on it
  private blown = 9; // s since a cloud last blew on it
  pace = 1; // × top speed (rivals)
  checkpoint = 0; // index in track.sections
  falls = 0;
  finished = -1; // time, -1 = not yet
  events: RaceEvent[] = []; // this step's
  prev: V3; // where it was before the step
  slot: number;
  berth: number; // which place is its own at the start and past the finish: its slot, but among friends, whose own ball is always the first here
  led: Led | null = null; // among friends: another machine moves it, and this takes it along (friend.ts)
  power: Power | null = null; // held, until it is used
  giant = 0; // s it still has of being one
  big = 0; // 0..1, how much of one it is by now; while it is anything, no trap does anything to it
  size = 1; // × its usual, as drawn and for whoever it rolls over: what rolls on the floor is always the same small ball, so it fits wherever that does
  tight = { side: 1, up: 1 }; // the share of it that fits where it is squeezing through
  private wasTight = 1; // aside, the step before
  turbo = 0; // s of it still to go
  waits = false; // where there is no floor to roll on, the turbo does nothing: its time waits
  bubble = 0; // s left of the bubble round it, unless something hits it before
  spared = 0; // s left that no trap does anything to it: one has just burst its bubble
  private burstBy: Trap | null = null; // and which
  due = 0; // s until somebody's clock strikes it: a bubble or turning giant still saves it
  slow = 0; // s it still has it slowed down
  unslowed = 0; // s left that no other clock can
  gumDue = 0; // s until the gum somebody threw at it sticks: a bubble or turning giant still saves it
  gummer = -1; // and who, index in race.balls
  gum = 0; // pieces of it still on, one off with each jump
  gumLeft = 0; // s until the rest falls off by itself
  gumAir = 0; // s with no floor to jump from
  gumHolds = 0; // 0..1, how hard it holds it back by now
  ungummed = 0; // s left that no other sticks
  fuse = 0; // s until the bomb it has lit goes off on it
  unblasted = 0; // s left that no other bomb does anything to it
  skid = 0; // s left skidding on somebody's soap, or its own
  unsoaped = 0; // s left that no other makes it
  /** How fast its own time runs, 1 = as the race's: slowed by a clock, or stuck with gum, all it does is the same, jumps and flights too, only slower, so it gets wherever it would have got; what moves by the race's clock doesn't wait for it. */
  rate = 1;
  private lived = 0; // steps of its own time not yet taken, 0..1
  private sparedFor = 0; // and s since
  ghost = false; // goes through traps and balls: a giant, or whoever a bubble has just saved, and then until it is clear of them
  mown = 9; // s since a giant rolled over it, or a bouncing ball fell on it
  dealt = 0; // capsules it has had
  private useHeld = false;
  private rest = 0; // the arm's unstretched length
  private heldFor = 0;
  private flung = 9; // s since the last good fling
  safe = 0; // s left that nobody can grab it
  private grabHeld = false;
  /** In an arc nobody steers, out of a gap or thrown by a hidden hook: from, to (and its sample), s so far, how long, how curved, speed after, whether it goes back up the course. */
  seated: Trap | null = null; // in the pouch of the slingshot, or the globe of the machine, the race starts in
  bouncing: { from: V3; to: V3; s: number; t: number; time: number; high: number; speed: number; thrown: boolean; back: boolean; into?: Trap /* the cannon it falls into */; aims?: { lat: number; by: number } /* where it will come down, and m/s it can be moved aside */ } | null = null;
  /** A fake hook has it: from where, s so far, the angle it came in at and which way round. */
  whirl: { from: V3; t: number; angle: number; turn: number } | null = null;
  /** Going along under a press, flat. */
  under: Trap | null = null;
  /** In a cannon: which, and s so far. */
  loaded: { trap: Trap; t: number } | null = null;
  /** Flying from arch to arch: the one it just went through, the next (none = coming down), how many so far, and s since. */
  soar: { from: Trap; next: Trap | null; n: number; t: number } | null = null;
  /** Flying free: its speed on, aside and up; the lift it already had held; s so far; the last ring; off a crag, the speed it gets back; and the row of the last one it hit, with that speed. */
  flight: { on: number; side: number; up: number; held: number; t: number; ring: Trap | null; slip: number; stone: { s: number; back: number }; wet: boolean /* swimming, in a tube of water */; climbs: boolean /* a wall, on water going up it */; rides: boolean /* a current of air */ } | null = null;
  /** Hanging from a rail: which, index in track.cables; m/s on along it; how far it swings, rad, + to the right, and how fast; s since it took hold; toward the rail from its middle, and how far; and going over to it: from where, lat and up, s so far, how long and how high. */
  wire: { n: number; on: number; swing: number; spin: number; t: number; up: V3; far: number; hop: { lat: number; up: number; t: number; time: number; high: number } | null } | null = null;
  private flown = false; // off the end of a piece of a corkscrew, until it touches the next
  private astray = false; // flew wide of a landing off to one side: nothing holds it in, it falls beside it
  leaping = false; // in a huge jump, until it touches the floor
  private overLip = false; // it was already over the floor under one
  private leaves = 0; // knocks in a row off the same sweeper
  private leafed = 9; // s since a sweeper last touched it
  private airTime = 0;
  private sinceJump = 9;
  private jumpWant = 9;
  private glided = 0; // s, this flight
  private rolled = 9; // s on the floor since it landed
  private hops = 0; // jumps in a row
  private jumpHeld = false;
  private hitWait = 0;
  private slip = 0; // m/s it gets back once round a pipe's post
  private rolling = 0; // s since a roller last touched it
  private popped = 9; // s since a popper threw it
  private slammed: { trap: Trap; again: boolean } | null = null; // the petals that slip it hit last, and whether twice
  private tossed = 0; // s left bouncing from wall to wall, off a hammer
  private runOver = 9; // s since something crossing ran it over
  private wooled = 9; // and since it ran into a sheep
  private bumped = 9; // s since a buried ball threw it back
  private waved = 9; // s since a wave hit it
  private lastVel: V3 = { x: 0, y: 0, z: 0 };

  constructor(world: RAPIER.World, slot: number, bounce: number) {
    this.slot = this.berth = slot;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setCanSleep(false));
    this.collider = world.createCollider(RAPIER.ColliderDesc.ball(RADIUS).setDensity(1).setFriction(0.05).setRestitution(bounce), this.body);
    this.prev = this.body.translation();
  }

  place(track: Track, s: number, alone = false): void {
    const f = track.samples[s];
    if (this.seated) this.collider.setSensor(false);
    this.seated = null;
    // the rivals four abreast; the player behind them all, in the middle (alone, on the line)
    const n = this.berth - 1, player = n < 0;
    const row = player ? 0 : ((n % 4) - (n < 4 ? 1.5 : 1)) * GRID.across, back = alone ? 0 : (player ? 2 : Math.floor(n / 4)) * GRID.rows;
    const from = track.samples[Math.max(2, Math.round(s - back))], lat = from.inner ? (n % 2 ? 1 : -1) * (from.inner + from.half) / 2 : row, p = onTrack(from, lat, RADIUS + 0.1 + from.deep + from.mid);
    this.body.setTranslation(p, true);
    this.body.setLinvel(scale(f.fwd, s > GRID.s ? 6 : 0), true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.s = s;
    this.frame = locate(track.samples[s], p);
    this.lat = from.inner ? lat : 0;
    this.airTime = 0;
    this.endBounce();
    this.hook = this.prey = this.aim = this.aimBall = -1;
    this.charge = 0;
    this.sweet = false;
    this.flung = 9;
    this.soar = this.flight = this.wire = null;
    this.leaping = this.overLip = this.flown = this.astray = false;
    this.chain = 0;
    this.link = -1;
    this.swoops = 0;
    this.color = -1;
    this.hitWait = this.flat = this.tossed = this.slip = this.spun = this.dazed = 0;
    this.afloat = false;
    this.leafed = this.rolled = this.runOver = this.wooled = 9;
    this.hops = 0;
    this.rug = -1;
    this.lofted = null;
    this.blown = 9;
    this.glided = 0;
    this.leaves = 0;
    this.giant = this.big = this.turbo = this.bubble = this.spared = 0;
    this.burstBy = null;
    this.due = this.slow = this.unslowed = this.lived = 0;
    this.gumDue = this.gum = this.gumHolds = this.ungummed = 0;
    this.fuse = this.unblasted = this.skid = this.unsoaped = 0;
    this.rate = 1;
    this.body.setGravityScale(1, true);
    this.waits = false;
    this.size = 1;
    this.tight = { side: 1, up: 1 };
    this.ghost = false;
    this.mown = this.bumped = 9;
    this.lastVel = this.body.linvel();
    this.prev = p;
  }

  restart(track: Track, alone: boolean): void {
    this.checkpoint = 0;
    this.falls = 0;
    this.finished = -1;
    this.power = null;
    this.dealt = 0;
    // (nor anything left of the race before, or the same one again would not go the same)
    this.height = this.rest = this.heldFor = this.safe = this.rolling = 0;
    this.sinceJump = this.jumpWant = this.popped = this.waved = 9;
    this.grounded = this.puffed = this.windy = false;
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.place(track, GRID.s, alone);
  }

  /** Before the world's step, in its own time: slowed by a clock or by gum, some steps it only goes on as it was. The body goes at `rate` × its own speed, which is what everything in `drive` is about. */
  live(race: Race, input: Input): void {
    this.skids(race);
    this.paced(Math.min(this.clocked(race), this.chewed(race)));
    if (this.rate === 1) return this.drive(race, input);
    this.prev = this.body.translation();
    if ((this.lived += this.rate) < 1) return;
    this.lived -= 1;
    this.body.setLinvel(scale(this.body.linvel(), 1 / this.rate), true);
    this.drive(race, input);
    this.body.setLinvel(scale(this.body.linvel(), this.rate), true);
    if (this.grounded) this.body.setAngvel(scale(this.body.angvel(), this.rate), true);
  }
  /** Somebody's clock: about to strike, slowing it, letting it go. How fast it lets it live. */
  private clocked(race: Race): number {
    const t = race.tuning;
    this.unslowed -= DT;
    if (this.finished >= 0) this.due = this.slow = 0;
    if (this.due > 0 && (this.due -= DT) <= 0) {
      this.due = 0;
      if (this.giant > 0 || this.saved(race, null)) this.unslowed = t.clockSafe;
      else {
        this.slow = t.clockTime;
        this.shaken(race);
        this.prey = -1;
        this.charge = 0;
        this.events.push({ kind: 'slowed', force: 1 });
      }
    }
    if (this.slow > 0 && ((this.slow -= DT) <= 0 || this.giant > 0)) { // (nothing holds back a giant)
      this.slow = 0;
      this.unslowed = t.clockSafe;
      this.events.push({ kind: 'released', force: 1 });
    }
    return this.slow > 0 ? 1 - (1 - t.clockRate) * Math.max(0, Math.min(1, (t.clockTime - this.slow) / CLOCK.in, this.slow / CLOCK.out)) : 1;
  }
  /** Somebody's gum: on its way, sticking, coming off. How fast it lets it live. */
  private chewed(race: Race): number {
    const t = race.tuning;
    this.ungummed -= DT;
    if (this.finished >= 0) this.gumDue = this.gum = 0;
    if (this.gumDue > 0 && (this.gumDue -= DT) <= 0) {
      this.gumDue = 0;
      // (nor on whoever a clock has struck meanwhile: one thing at a time)
      if (this.giant > 0 || this.slow > 0 || this.saved(race, null)) this.ungummed = t.gumSafe;
      else {
        this.gum = t.gumJumps;
        this.gumLeft = t.gumTime;
        this.gumAir = -GUM.first;
        this.shaken(race);
        this.prey = -1;
        this.charge = 0;
        this.events.push({ kind: 'gummed', force: 1 });
      }
    }
    if (this.gum > 0) {
      if ((this.gumLeft -= DT) <= 0 || this.giant > 0 || this.slow > 0) this.peel(t, this.gum);
      else if (this.grounded && !this.bouncing && !this.whirl && !this.loaded && !this.flight) this.gumAir = -GUM.first;
      else if ((this.gumAir += DT) > GUM.air) this.peel(t, 1), (this.gumAir = 0); // (flying, falling, in a cannon: the wind takes it)
    }
    const pull = this.gum / t.gumJumps - this.gumHolds, most = DT / GUM.gives;
    this.gumHolds += Math.max(-most, Math.min(most, pull));
    return 1 - (1 - t.gumRate) * this.gumHolds;
  }
  /** Some of the gum comes off. */
  private peel(t: Tuning, pieces: number): void {
    this.gum = Math.max(0, this.gum - pieces);
    this.gumAir = -GUM.first;
    if (!this.gum) this.ungummed = t.gumSafe;
    this.events.push({ kind: 'peel', force: this.gum });
  }
  /** Rolling over soap: whether it skids (its bubble bursts instead). */
  slips(race: Race): boolean {
    if (this.skid > 0 || this.unsoaped > 0 || this.spared > 0 || this.finished >= 0 || this.bouncing || this.whirl || this.loaded || this.flight || this.wire || this.soar) return false;
    this.unsoaped = race.tuning.soapSafe;
    if (this.saved(race, null)) return false;
    this.skid = race.tuning.soapSpin;
    this.unsoaped += this.skid;
    this.shaken(race);
    this.hook = this.prey = -1; // (nor can it hold on to anything until it is over)
    this.charge = 0;
    this.events.push({ kind: 'skid', force: 1 });
    return true;
  }
  /** Skidding, by the race's clock: over in time, or as soon as something hits it or has it, and always well before a gap. */
  private skids(race: Race): void {
    this.unsoaped -= DT;
    if (this.skid <= 0) return;
    const over = this.big || this.flat > 0 || this.hitWait > 0 || this.afloat || this.bouncing || this.whirl || this.loaded || this.flight || this.wire || this.soar || this.finished >= 0 || race.drops(this.s, SOAP.frees);
    if ((this.skid -= DT) > 0 && !over) return;
    this.skid = 0;
    this.events.push({ kind: 'grip', force: 1 });
  }
  /** Its own time runs this fast from now on. */
  private paced(rate: number): void {
    if (rate === this.rate) return;
    this.body.setLinvel(scale(this.body.linvel(), rate / this.rate), true);
    this.body.setGravityScale(rate * rate, true);
    this.rate = rate;
  }
  /** Whether a clock can do anything to it: not to a giant, nor while another is on it, or was not long ago. */
  slows(t: Tuning): boolean {
    return this.body.isEnabled() && this.finished < 0 && this.due <= 0 && this.slow <= 0 && this.unslowed <= 0 && this.giant <= t.clockWarn;
  }

  /** Whether gum can stick to it: not to a giant, nor with some on, or not long ago, nor slowed by a clock. */
  sticky(t: Tuning): boolean {
    return this.body.isEnabled() && this.finished < 0 && this.gumDue <= 0 && this.gum <= 0 && this.ungummed <= 0 && this.due <= 0 && this.slow <= 0 && this.giant <= t.gumWarn;
  }

  /** One step of its own time: input into velocity. (What moves by the race's clock goes 1 / `rate` × as fast for it.) */
  drive(race: Race, input: Input): void {
    const { world, track, tuning: t } = race, traps = race.near(this.s);
    const p = (this.prev = this.body.translation());
    const f = this.frame;
    if (this.seated) return this.slung(race);
    this.swell(race, input);
    if (this.bouncing) return this.bounce(race, input);
    if (this.whirl) return this.whirled(race);
    if (this.loaded) return this.aiming(race);
    let v = this.body.linvel();
    if (track.samples[this.s].sky) return this.fly(race, input, p, f, v);
    if (track.samples[this.s].hung) return this.hang(race, input, p, f, v);
    if (this.wire) (this.wire = null), (this.flung = FLUNG - FLY.last);
    if (this.flight) {
      if (this.flight.wet) this.events.push({ kind: 'splash', force: 20 });
      this.flung = FLUNG - (this.flight.wet ? FLUME.last : f.fwd.y < -FALL.steep ? FALL.last : FLY.last);
      this.flight = null;
    }
    // (on a double helix all that follows is as seen from its floor, which goes aside as it winds)
    const carry = this.carry(track, p, f, v);
    if (carry) v = add(v, f.right, -carry);

    const ray = new RAPIER.Ray(p, scale(f.up, -1));
    const was = this.airTime;
    this.grounded = !!world.castRay(ray, RADIUS + 0.12, true, undefined, undefined, undefined, this.body) || ((!!race.tiltAt(this.s) || !!track.samples[this.s].helix) && this.height < 0.12) || (!!track.samples[this.s].clings && !f.gap && Math.abs(this.height) < 0.12);
    this.plate = traps.find((x) => x.under(p, race.time) !== null) ?? null;
    const wave = traps.find((x) => x.def.kind === 'wave' && Math.abs(x.past(p)) < x.def.hz), swell = wave?.swell(wave.past(p), race.time) ?? 0;
    const here = track.samples[this.s], on = this.s + dot(sub(p, here.p), f.fwd), rug = here.rug ? rugUnder(track, on, this.lat, f.height) : null;
    const clear = rug ? f.height - rug.up : this.plate?.under(p, race.time) ?? (wave && swell > 0.05 ? wave.above(p) - swell : 9);
    this.grounded ||= clear < RADIUS + 0.12;
    if (rug && clear < RADIUS + 0.12 && this.rug < 0) this.events.push({ kind: 'rug', force: 1 });
    if (!rug || clear < RADIUS + 0.12) this.rug = rug?.n ?? -1;
    if (rug && this.rug >= 0 && rug.left < 12) this.flung = Math.max(0, FLUNG - RUG.last);
    if (this.lofted) v = this.loft(track, f, v);
    const water = here.deep > SHALLOW ? level(here, on, this.lat, race.time) : 0;
    this.afloat = !!water && f.height < water + WATER.ride + 0.3;
    this.grounded ||= this.afloat;
    this.airTime = this.grounded ? 0 : this.airTime + DT;
    if (this.grounded) this.glided = 0;
    this.rolled = this.airTime > COYOTE ? 0 : this.rolled + DT;
    if (this.grounded && was > 0.25) this.events.push({ kind: this.afloat ? 'splash' : 'land', force: Math.max(0, -dot(this.lastVel, f.up)) });

    if (here.leap && !this.overLip) (this.leaping = true), (v = scale(v, Math.min(1, LEAP.most / len(v))));
    this.overLip = here.leap;
    if (this.leaping && (this.grounded || !here.leap)) (this.leaping = false), (this.flung = FLUNG - LEAP.last);
    const { hump } = here;
    if (this.grounded && hump && was > SWOOP.air) v = this.landed(t, f, v, hump);
    this.collider.setCollisionGroups(this.ghost ? GROUPS.giant : this.hitWait > 0 ? GROUPS.hit : GROUPS.solid);
    this.tossed -= DT;
    const saved = this.knocks(race, traps, p, f.up, (n, k, up, post, back) => {
      this.charge = 0;
      if (this.prey >= 0 && race.links(this.prey)) this.prey = -1; // (the end of a whip)
      // thrown on down the course, never back (but off a long board, a little): sideways by where it was hit
      const on = back ? -back : Math.max(HIT_LEAST, dot(this.lastVel, f.fwd) * KEEP), side = dot(n, f.right);
      // round a post: the straighter it met it, the more it goes aside instead of on
      const pipe = track.samples[this.s].curl < 0, wild = here.rush > 1, glance = post ? Math.abs(side) : 1, round = post ? (Math.sign(side) || 1) * (pipe ? SLIP.round : wild ? RUSH.round : ROUND) * (1 - glance) : 0;
      if ((pipe || wild) && post) this.slip = Math.max(this.slip, dot(this.lastVel, f.fwd) * (pipe ? SLIP.keep : RUSH.keep));
      v = add(add(scale(f.fwd, on * glance), f.right, side * k + round), f.up, up);
    });
    if (saved) v = add(this.lastVel, f.right, -carry); // (as if it had never met it)
    if (this.slip && this.hitWait <= 0) (v = add(v, f.fwd, Math.max(0, this.slip - dot(v, f.fwd)))), (this.slip = 0);
    // a trap's edge can squeeze the ball out like a pip: a knock never lifts it more than this
    const lift = dot(v, f.up), most = t.hitUp + 4;
    if (this.hitWait > 0 && lift > most) v = add(v, f.up, most - lift);

    // along the course and across it
    if (this.soar && ((this.soar.t += DT) > 0.2 && this.grounded || (this.soar.next && this.soar.next.past(p) > 0.8))) this.soar = null; // (missed one: down it goes)
    const soars = !!this.soar, stream = water && !soars && f.height < water + WATER.over ? flow(track, traps, on, this.lat) : null;
    const share = this.grounded || soars ? 1 : t.airControl, hopping = !this.grounded && this.hook < 0 && this.flung > this.airTime && this.sinceJump <= this.airTime + COYOTE; // (in the air by its own jump, and nothing has flung it since: it must not be quicker than rolling)
    const along = dot(v, f.fwd), side = dot(v, f.right), speed = len(v);
    const kick = 1 + (KICK - 1) * Math.max(0, 1 - Math.max(0, along) / KICK_TO);
    let a = input.throttle >= 0 ? input.throttle * t.accel * kick : along > -5 ? input.throttle * t.brake : 0;
    const strip = this.plate || rug || !this.grounded ? undefined : track.strips.find((k) => this.s >= k.s0 && this.s < k.s1 && Math.abs(across(f, this.lat - k.lat)) < k.half);
    if (strip || this.chain) this.chained(track, strip?.link ?? -1);
    if (this.color >= 0 && !track.strips.some((k) => k.color >= 0 && k.s1 + PAINT.last > this.s && k.s0 - this.s < PAINT.ahead)) this.color = -1;
    const more = Math.min(CHAIN.most, Math.max(0, this.chain - 1)), top = t.topSpeed * this.pace * (1 + CHAIN.top * more) * (1 + (t.giantSpeed - 1) * this.big);
    this.flung += DT;
    // (mud, someone else's colour and being flat hold it back as anyone; and the brake is still the brake)
    const held = strip?.kind === 'mud' || (!!strip && strip.color >= 0 && this.color >= 0 && strip.color !== this.color), turbo = this.turbo > 0 && !this.waits, fast = t.turboSpeed * this.pace, rides = !this.grounded ? 0 : rug ? top * RUG.fast : here.yarn ? top * QUICK : 0, holds = Math.max(rides, top * here.rush);
    if (soars || this.leaping) a = 0; // (its speed is the arch's, or what it brought to the edge)
    else if (stream) {
      const lacks = (stream.on + (input.throttle > 0 ? WATER.push : WATER.back) * input.throttle) * this.pace - along;
      a = lacks * (lacks > 0 ? ((this.dazed -= DT) > 0 ? WATER.dazed : WATER.take) : this.hook >= 0 || this.prey >= 0 ? 0 : this.flung < FLUNG ? WATER.flung : WATER.lose);
    }
    else if (turbo && along < fast && input.throttle >= 0 && !held) a = Math.max(a, Math.min(t.turboPush * (this.grounded ? 1 : TURBO.air / share), (fast - along) * TURBO.ease + t.rollDrag * along));
    else if (here.rush > 1 && along > top && along < top * here.rush) a = Math.min(a, RUSH.gain + t.gravity * f.fwd.y + t.rollDrag * along); // (the mountain takes you, as fast however steep)
    else if (turbo && along > Math.max(fast, holds) && this.hook < 0 && this.prey < 0) a = Math.min(a, 0) - (along - Math.max(fast, holds)) * TURBO.fade;
    else if (rides && along < rides && input.throttle >= 0) a = Math.max(a, Math.min(RUG.push, (rides - along) * RUG.ease + t.rollDrag * along) + (here.yarn ? Math.max(0, t.gravity * f.fwd.y) : 0)); // (yarn takes you up as fast as along)
    else if (along > holds && this.hook < 0 && this.prey < 0) a = Math.min(a, 0) - (along - holds) * (this.flung < FLUNG ? 0.5 : here.rush > 1 ? RUSH.fade : 1.5);
    if (this.flat > 0) {
      this.flat -= DT;
      if (a > 0) a *= CRUSH.accel;
      if (this.grounded) v = add(v, f.right, Math.cos(this.flat * CRUSH.beat) * CRUSH.wobble * DT);
    }
    // (on soap it neither pushes nor brakes: on it goes, swerving, slower all the time)
    if (this.skid > 0) (a = 0), (v = add(scale(v, Math.exp(-t.soapSlow * DT)), f.right, (this.berth % 2 ? 1 : -1) * SOAP.swerves * Math.sin((1 - this.skid / t.soapSpin) * 2 * Math.PI) * DT));
    v = add(v, f.fwd, a * (hopping && a < 0 ? 1 : share) * DT);
    v = add(v, f.right, input.steer * (t.steer + Math.abs(along) * t.steerSpeed) * share * (this.lofted && this.rug < 0 ? LOFT.steer : 1) * (this.afloat ? WATER.steer : turbo ? t.turboSteer : 1) * ((this.spun -= DT) > 0 ? SPIN.steer : 1) * (this.skid > 0 ? t.soapSteer : 1) * DT);
    if (this.afloat) {
      if (stream) v = add(v, f.right, (stream.side - side) * (1 - Math.exp(-WATER.side * DT)));
      this.body.setAngvel(add(scale(cross(f.up, v), WATER.roll / RADIUS), f.up, this.spun > 0 ? 14 : 0), true);
    } else if (this.grounded) {
      if (strip?.kind === 'boost' && strip.color === (strip.color < 0 ? -1 : this.color)) v = add(v, f.fwd, strip.link < 0 ? t.boost * DT : Math.max(0, Math.min(t.boost * (1 + CHAIN.push * more) * DT, t.topSpeed * (CHAIN.fast + CHAIN.faster * more) - along)));
      if (this.hook < 0) v = add(v, f.right, ((rug ? rug.goesLat * along * RUG.carry : (this.plate?.rolled(race.time).v ?? 0) / this.rate) - side) * (1 - Math.exp(-t.sideGrip * (turbo ? t.turboSteer : 1) * (this.skid > 0 ? t.soapSteer : 1) * DT)));
      v = scale(v, Math.exp(-(t.rollDrag + (this.big ? 0 : strip?.kind === 'mud' ? t.mud : strip && strip.color >= 0 && this.color >= 0 && strip.color !== this.color ? t.mud * PAINT.drag : 0)) * DT));
      // rolls without slipping
      if (speed > 0.05) this.body.setAngvel(scale(cross(f.up, v), 1 / RADIUS), true);
    }
    if (hopping && !this.leaping) v = scale(v, Math.exp(-t.rollDrag * DT));
    // (at the foot of a hump the floor comes up as fast as a jump, and would swallow it)
    if (hump && hopping && this.sinceJump < 0.3) v = add(v, f.up, Math.max(0, dot(track.samples[Math.min(track.length - 1, this.s + 1)].fwd, f.up)) * along * along * DT);
    if (soars) v = add(v, f.right, -side * (1 - Math.exp(-t.sideGrip * DT)));
    // (come in fast, what is left of the ramp throws it up again, and a rival can knock it: it never misses an arch by its height)
    if (this.soar?.next && !this.grounded) {
      const to = sub(this.soar.next.middle, p), time = dot(to, f.fwd) / Math.max(20, dot(v, f.fwd));
      if (time > 0.08) v = add(v, { x: 0, y: 1, z: 0 }, (to.y / time + (t.gravity * time) / 2 - v.y) * (1 - Math.exp(-GATE.aim * DT)));
    }
    const up = f.pull ? norm(add(scale(f.up, f.pull), { x: 0, y: 1, z: 0 }, 1 - f.pull + 1e-3)) : { x: 0, y: 1, z: 0 }, climb = dot(v, up);
    this.puffed = !!here.helix && !this.grounded && input.jump && this.airTime > 0.15 && climb < 0 && this.glided < GLIDE.time;
    if (this.puffed) {
      this.glided += DT;
      const fall = Math.min(-t.puffFall, dot(f.fwd, up) * dot(v, f.fwd) - GLIDE.sink);
      v = add(v, up, (Math.max(climb, fall) - climb) * (1 - Math.exp(-9 * DT)));
    }
    else if (!this.grounded && !soars && !f.gap && !this.leaping && climb < 0) v = add(v, hopping ? f.up : up, -t.gravity * (t.fallGravity - 1) * DT);
    // in a tube gravity goes to its wall (and still downhill): swap the world's for it
    if (f.pull) v = add(add(add(v, { x: 0, y: 1, z: 0 }, t.gravity * f.pull * DT), f.up, -t.gravity * f.pull * DT), f.fwd, -t.gravity * f.fwd.y * f.pull * DT);

    const rise = dot(v, f.up) + (here.clings ? this.runs(track, p, f, v) : 0); // (off a floor that comes up itself, as it turns)
    if (rise > MOST_UP && !soars && !this.leaping && this.popped > POP.time) v = add(v, f.up, MOST_UP - rise);
    // the course holds it in, however high it flies; over a gap it can miss
    const over = Math.abs(this.lat) - (f.half - RADIUS - (here.helix ? 0.5 : here.clings ? 0.7 : 0)); // (a double helix's, and those of a corkscrew in pieces: clear of the foot of the walls where it ends)
    this.astray = over > ASTRAY && (!!here.slides || this.astray);
    // a tube (or a pipe) opening: its edges sweep whoever is on the ceiling (or underneath) round to the floor, ahead of the gap
    const next = track.samples[Math.min(track.length - 1, this.s + 1)];
    if (next.curl && !next.closed && !here.helix && over > -1.5) {
      const out = Math.sign(this.lat), sweep = Math.max(0, f.half - next.half) * Math.max(0, dot(v, f.fwd)) + (over + 1.5) * 10;
      v = add(v, f.right, -out * Math.max(0, dot(v, f.right) * out + sweep));
    } else if (over > 0 && (!f.gap || here.clings) && !f.closed && !this.astray) {
      const out = Math.sign(this.lat), hits = dot(v, f.right) * out;
      if (this.tossed > 0 && hits > 4) (v = add(v, f.right, -out * hits * (1 + SMASH.keep))), this.events.push({ kind: 'hit', force: 0.4 });
      const away = dot(v, f.right) * out + Math.max(0, f.half - next.half) * Math.max(0, dot(v, f.fwd)); // (the wall may be closing in)
      v = add(v, f.right, -out * (Math.max(0, away) * 1.2 + over * 90 * DT));
    }
    const inside = here.inner ? here.inner + RADIUS - Math.abs(this.lat) : 0;
    if (inside > 0) { // the gap between the two tracks
      const out = Math.sign(this.lat) || (this.berth % 2 ? 1 : -1), away = Math.max(0, next.inner - here.inner) * Math.max(0, dot(v, f.fwd)) - dot(v, f.right) * out;
      v = add(v, f.right, out * (Math.max(0, away) * 1.2 + inside * 90 * DT));
    }
    // an island in the river: round it, as along the walls
    if (here.deep) for (const k of track.isles) {
      const isle = isleAt(k, on), off = isle ? this.lat - isle.lat : 0, deep = isle ? isle.half + RADIUS - Math.abs(off) : 0;
      if (!isle || deep <= 0) continue;
      const out = off < 0 ? -1 : 1, away = (out < 0 ? -isle.left : isle.right) * Math.max(0, dot(v, f.fwd)) - dot(v, f.right) * out;
      v = add(v, f.right, out * (Math.max(0, away) * 1.2 + deep * 90 * DT));
    }
    if (this.big) v = this.within(f, here, v);
    v = this.carried(race, f, v);
    if (sticks(track.samples[this.s])) v = this.stuck(track, p, f, v, hopping || (!!here.clings && (f.gap || this.flown)) || this.sinceJump <= this.airTime + COYOTE); // (off the end of a piece of a corkscrew you fall onto the next: nothing draws you down)
    this.flown = !!here.clings && (f.gap || (this.flown && !this.grounded));
    // (never under the next piece, however slow it comes)
    if (here.clings && f.gap && this.height < 0.15 && !track.samples[Math.min(track.length - 1, this.s + SHORT.on)].gap) v = add(v, f.up, Math.max(0, (0.15 - this.height) * SHORT.lift - this.runs(track, p, f, v) - dot(v, f.up)));
    if (this.loaded || this.bouncing) return; // (from the next step on it has it)
    // a crest coming at it, and its feet still on the floor
    this.waved += DT;
    if (wave && !this.big && this.spared <= 0 && this.waved > WAVE.wait && RADIUS - clear > WAVE.clear && wave.swell(wave.past(p) + 3, race.time) >= swell && !this.saved(race, wave)) {
      this.waved = 0;
      this.events.push({ kind: 'hit', force: 0.7 });
      v = add(add(scale(f.fwd, dot(v, f.fwd) * WAVE.keep), f.right, dot(v, f.right)), f.up, WAVE.up);
    }
    if (this.soar) this.safe = Math.max(this.safe, 0.2); // (in flight nobody holds on to anybody)
    else v = this.arm(race, this.skid > 0 ? { ...input, grab: false } : input, p, f.fwd, v);

    // jump: a press a little early or a little late still counts
    this.sinceJump += DT;
    this.jumpWant = input.jump && !this.jumpHeld ? 0 : this.jumpWant + DT;
    this.jumpHeld = input.jump;
    // (a giant springs over a gap by itself)
    if (this.big && !here.gap && !here.sky && this.grounded && track.samples[Math.min(track.length - 1, this.s + 3)].gap && !track.samples[Math.min(track.length - 1, this.s + 3)].sky && !track.samples[Math.min(track.length - 1, this.s + 3)].hung) (this.jumpWant = 0), (this.hops = 0);
    if (this.rolled > (hump ? HOP.hump : HOP.rest) || (wave && this.grounded)) this.hops = 0;
    if (this.hops < HOP.most && this.jumpWant < JUMP_BUFFER && this.airTime < COYOTE && this.sinceJump > 0.25 && !this.under && !this.soar) { // (nor through an arch: it would fly over the next one)
      const jump = t.jump * HOP.share ** this.hops++ - (here.clings ? this.runs(track, p, f, v) : 0); // (in a corkscrew cut in pieces, as high off either side: one comes up, the other goes away)
      v = add(v, f.up, jump - (here.clings ? dot(v, f.up) : Math.min(jump, dot(v, f.up)))); // (whole, even pressed as it lands)
      this.sinceJump = 0;
      this.jumpWant = 9;
      this.events.push({ kind: 'jump', force: 1 });
      if (this.gum > 0) this.peel(t, 1);
      if (this.shaken(race)) this.events.push({ kind: 'free', force: 1 });
    }
    const tilt = race.tiltAt(this.s);
    if (tilt) {
      if (this.grounded) v = add(v, f.right, tilt.lean(this.s) * SLIDE * DT);
      // its walls, a little in from where the solid ones begin again, or it would trip on their corner
      const out = Math.sign(this.lat), past = Math.abs(this.lat) - (f.half - 1), away = dot(v, f.right) * out;
      if (past > 0 && away > -past * 10) v = add(v, f.right, -out * (away + past * 10));
      // its floor holds it up: at least as fast as it comes up at it
      const under = tilt.floor(this.s, p), deep = 0.02 - (under.height - RADIUS), least = under.rise / this.rate + under.grade * dot(v, f.fwd) + Math.min(6, deep * 20);
      if (deep > 0 && dot(v, f.up) < least) v = add(v, f.up, least - dot(v, f.up));
    }
    // the water: up with it, and the deeper it plunges the harder it is pushed back
    if (this.afloat && this.sinceJump > 0.3) {
      const deep = water + WATER.ride - f.height, rise = (level(here, on + dot(v, f.fwd) * DT, this.lat, race.time + DT / this.rate) - water) / DT + deep * WATER.up;
      v = add(v, f.up, (rise - dot(v, f.up)) * (1 - Math.exp(-(WATER.hold + Math.max(0, deep) * WATER.deeper) * DT)));
    }
    // a plate holds it up, and lifts whoever comes a little short onto it
    const sunk = RADIUS + 0.02 - clear, climbs = rug ? rug.goesUp * dot(v, f.fwd) : 0, heave = climbs + Math.min(wave ? 4 : 8, sunk * 20);
    if (sunk > 0 && dot(v, f.up) < heave) v = add(v, f.up, heave - dot(v, f.up));
    // (and a flying carpet, down on it too, as it comes down to the road)
    if (rug && this.rug >= 0 && sunk <= 0 && -sunk < RUG.holds && this.sinceJump > 0.3 && dot(v, f.up) > climbs) v = add(v, f.up, climbs - dot(v, f.up));
    if (carry) v = add(v, f.right, carry);
    this.body.setLinvel(v, true);
    this.lastVel = v;
  }

  /** On its way up onto a flying carpet: beside its edge until it is over it, then in over the middle. */
  private loft(track: Track, f: Frame, v: V3): V3 {
    const { up } = this.lofted!, along = dot(v, f.fwd), r = track.rugs.map((k) => rugAt(k, this.s)).find((x) => x);
    if (this.rug >= 0) this.lofted!.down += DT;
    if ((this.lofted!.t += DT) > LOFT.time || this.lofted!.down > LOFT.settle || !r || (this.grounded && this.rug < 0 && this.lofted!.t > 0.3)) return (this.lofted = null), v;
    this.popped = 0;
    this.flung = 0;
    if (!this.lofted!.down) v = add(v, f.fwd, LOFT.on * DT);
    const off = this.lat - r.lat, side = Math.sign(off) || 1, high = this.rug >= 0 || f.height > up + 0.8, edge = r.half + LOFT.clear;
    const lacks = high ? -side * Math.max(0, Math.abs(off) - r.half * 0.25) : side * (edge - Math.abs(off));
    return add(v, f.right, (r.goesLat * along + Math.max(-LOFT.side, Math.min(LOFT.side, lacks * LOFT.draw)) - dot(v, f.right)) * (1 - Math.exp(-14 * (1 - this.lofted!.down / LOFT.settle) * DT)));
  }

  /** m/s aside the floor of a double helix goes under it. */
  private carry(track: Track, p: V3, f: Frame, v: V3): number {
    if (!track.samples[this.s].helix) return 0;
    return -(locate(track.samples[Math.min(track.length - 1, this.s + 1)], add(p, f.fwd)).lat - this.lat) * dot(v, f.fwd);
  }

  /** No floor: on by itself, and wherever it steers, up and down too. Its speed is kept along the course, so it turns with it. */
  private fly(race: Race, input: Input, p: V3, f: Frame, v: V3): void {
    const { track, tuning: t } = race, here = track.samples[this.s], top = here.flume ? FLUME.speed * this.pace * (1 - FLUME.heavy * Math.max(0, f.fwd.y)) : t.topSpeed * this.pace * (f.fwd.y < -FALL.steep ? FALL.fast : 1) * (1 + PULL * (here.suck ?? 0) ** 2 + LIFT * (here.rise ?? 0) ** 2), cruise = top * (track.currents.some(({ path }) => this.s > path[0].s - AIR.near && this.s < path[path.length - 1].s) ? AIR.still : 1), ease = (k: number) => 1 - Math.exp(-k * DT);
    const parts = (a: V3) => ({ on: dot(a, f.fwd), side: dot(a, f.right), up: dot(a, f.up) });
    if (!this.flight) {
      this.flight = { ...parts(v), held: Math.sign(input.lift), t: 0, ring: null, slip: 0, stone: { s: -1, back: 0 }, wet: !!here.flume, climbs: false, rides: false };
      if (here.flume) this.events.push({ kind: 'splash', force: 20 });
      this.grounded = this.puffed = this.afloat = false;
      this.plate = this.under = this.soar = null;
      this.flat = this.tossed = this.slip = this.chain = this.swoops = 0;
    } else {
      // what others did to it since its last step (gravity doesn't count)
      const bump = parts(add(sub(v, this.lastVel), { x: 0, y: t.gravity * DT, z: 0 }));
      (this.flight.on += bump.on), (this.flight.side += bump.side), (this.flight.up += bump.up);
    }
    this.collider.setCollisionGroups(this.ghost ? GROUPS.giant : GROUPS.solid);
    const w = this.flight, holds = this.prey >= 0;
    if (w.wet !== !!here.flume) { // (a tube of water in the middle of a fall: in, and out again)
      w.wet = !!here.flume;
      if (w.wet) w.on *= FLUME.plunge;
      this.events.push({ kind: 'splash', force: w.wet ? 34 : 14 });
    }
    if (!!here.deep !== w.climbs) (w.climbs = !!here.deep), this.events.push({ kind: 'splash', force: 30 }); // (up a wall of water, and off it)
    w.t += DT;
    this.airTime += DT;
    this.sinceJump += DT;
    this.flung += DT;
    this.rolled = 0;
    const falls = f.fwd.y < -FALL.steep;
    if (Math.sign(input.lift) !== w.held || (w.t > FLY.wait && !dives(track, this.s))) w.held = 0;
    const share = (this.spun -= DT) > 0 ? SPIN.steer : 1, side = input.steer * (here.flume ? FLUME.swim : FLY.side) * share, climb = w.held ? 0 : (dives(track, this.s) ? -input.lift : input.lift) * (here.flume ? FLUME.swim : FLY.climb) * share;
    if (w.on < cruise && (falls || here.flume)) w.on = Math.min(cruise, w.on + (here.flume ? FLUME.gain : FALL.gain) * DT);
    else if (w.on < cruise) w.on += this.spun > 0 ? 0 : (cruise - w.on) * ease(FLY.gain);
    else if (here.flume && f.fwd.y > 0) w.on += (cruise - w.on) * ease(FLUME.tires);
    else if (!holds) w.on += (cruise - w.on) * ease(this.flung < FLUNG ? FLY.fresh : FLY.lose);
    let taken = 0, lifted = 0; // m/s the air takes it, right and up
    if (track.currents.length && !here.flume) {
      const high = f.height - here.mid, air = airAt(track, this.s, f.lat, high), { fast } = air;
      taken = fast * (air.goesLat * w.on * AIR.carry + (air.lat - f.lat) * AIR.draw);
      lifted = fast * (air.goesUp * w.on * AIR.carry + (air.up - high) * AIR.draw);
      if (fast > 0.5 && !w.rides) (w.rides = true), this.events.push({ kind: 'current', force: 1 });
      else if (fast < 0.1) w.rides = false;
      if (fast > 0.3 && this.spun <= 0) (w.on = Math.max(w.on, Math.min(top * AIR.fast, w.on + AIR.push * fast * DT))), (this.flung = Math.max(0, FLUNG - AIR.last));
    }
    // the nearer the edge, the slower toward it; past it, back
    const within = (want: number, x: number, lo: number, hi: number) => Math.max((lo - x) * FLY.edge, Math.min((hi - x) * FLY.edge, want));
    const answer = ease(holds ? FLY.held : FLY.answer), half = here.half - 1.5, more = RADIUS * (this.size - 1); // (a giant, further in)
    if (here.flume) {
      // (a round one: only what goes out toward the wall)
      const high = f.height - here.mid, off = Math.hypot(f.lat, high) || 1, x = f.lat / off, y = high / off, over = Math.max(0, side * x + climb * y - (here.flume - RADIUS - more - FLUME.wall - off) * FLY.edge);
      w.side += (side - over * x - w.side) * answer;
      w.up += (climb - over * y - w.up) * answer;
    } else {
      w.side += (within(side + taken, f.lat, more - half, half - more) - w.side) * answer;
      const sinks = (track.samples[Math.min(track.length - 1, this.s + 1)].mid || here.mid) - here.mid; // (as the sky comes down, down with it, and level again by the floor)
      w.up += (within(climb + lifted, f.height, here.mid - here.sky, here.mid + here.sky) + sinks * w.on - w.up) * answer;
    }

    let touches = false;
    const hits: { side: number; up: number; flat: number; past: number; way: [number, number]; speed: number }[] = []; // the crags it is against
    for (const trap of race.near(this.s)) {
      const d = trap.def, past = trap.past(p);
      if (d.kind === 'ring' && w.ring !== trap && past >= 0 && past < w.on * DT * 1.5 + 0.1 && trap.off(p) < d.r + RING.spare) {
        w.ring = trap;
        trap.struck = race.time;
        const down = Math.max(0, Math.min(RING.most, (-f.fwd.y - RING.from) * RING.dive)), fast = cruise * (RING.fast + down);
        w.on = Math.max(w.on, Math.min(fast, w.on + RING.push + down * RING.more));
        this.flung = FLUNG - RING.last;
        this.events.push({ kind: 'ring', force: w.on / (cruise * RING.fast) });
      }
      if ((this.big || this.spared > 0) && (d.kind === 'slab' || d.kind === 'crag')) {
        if (past >= 0 && past < w.on * DT) trap.struck = race.time;
        continue;
      }
      if (d.kind === 'slab' && past > -RADIUS - (w.slip ? 1 : w.on * DT) && past < RADIUS) {
        if (!trap.covers(f.lat, f.height - here.mid, RADIUS) || this.saved(race, trap)) continue;
        const off = trap.wayOff(f.lat, f.height - here.mid, here.half, here.sky);
        // it lands on it, and off it slides by the nearest edge: never left standing there
        if (!w.slip) {
          this.shaken(race);
          this.prey = -1;
          this.charge = 0;
          this.spun = SPIN.time;
          trap.struck = race.time;
          this.events.push({ kind: 'hit', force: 0.8 });
        }
        touches = true;
        w.slip = FALL.least;
        w.on = 0;
        w.side = off.side * FALL.slide;
        w.up = off.up * FALL.slide;
        continue;
      }
      if (d.kind !== 'crag') continue;
      const by = trap.beside(f.lat, f.height - here.mid), flat = Math.hypot(by.side, by.up);
      if (d.wall) { // (a canyon's side: it turns you back in, never a knock nor a corner to be caught in)
        if (Math.hypot(flat, past) < by.r + RADIUS) w.side = -Math.sign(f.lat) * CRAG.back;
        continue;
      }
      if (Math.hypot(flat, past) > by.r + RADIUS || this.saved(race, trap)) continue;
      touches = true;
      if (!w.slip && w.stone.s === trap.s) w.slip = w.stone.back; // (rough as they are, it comes off them for a moment: still the same knock)
      else if (!w.slip) {
        w.slip = Math.max(CRAG.least, w.on * (here.flume ? FLUME.keep : CRAG.keep));
        w.stone = { s: trap.s, back: w.slip };
        this.spun = SPIN.time;
        this.shaken(race);
        this.prey = -1;
        this.charge = 0;
        this.events.push({ kind: 'hit', force: 0.8 });
      }
      // round it by the side it met it on (met dead centre, across it), or by the one way out
      const [a, b] = [d.spine[0], d.spine[d.spine.length - 1]], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y), side = flat > 0.01 ? by.side / flat : y / l, up = flat > 0.01 ? by.up / flat : -x / l;
      hits.push({ side, up, flat, past, way: d.way ?? [side, up], speed: d.way ? CRAG.out : CRAG.round });
    }
    if (hits.length) {
      // (between two of them, off both at once) and never into any
      const x = hits.reduce((n, h) => n + h.way[0], 0), y = hits.reduce((n, h) => n + h.way[1], 0), l = Math.hypot(x, y), [side, up] = l > 0.05 ? [x / l, y / l] : hits[0].way, speed = Math.max(...hits.map((h) => h.speed));
      w.side = side * speed;
      w.up = up * speed;
      for (const h of hits) if (h.past < 0) w.on = Math.min(w.on, Math.max(0, (speed * (side * h.side + up * h.up) * h.flat) / Math.max(0.1, -h.past)));
    }
    if (here.flume) {
      // (nor does a stone push it out through the wall)
      const high = f.height - here.mid, off = Math.hypot(f.lat, high) || 1, out = (w.side * f.lat + w.up * high) / off, most = Math.max(0, here.flume - RADIUS - off) * 20;
      if (out > most) (w.side -= ((out - most) * f.lat) / off), (w.up -= ((out - most) * high) / off);
    }
    if (w.slip && !touches) (w.on = w.slip), (w.slip = 0);

    v = this.arm(race, input, p, f.fwd, add(add(scale(f.fwd, w.on), f.right, w.side), f.up, w.up));
    if (input.jump && !this.jumpHeld && this.shaken(race)) this.events.push({ kind: 'free', force: 1 });
    this.jumpHeld = input.jump;
    Object.assign(w, parts(v));
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setLinvel(v, true);
    this.lastVel = v;
  }

  /** No floor: hanging by its hands from a rail, on along it by itself, its body swinging out of the bends; a jump takes it over to another. Never down: where a rail stops, it is knocked on to the nearest. */
  private hang(race: Race, input: Input, p: V3, f: Frame, v: V3): void {
    const { track, tuning: t } = race, x = this.s + dot(sub(p, track.samples[this.s].p), f.fwd);
    // (a giant hangs lower, but never under the floor it is coming to)
    const arm = HANG.arm + Math.min((this.size - 1) * RADIUS, this.wire ? Math.max(0, cableAt(track.cables[this.wire.n], x).up - HANG.arm - 2 * RADIUS) : 0);
    if (!this.wire) {
      this.shaken(race);
      this.grounded = this.puffed = this.afloat = false;
      this.plate = this.under = this.soar = this.flight = null;
      this.flat = this.tossed = this.slip = this.chain = this.swoops = 0;
      this.wire = { n: railsBy(track, x, this.lat, LEAPS.left)[0], on: Math.max(HIT_LEAST, dot(v, f.fwd)), swing: 0, spin: 0, t: 0, up: f.up, far: arm, hop: { lat: f.lat, up: f.height, t: 0, time: HANG.grabs, high: 0 } };
    } else {
      // what others did to it since its last step (gravity doesn't count)
      const bump = add(sub(v, this.lastVel), { x: 0, y: t.gravity * DT, z: 0 });
      this.wire.on = Math.max(HIT_LEAST, this.wire.on + dot(bump, f.fwd));
      this.wire.spin += dot(bump, f.right) / arm;
    }
    this.collider.setCollisionGroups(this.ghost ? GROUPS.giant : GROUPS.solid);
    const w = this.wire, rail = track.cables[w.n];
    this.hook = this.prey = this.aim = this.aimBall = -1;
    this.sweet = false;
    this.charge = 0;
    this.safe = Math.max(this.safe, 0.2); // (nobody holds on to anybody: their hands are taken)
    this.flat = Math.max(0, this.flat - DT);
    this.hitWait -= DT;
    this.flung += DT;
    this.rolled = 0;
    this.sinceJump += DT;
    this.jumpWant = input.jump && !this.jumpHeld ? 0 : this.jumpWant + DT;
    this.jumpHeld = input.jump;

    const top = t.topSpeed * this.pace * HANG.fast * (1 + (t.giantSpeed - 1) * this.big) * (input.throttle < 0 ? HANG.brake : 1);
    /** Over to rail `n`. */
    const go = (n: number, time: number, high: number) => {
      const at = locate(track.samples[this.s], p);
      w.n = n;
      w.hop = { lat: at.lat, up: at.height, t: 0, time, high };
      w.t = 0;
    };
    if (w.hop) {
      // (between two of them nothing takes it on: a jump gives no speed)
      this.airTime += DT;
      w.on *= Math.exp(-t.rollDrag * DT);
      if ((w.hop.t += DT) >= w.hop.time) (w.hop = null), (this.airTime = 0), this.events.push({ kind: 'rail', force: 1 });
    } else {
      this.airTime = 0;
      w.t += DT;
      if (rail.greens.some(([a, b]) => x >= a && x < b)) w.on = Math.max(w.on, Math.min(top * HANG.green, w.on + t.boost * DT));
      else if (w.on < top) w.on += Math.min(HANG.push * (this.flat > 0 ? CRUSH.accel : 1), (top - w.on) * HANG.ease) * DT;
      else w.on -= (w.on - top) * (input.throttle < 0 ? 1.5 : HANG.fade) * DT;
      const lands = x + w.on * LEAPS.time;
      if (this.jumpWant < JUMP_BUFFER && w.t > LEAPS.rest) {
        // to the side it steers to; with none there, off its own and back, or, about to stop, to the nearest
        const side = Math.abs(input.steer) > 0.25 ? Math.sign(input.steer) : 0, lat = cableAt(rail, x).lat, near = (way: number) => railsBy(track, lands, cableAt(rail, lands).lat, LEAPS.left, way).find((n) => n !== w.n && x > track.cables[n].s0 && Math.abs(cableAt(track.cables[n], x).lat - lat) < LEAPS.reach);
        const to = (side ? near(side) : undefined) ?? (rail.stops && rail.s1 - x < LEAPS.helps ? near(0) : undefined) ?? (rail.stops && rail.s1 - lands < LEAPS.left ? undefined : w.n);
        if (to !== undefined) {
          go(to, LEAPS.time, LEAPS.high);
          this.sinceJump = 0;
          this.jumpWant = 9;
          this.events.push({ kind: 'jump', force: 1 });
          if (this.gum > 0) this.peel(t, 1);
        }
      } else if (rail.stops && rail.s1 - x < w.on * DT * 2 + RADIUS) {
        // into the buffer: it knocks it off, slower, and over to the nearest (a giant, or a bubble, takes the knock and loses nothing)
        const to = railsBy(track, x + w.on * 0.5, cableAt(rail, rail.s1).lat, LEAPS.left).find((n) => n !== w.n) ?? railsBy(track, x, this.lat).find((n) => n !== w.n)!, spared = this.big > 0 || this.spared > 0 || this.saved(race, null);
        go(to, spared ? LEAPS.time : LEAPS.thrown, spared ? LEAPS.high : LEAPS.over);
        this.sinceJump = 9;
        this.events.push({ kind: 'stopped', force: spared ? 0 : 1 });
        if (!spared) (w.on = Math.max(HIT_LEAST, w.on * LEAPS.keep)), this.events.push({ kind: 'hit', force: 0.8 });
      }
    }

    // the swing: down is where the bend throws it, and it goes past it, and back
    const now = track.cables[w.n], out = scale(bendAt(track, now, x), -w.on * w.on), flat = norm(cross(f.fwd, { x: 0, y: 1, z: 0 })), rest = Math.max(-HANG.most, Math.min(HANG.most, Math.atan2(w.hop ? 0 : dot(out, flat), t.gravity) + input.steer * HANG.lean));
    w.spin += ((rest - w.swing) * HANG.draws - w.spin * HANG.dies) * DT;
    w.swing += w.spin * DT;
    if (Math.abs(w.swing) > HANG.most) (w.swing = Math.sign(w.swing) * HANG.most), (w.spin = 0);
    /** Where it hangs at metre `s`, `t` s into going over, swung so far. */
    const at = (s: number, late: number, swing: number) => {
      const up0 = cross(flat, f.fwd), hold = railAt(track, now, s), on = add(add(hold, up0, -Math.cos(swing) * arm), flat, Math.sin(swing) * arm);
      if (!w.hop) return { p: on, hold };
      const k = Math.min(1, (w.hop.t + late) / w.hop.time), e = k * k * (3 - 2 * k), from = between(track, s, w.hop.lat, w.hop.up);
      return { p: add(add(from, sub(on, from), e), up0, 4 * k * (1 - k) * w.hop.high), hold };
    };
    // (as far on along the course as takes it `on` m/s along its rail)
    const here = at(x, 0, w.swing), long = len(sub(railAt(track, now, x + 1), here.hold)) || 1, next = at(x + (w.on * DT) / long, DT, w.swing + w.spin * DT), off = sub(here.p, p);
    v = add(add(scale(sub(next.p, here.p), 1 / DT), off, HANG.firm), f.fwd, -dot(off, f.fwd) * HANG.firm);
    const to = sub(here.hold, p);
    w.far = len(to);
    w.up = w.hop ? norm(add(scale(f.up, 1), scale(to, 1 / w.far), 0.4)) : scale(to, 1 / w.far);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setLinvel(v, true);
    this.lastVel = v;
  }

  /** Down again after a long flight over the humps. */
  private landed(t: Tuning, f: Frame, v: V3, hump: number): V3 {
    this.swoops = hump > SWOOP.down ? Math.min(SWOOP.most, this.swoops + 1) : 0;
    if (!this.swoops) return v;
    this.events.push({ kind: 'swoop', force: this.swoops });
    this.flung = FLUNG - SWOOP.last;
    const more = this.swoops - 1, most = t.topSpeed * this.pace * (SWOOP.fast + SWOOP.faster * more);
    return add(v, f.fwd, Math.max(0, Math.min(SWOOP.push + SWOOP.more * more, most - dot(v, f.fwd))));
  }

  /** On a boost of a chain (`on`, -1 = none): one more, or the first again; and once past one it missed, the chain is gone. */
  private chained(track: Track, on: number): void {
    if (on >= 0 && on !== this.link) {
      this.chain = this.chain && on === this.link + 1 && track.links[on].n ? this.chain + 1 : 1;
      this.link = on;
      this.events.push({ kind: 'link', force: this.chain / track.links[on].of });
    } else if (this.chain) {
      const next = track.links[this.link + 1];
      if (this.s >= (next?.n ? next.s1 : track.links[this.link].s1 + CHAIN.last)) this.chain = 0;
    }
  }

  /** On a pipe: going round it, it would fly off, and as it opens its floor runs away from whoever is underneath. On a corkscrew one side
   * of the floor comes up and the other goes away, and it would throw you out to the walls. */
  private stuck(track: Track, p: V3, f: Frame, v: V3, jumped: boolean): V3 {
    const here = track.samples[this.s], round = dot(v, f.right), height = f.height - RADIUS, on = dot(v, f.fwd);
    v = add(v, f.up, (round * round * here.curl * DT) / (1 - f.height * here.curl)); // (in the air too: a jump is the same all the way round)
    const w = here.twist * on; // rad/s it turns
    if (here.clings) { // (cut in pieces, in the air too it all turns with the floor: a jump is the same off either side, whichever way it goes)
      const side = round - f.height * w, up = dot(v, f.up) + f.lat * w;
      v = add(add(v, f.right, (2 * up - f.lat * w) * w * DT), f.up, (-2 * side - f.height * w) * w * DT);
    } else if (here.twist && !here.helix) v = add(v, f.right, -f.lat * w ** 2 * DT);
    const runs = this.runs(track, p, f, v); // m/s the floor goes away from it
    if ((here.helix || (here.clings && !f.gap)) && height < 0) jumped = false; // (its floor isn't solid: nothing else would keep a jump from coming down through it)
    const most = (jumped ? (STUCK.high - height) * STUCK.jump : ((here.helix || here.clings ? STUCK.over : 0) - height) * STUCK.grip) - runs, rise = dot(v, f.up);
    const sunk = !!here.rounds && !f.gap && height < 0; // (lying on its side in a bend the floor comes round at it, and nothing solid turns it: bends.ts)
    return rise > most || ((here.twist || here.helix || sunk) && !jumped) ? add(v, f.up, most - rise) : v;
  }

  /** On a floor that winds, m/s it goes away from under it. */
  private runs(track: Track, p: V3, f: Frame, v: V3): number {
    const next = track.samples[Math.min(track.length - 1, this.s + 1)], on = dot(v, f.fwd);
    return (locate(next, add(add(p, f.fwd), f.right, on > 1 ? this.carry(track, p, f, v) / on : 0)).height - f.height) * on;
  }

  /** Whoever is holding it lets go; whether anyone was. */
  private shaken(race: Race): boolean {
    const held = race.balls.filter((b) => b.prey === this.slot);
    for (const b of held) (b.prey = -1), (b.charge = 0);
    return held.length > 0;
  }

  /** Whether an island of the river is between them: nobody holds on across it. */
  private parted(track: Track, b: Ball): boolean {
    return track.isles.length > 0 && Math.abs(b.s - this.s) < PREY.reach * 1.8 && armAt(track, this.s, this.lat).a !== armAt(track, this.s, b.lat).a;
  }

  /** The elastic arm: grabs on the press, pulls while held, flings on letting go. */
  private arm(race: Race, input: Input, p: V3, fwd: V3, v: V3): V3 {
    const { track, tuning: t } = race;
    this.aim = this.aimBall = -1;
    this.sweet = false;
    this.safe -= DT;
    const pressed = input.grab && !this.grabHeld;
    this.grabHeld = input.grab;
    if (this.hook < 0 && this.prey < 0) {
      let best = Infinity;
      track.hooks.forEach((h, i) => {
        const to = sub(h.p, p), d = len(to), ahead = dot(to, fwd) / d;
        if (h.trick && this.big) return;
        // the nearest that isn't behind, better straight ahead
        if (d > Math.min(t.armReach, h.reach) || ahead < -0.1) return;
        const score = d * (1.5 - ahead * 0.5);
        if (score < best) (best = score), (this.aim = i);
      });
      // a hook comes first; with none in reach, a rival
      if (this.aim < 0 && !this.slow && !this.gum) // (slowed, no rival waits for it)
        race.balls.forEach((b, i) => {
          if (b === this || !b.body.isEnabled() || b.safe > 0 || b.finished >= 0) return;
          if (track.samples[this.s].helix && b.lat < 0 !== this.lat < 0) return; // (nobody on the other track of a double helix)
          if (this.parted(track, b)) return;
          const to = sub(b.body.translation(), p), d = len(to);
          if (d < PREY.reach && d > 2 && dot(to, fwd) / d > 0.6 && d < best) (best = d), (this.aimBall = i);
        });
      if (!pressed || (this.aim < 0 && this.aimBall < 0)) return v;
      this.hook = this.aim;
      this.prey = this.aimBall;
      this.heldFor = this.charge = 0;
      this.rest = Infinity;
      this.events.push({ kind: 'grab', force: 1 });
      if (this.prey >= 0) race.balls[this.prey].events.push({ kind: 'grabbed', force: 1 });
      if (this.hook >= 0 && track.hooks[this.hook].trick) return this.tricked(track, p), v;
    }
    this.heldFor += DT;
    const way = norm(v);

    if (this.prey >= 0) {
      const b = race.balls[this.prey], to = sub(b.body.translation(), p), d = len(to);
      if (this.parted(track, b)) return (this.prey = -1), (this.charge = 0), (this.sweet = false), (b.safe = PREY.safe), v;
      const links = race.links(this.prey);
      this.charge += links * DT;
      if (this.charge > 0) return this.whip(race, input.grab, b, to, d, links, fwd, v);
      this.sweet = d < 5;
      if (!input.grab || this.heldFor > PREY.max || d > PREY.reach * 1.6 || dot(to, fwd) < 0 || b.finished >= 0) {
        this.prey = -1;
        b.safe = PREY.safe;
        return this.fling(t, way, fwd, this.sweet && !input.grab ? 0.8 : 0.4);
      }
      const pull = Math.min(1, Math.max(0, d - PREY.rest) / 4) * t.preyPull * DT;
      this.tugs(b, to, d, pull);
      return add(v, to, pull / d);
    }

    const h = track.hooks[this.hook], to = sub(h.p, p), d = len(to), past = -dot(to, way) / d;
    this.rest = Math.min(this.rest, d * t.armRest);
    if (h.to) return this.secret(track, h, input.grab, p, past, add(v, to, (Math.min(ARM_MAX, Math.max(0, d - this.rest) * t.armPull) * DT) / d));
    this.sweet = this.heldFor > 0.2 && this.s >= h.s + h.out;
    if (!input.grab || this.heldFor > GRAB_MAX || past > LET_GO || d > t.armReach * 1.6) {
      this.hook = -1;
      return this.fling(t, way, track.samples[Math.min(track.length - 1, this.s + 10)].fwd, this.sweet && !input.grab ? 1 : this.heldFor > 0.2 ? 0.4 : 0);
    }
    if (len(v) < t.topSpeed * 1.3) v = add(v, way, t.armSwing * DT);
    return add(v, to, (Math.min(ARM_MAX, Math.max(0, d - this.rest) * t.armPull) * DT) / d);
  }
  /** What whoever it holds feels of its pull. */
  private tugs(b: Ball, to: V3, d: number, pull: number): void {
    b.body.setLinvel(add(b.body.linvel(), to, (-pull * (this.afloat && b.afloat ? PREY.afloat : b.rug >= 0 ? PREY.rug : PREY.back)) / d), true);
    if (b.rug >= 0) b.body.setLinvel(add(b.body.linvel(), b.frame.right, (-pull * PREY.aside * dot(to, b.frame.right)) / d), true);
  }
  /** A friend's, holding `b`: its pull on it, felt here. false = too far for that, as seen from here. */
  tows(t: Tuning, b: Ball): boolean {
    const to = sub(b.body.translation(), this.body.translation()), d = Math.max(0.01, len(to));
    if (d > PREY.reach * 1.8) return false;
    this.tugs(b, to, d, Math.min(1, Math.max(0, d - (this.charge > 0 ? WHIP.rest : PREY.rest)) / 4) * t.preyPull * DT);
    return true;
  }
  /** It has just got loose: s nobody can grab it. */
  loose(): void {
    this.safe = PREY.safe;
  }
  /** The tail of a chain: swings wide in the bends, gaining speed, until it lets go. */
  private whip(race: Race, held: boolean, b: Ball, to: V3, d: number, links: number, fwd: V3, v: V3): V3 {
    const { track, tuning: t } = race, { right } = this.frame, on = track.samples[Math.min(track.length - 1, this.s + 10)].fwd;
    const bend = dot(on, right), late = this.heldFor > WHIP.max;
    this.sweet = this.charge > WHIP.ready;
    if (!held || late || d > PREY.reach * 1.8 || dot(to, fwd) < -5 || b.finished >= 0) {
      const good = this.sweet, force = good ? Math.min(WHIP.most, 0.8 + this.charge * WHIP.gain) : 0.4;
      this.prey = -1;
      this.charge = 0;
      b.safe = PREY.safe;
      if (late) {
        this.sweet = false;
        this.events.push({ kind: 'hit', force: 0.6 });
        return add(scale(v, WHIP.keep), right, -(Math.sign(bend) || 1) * WHIP.aside);
      }
      if (good) this.events.push({ kind: 'whip', force });
      return this.fling(t, norm(v), on, force, WHIP.top);
    }
    const pull = Math.min(1, Math.max(0, d - WHIP.rest) / 4) * t.preyPull * DT, near = scale(to, 1 / d);
    b.body.setLinvel(add(b.body.linvel(), near, -pull * PREY.back), true);
    v = add(v, near, pull);
    if (links && len(v) < t.topSpeed * 1.3) v = add(v, fwd, WHIP.swing * DT);
    // never into the one ahead: a rope's length behind
    const closing = dot(sub(v, b.body.linvel()), near);
    if (d < WHIP.rest && closing > 0) v = add(v, near, -closing * (1 - Math.exp(-8 * DT)));
    return add(v, right, -Math.max(-1, Math.min(1, bend * 6)) * WHIP.out * DT);
  }
  /** Let go in time (force > 0.5) it shoots down the course; otherwise wherever it was going. */
  private fling(t: Tuning, way: V3, fwd: V3, force: number, top = FLING_TOP): V3 {
    const v = this.lastVel, good = force > 0.5;
    this.sweet = false;
    if (good) this.flung = 0;
    this.events.push({ kind: 'fling', force });
    const extra = Math.min(t.armFling * force, Math.max(0, t.topSpeed * top - len(v)));
    return add(good ? scale(norm(add(way, fwd, 1.5)), len(v)) : v, good ? fwd : way, extra);
  }

  /** Whether its bubble took the knock for it. */
  private knocks(race: Race, traps: Trap[], p: V3, up: V3, push: (n: V3, k: number, up: number, post: boolean, back?: number) => void): boolean {
    const { time, world, tuning: t } = race;
    this.hitWait -= DT;
    if (this.hitWait > 0 || this.ghost) return false;
    for (const trap of traps) {
      if (Math.abs(trap.s - this.s) > 14 + (trap.def.kind === 'hand' ? trap.span : 0) || trap.def.kind === 'roller' || trap.def.kind === 'boulder') continue;
      for (const c of trap.colliders) {
        let at: V3 | null = null;
        world.contactPair(this.collider, c, (m) => {
          if (m.numSolverContacts() > 0) at = m.solverContactPoint(0);
        });
        if (!at) continue;
        let n = sub(p, at);
        n = add(n, up, -dot(n, up)); // away along the floor; the lift is its own knob
        if (len(n) < 0.05) continue; // riding on top of it
        if (this.saved(race, trap)) return true;
        if (trap.def.kind === 'hammer') {
          push(scale(this.frame.right, trap.swings(time)), SMASH.side, SMASH.up, false);
          this.flat = SMASH.flat;
          this.tossed = SMASH.time;
        } else if (trap.def.kind === 'key' || (trap.def.kind === 'slider' && trap.def.half)) push(norm(n), t.hit * BOARD.side, BOARD.up, false, BOARD.back);
        else push(norm(n), trap.post ? t.pinHit : t.hit, trap.post ? 0.5 : t.hitUp, trap.post);
        if (trap.def.kind === 'rock') (this.spun = SPIN.time), (this.dazed = trap.def.daze ?? 0), this.dazed && (this.slip = Math.max(0, dot(this.lastVel, this.frame.fwd)) * SPIN.keep);
        this.hitWait = trap.post ? POST_PAUSE : trap.def.kind === 'hammer' && trap.def.big ? GIANT_PAUSE : HIT_PAUSE;
        this.events.push({ kind: 'hit', force: trap.post ? 0.4 : 1 });
        return false;
      }
    }
    return false;
  }

  /** Fans blow on it, rollers drag it aside with them, boulders squash it, poppers throw it up, shut doors throw it back;
   * presses flatten it, sweepers knock it back, cannons take it in. */
  private carried(race: Race, f: Frame, v: V3): V3 {
    this.rolling += DT;
    this.popped += DT;
    this.leafed += DT;
    this.runOver += DT;
    this.wooled += DT;
    this.blown += DT;
    this.windy = false;
    for (const trap of race.near(this.s)) {
      const d = trap.def, ahead = Math.abs(trap.s - this.s);
      if (d.kind === 'capsule') {
        if (this.armed || ahead > 3 || this.height > CAPSULE.high || Math.abs(this.lat - trap.lat) > CAPSULE.wide || Math.abs(trap.past(this.body.translation())) > CAPSULE.size / 2 + RADIUS) continue;
        this.power = race.deals(this, this.dealt++);
        trap.struck = race.time;
        this.events.push({ kind: 'capsule', force: 1 });
        continue;
      }
      if (this.big && d.kind !== 'gate' && d.kind !== 'paint' && d.kind !== 'cannon' && !(d.kind === 'fan' && d.onto)) {
        v = this.through(race, trap, f, v);
        continue;
      }
      // (just saved by its bubble: through what burst it, and whatever comes with it; the wind and the arrows take it as anyone)
      if (this.spared > 0 && d.kind !== 'gate' && d.kind !== 'paint' && d.kind !== 'cannon' && d.kind !== 'fan' && d.kind !== 'cloud' && d.kind !== 'arrows') {
        if (d.kind !== 'door') v = this.through(race, trap, f, v);
        continue;
      }
      if ((d.kind === 'roller' || d.kind === 'boulder') && ahead < (d.kind === 'roller' ? d.hh : 0) + d.r + RADIUS + 1) {
        const log = trap.rolled(race.time), goes = log.v / this.rate, x = across(f, this.lat - log.lat);
        const away = d.kind === 'roller' ? Math.hypot(x, this.height + RADIUS - d.r, Math.max(0, ahead - d.hh)) : len(sub(this.body.translation(), trap.pose(race.time).p));
        if (away > d.r + RADIUS + 0.12 || this.saved(race, trap)) continue;
        const side = Math.sign(x) || 1, along = dot(this.lastVel, f.fwd), first = this.rolling > 0.4, rock = d.kind === 'boulder', { keep, least } = rock ? CRUSH : ROLL;
        this.rolling = 0;
        if (first) this.events.push({ kind: 'hit', force: rock ? 0.9 : 0.6 });
        this.flat = rock ? CRUSH.time : ROLL.flat;
        const on = Math.max(least, first ? along * keep : Math.min(along, dot(v, f.fwd)));
        v = add(add(scale(f.fwd, on), f.right, side * (Math.max(0, goes * side) + (rock ? CRUSH.side : goes * side > 0 ? ROLL.side : ROLL.off))), f.up, Math.min(3, dot(v, f.up)));
      }
      if (d.kind === 'cloud' && ahead < d.len / 2 && this.height > GUST.over) {
        const { blows } = trap.breath(race.time);
        if (blows) {
          if (this.blown > 0.3) this.events.push({ kind: 'gust', force: d.side });
          this.blown = 0;
          this.windy = true;
          v = add(v, f.right, d.side * GUST.force * blows * (this.grounded ? 1 : GUST.air) * DT);
        }
      }
      if (d.kind === 'fan' && d.wall) {
        if (ahead > d.len / 2 || this.bouncing || (d.wall.shot && this.s < trap.s)) continue; // (until its shot, the wall before is another's)
        const { lat, shot } = d.wall, on = Math.sign(lat), high = this.lat * on, bend = race.track.samples[this.s].curl;
        this.windy = true;
        if (shot && high < lat * on * -WIND.shoots) {
          this.thrown(race.track, this.body.translation(), { s: trap.s + shot.range, time: shot.time, high: -shot.sags }, lat, shot.speed);
          this.events.push({ kind: 'gust', force: on });
          return v;
        }
        // up the wall, all your weight on it, and pressed to it
        const lacks = Math.max(-WIND.most, Math.min(WIND.most, (lat * on - high) * WIND.climbs));
        v = add(add(v, f.right, on * (lacks + (high > 0 ? race.tuning.gravity * Math.sin(high * bend) : 0)) * DT), f.up, -WIND.press * DT);
        continue;
      }
      if (d.kind === 'fan' && this.height < WIND.high) {
        const past = this.s - trap.s;
        if (!d.up && ahead < d.len / 2) {
          this.windy = true;
          v = add(v, f.right, -Math.sign(trap.lat) * d.force * (this.grounded ? 1 : WIND.air) * DT);
        }
        if (d.onto) {
          if (this.lofted || ahead > d.r || Math.abs(this.lat - trap.lat) > d.r + RADIUS) continue;
          this.lofted = { up: d.onto, t: 0, down: 0 };
          this.hook = this.prey = -1;
          this.events.push({ kind: 'loft', force: 1 });
          v = add(v, f.up, Math.sqrt(2 * race.tuning.gravity * (d.onto + LOFT.over - this.height)) - dot(v, f.up));
          continue;
        }
        if (d.up && ahead < d.r && Math.abs(across(f, this.lat - trap.lat)) < d.r) {
          this.windy = true;
          this.popped = 0; // (free of MOST_UP, as off a popper)
          v = add(v, f.up, Math.max(0, WIND.lift - dot(v, f.up)) * (1 - Math.exp(-d.force * DT)));
        }
        if (d.up && !this.grounded && past > 0 && past < WIND.reach && this.popped < 1.5) {
          this.windy = true;
          this.flung = 0;
          v = add(add(v, f.fwd, WIND.on * DT), f.up, Math.max(0, -WIND.sink - dot(v, f.up)) * (1 - Math.exp(-9 * DT)));
        }
      }
      const spring = ahead < 6 && this.popped > POP.time ? trap.springs(this.body.translation()) : null;
      if (spring !== null && !this.saved(race, trap)) {
        this.popped = 0;
        trap.struck = race.time;
        this.events.push({ kind: 'hit', force: 0.8 });
        v = add(add(scale(f.fwd, Math.max(SPRING.on, dot(v, f.fwd) * SPRING.keep)), f.right, spring * SPRING.side), f.up, SPRING.up);
      }
      const arrow = d.kind === 'arrows' && this.height < ARROW.high ? trap.arrow(this.body.translation()) : null;
      if (arrow) {
        // along its arrow, and to the middle of its tile across it
        const on = arrow.on ? (arrow.on > 0 ? ARROW.on : -ARROW.back) : -arrow.offOn * 5, side = arrow.side ? arrow.side * ARROW.side : -arrow.offSide * 5, k = 1 - Math.exp(-ARROW.grip * DT);
        v = add(add(v, f.fwd, (on - dot(v, f.fwd)) * k), f.right, (side - dot(v, f.right)) * k);
      }
      if (this.slammed?.trap === trap && this.slammed.again && trap.past(this.body.translation()) < 0) v = add(v, f.right, Math.max(-SLAM.side, Math.min(SLAM.side, trap.gapFrom(this.body.translation()) * SLAM.leads)) - dot(v, f.right));
      const blade = ahead < 3 && trap.blocks(this.body.translation());
      if (blade || (d.kind === 'door' && ahead < 3 && this.height < d.tall && Math.abs(this.lat - trap.lat) <= d.half && trap.shut(race.time, this.lat - trap.lat))) {
        const past = trap.past(this.body.translation());
        if (past < -RADIUS - 0.6 || past > 0 || dot(v, f.fwd) <= 0 || this.saved(race, trap)) continue;
        this.hook = this.prey = -1;
        this.charge = 0;
        trap.struck = race.time;
        this.events.push({ kind: 'hit', force: 1 });
        const back = Math.max(SLAM.least, Math.min(SLAM.most, ((blade ? 0 : trap.opensIn(race.time) * this.rate) + 0.1 - SLAM.t0) / SLAM.t1));
        const slips = d.kind === 'blades' && d.slips ? trap.gapFrom(this.body.translation()) * SLAM.slips : null;
        if (slips !== null) this.slammed = { trap, again: this.slammed?.trap === trap };
        v = add(add(scale(f.fwd, -back), f.right, slips ?? dot(v, f.right) * 0.5), f.up, SLAM.up);
      }
      const leaf = d.kind === 'sweeper' && this.height < LEAF.tall ? trap.leaf(this.lat, trap.past(this.body.translation()), race.time) : null;
      if (leaf) {
        const n = add(scale(f.right, leaf.side), f.fwd, leaf.on), into = leaf.v / this.rate - dot(v, n), first = this.leafed > 0.3 && into > 6;
        if (first && this.saved(race, trap)) continue;
        if (first && (this.leaves = this.leafed < LEAFED.row ? this.leaves + 1 : 1) >= LEAFED.most && d.kind === 'sweeper') {
          this.leaves = 0;
          this.caught(race);
          this.thrown(race.track, this.body.translation(), { s: Math.min(race.track.finish - 1, trap.s + Math.ceil(d.arm) + LEAFED.past), time: LEAFED.time, high: LEAFED.high }, this.lat * 0.5, LEAFED.speed);
          return v;
        }
        if (into > -LEAFED.off) v = add(first ? add(v, sub(v, add(scale(n, dot(v, n)), f.up, dot(v, f.up))), LEAFED.keep - 1) : v, n, into + (first ? LEAFED.knock : LEAFED.off));
        if (first) {
          v = add(v, f.up, Math.max(0, LEAFED.up - dot(v, f.up)));
          this.hook = this.prey = -1;
          this.charge = 0;
          this.events.push({ kind: 'hit', force: 1 });
        }
        this.leafed = 0;
      }
      if (d.kind === 'gate' && this.soar?.from !== trap) {
        const p = this.body.translation(), past = trap.past(p);
        if (past >= 0 && past < dot(v, f.fwd) * DT * 1.5 + 0.1 && trap.through(p)) v = this.soaring(race, trap, f, p, v);
      }
      if (d.kind === 'paint' && ahead < 3 && this.height < d.high && Math.abs(this.lat - trap.lat) < d.half) {
        const past = trap.past(this.body.translation());
        if (past >= 0 && past < dot(v, f.fwd) * DT * 1.5 + 0.1 && this.color !== d.color) {
          this.color = d.color;
          trap.struck = race.time;
          this.events.push({ kind: 'paint', force: d.color });
        }
      }
      if (d.kind === 'press' && ahead < d.hz + 3) v = this.pressed(race, trap, f, v);
      if (d.kind === 'traffic' && ahead < d.hz + 3 && this.runOver > RUN_OVER.safe && trap.runsOver(this.lat, this.height + RADIUS, trap.past(this.body.translation()), race.time) && !this.saved(race, trap)) {
        this.runOver = 0;
        this.shaken(race);
        this.hook = this.prey = -1;
        this.charge = 0;
        this.flat = RUN_OVER.flat;
        this.tossed = RUN_OVER.time;
        this.events.push({ kind: 'hit', force: 1 });
        v = add(add(scale(f.fwd, Math.max(RUN_OVER.least, dot(v, f.fwd) * RUN_OVER.keep)), f.right, d.speed / this.rate + Math.sign(d.speed) * RUN_OVER.side), f.up, RUN_OVER.up);
      }
      if (d.kind === 'herd' && ahead < d.hz + 3) v = this.woolly(race, trap, d.speed, f, v);
      if (d.kind === 'cannon' && !d.up && (d.great ? trap.s - this.s < d.r && this.height < 14 : ahead < d.r && this.height < 2.5 && Math.hypot(trap.past(this.body.translation()), this.lat - trap.lat) < d.r)) {
        this.loads(race, trap);
        return v;
      }
      if (d.kind === 'popper' && ahead < d.half + 1 && Math.abs(across(f, this.lat - trap.lat)) < d.half + 0.2 && this.popped > POP.time) {
        const plate = trap.popped(race.time);
        if (!plate.throws || this.height > plate.high + 0.3 || this.height < plate.high - POP.under || this.saved(race, trap)) continue;
        this.popped = 0;
        const p = this.body.translation(), under = plate.high - this.height;
        if (under > 0) this.body.setTranslation(add(p, f.up, under), true); // onto the plate, never inside it
        this.events.push({ kind: 'hit', force: 0.7 });
        v = add(add(scale(f.fwd, dot(v, f.fwd) * POP.keep), f.right, dot(v, f.right)), f.up, POP.up);
      }
    }
    return v;
  }

  /** Among sheep: in the air, off the back of whichever it touches; on the floor, off the side of the one it runs into, slower but always faster than them; and one that catches up with it only nudges it on. */
  private woolly(race: Race, trap: Trap, speed: number, f: Frame, v: V3): V3 {
    const p = this.body.translation(), pace = speed / this.rate, high = !this.grounded && this.height > WOOL.over, falls = dot(v, f.up) < 0;
    for (const x of trap.woolly(p, this.s, RADIUS + (high && falls ? WOOL.reach : 0), race.time)) {
      const to = sub(p, trap.wool(x)), way = Math.sign(dot(to, f.right)) || (this.berth % 2 ? 1 : -1), on = dot(v, f.fwd), side = dot(v, f.right) * way;
      if (high) {
        if (dot(v, f.up) > WOOL.hop * 0.7) return v; // (just off one)
        trap.knock(x, race.time);
        this.events.push({ kind: 'land', force: 9 });
        return add(v, f.up, WOOL.hop - dot(v, f.up));
      }
      if (-dot(sub(v, add(scale(f.fwd, pace), f.right, x.side / this.rate)), to) <= 0) continue;
      if (on < pace || this.wooled < WOOL.again) {
        v = add(add(v, f.fwd, dot(to, f.fwd) > 0 ? Math.max(0, pace - on) : 0), f.right, way * Math.max(0, WOOL.off - side));
        continue;
      }
      if (this.saved(race, trap)) return v;
      this.wooled = 0;
      trap.knock(x, race.time);
      this.shaken(race);
      this.hook = this.prey = -1;
      this.charge = 0;
      this.flat = WOOL.flat;
      this.events.push({ kind: 'hit', force: 0.6 });
      v = add(add(scale(f.fwd, Math.min(on, Math.max(pace + WOOL.faster, on * WOOL.keep))), f.right, way * Math.max(WOOL.side, side)), f.up, Math.max(WOOL.up, dot(v, f.up)));
    }
    return v;
  }

  /** A giant from now on. */
  grow(race: Race): void {
    this.giant = race.tuning.giantTime;
    this.ghost = true;
    this.flat = this.tossed = this.spun = this.slip = this.hitWait = 0;
    this.under = null;
    this.shaken(race);
    this.events.push({ kind: 'grow', force: 1 });
  }
  /** Holding a power, or using one: no capsule for it. */
  get armed(): boolean {
    return !!this.power || this.giant > 0 || this.turbo > 0 || this.bubble > 0 || this.fuse > 0;
  }
  /** Something is about to hit it: whether its bubble takes it instead, and bursts. From then on, and until it is clear of it, it goes through. */
  private saved(race: Race, by: Trap | null): boolean {
    if (this.bubble <= 0) return false;
    this.bubble = 0;
    this.spared = race.tuning.bubbleSpare;
    this.burstBy = by;
    this.sparedFor = 0;
    this.ghost = true;
    if (by) by.struck = race.time;
    this.events.push({ kind: 'burst', force: 1 });
    return true;
  }
  /** Whether it is still by what burst its bubble (the floor of waves goes on and on, and so do the sheep: not those). */
  private stillBy({ def: d, s, span }: Trap): boolean {
    const long = d.kind === 'wave' || d.kind === 'herd' ? -9 : d.kind === 'roller' ? d.hh + d.r : d.kind === 'boulder' || d.kind === 'mushroom' || d.kind === 'salvo' ? d.r : d.kind === 'popper' ? d.half : span;
    return this.sparedFor < BUBBLE.most && Math.abs(this.s - s) < long + BUBBLE.clear;
  }
  /** Using its power, growing and shrinking back. */
  private swell(race: Race, input: Input): void {
    const t = race.tuning, busy = !!(this.bouncing || this.whirl || this.loaded);
    this.mown += DT;
    // (flying, in the water, thrown, in a cannon, on its way up to a carpet: nothing to push against)
    this.waits = busy || !!this.flight || !!race.track.samples[this.s].hung || !!race.track.samples[this.s].sky || this.afloat || race.track.samples[this.s].deep > SHALLOW || !!this.soar || this.leaping || (!!this.lofted && this.rug < 0);
    if (this.finished >= 0) this.turbo = 0;
    if (this.turbo > 0 && !this.waits && (this.turbo -= DT) <= 0) (this.turbo = 0), this.events.push({ kind: 'spent', force: 1 });
    if (this.bubble > 0 && (this.bubble -= DT) <= 0) (this.bubble = 0), this.events.push({ kind: 'spent', force: 0.4 });
    this.unblasted -= DT;
    if (this.finished >= 0) this.fuse = 0;
    // (thrown, or in a cannon, it waits)
    if (this.fuse > 0 && !busy && (this.fuse -= DT) <= 0) (this.fuse = 0), race.blasts.push(new Blast(this)), this.events.push({ kind: 'boom', force: 1 });
    if (this.spared > 0) {
      this.sparedFor += DT;
      this.spared -= DT;
      if (this.spared <= 0) this.spared = this.burstBy && this.stillBy(this.burstBy) ? DT : 0;
    }
    this.wasTight = this.tight.side;
    this.tight = { side: 1, up: this.ducks(race) };
    const wants = input.use && !this.useHeld && this.finished < 0;
    if (wants && this.power === 'turbo') {
      if (this.waits) this.events.push({ kind: 'nope', force: 1 });
      else (this.power = null), (this.turbo = t.turboTime), this.events.push({ kind: 'turbo', force: 1 });
      this.useHeld = true;
    } else if (!busy) {
      if (wants && this.power) {
        if (this.power === 'giant') (this.power = null), this.grow(race);
        else if (this.power === 'bubble') {
          this.power = null;
          this.bubble = t.bubbleTime;
          this.events.push({ kind: 'bubble', force: 1 });
          if (this.shaken(race)) this.events.push({ kind: 'free', force: 1 }); // (it pushes off whoever had it)
        }
        else if (this.power === 'clock' && race.slowed(this).length) (this.power = null), this.events.push({ kind: 'clock', force: race.clocks(this) });
        else if (this.power === 'gum' && race.within(this)) (this.power = null), this.events.push({ kind: 'gum', force: race.gums(this) });
        else if (this.power === 'bomb') {
          this.power = null;
          this.fuse = t.bombWarn;
          this.events.push({ kind: 'lit', force: 1 });
          Blast.fizzes(race, this);
        }
        else if (this.power === 'soap' && race.soaps(this)) (this.power = null), this.events.push({ kind: 'soap', force: 1 });
        else if (this.power === 'bouncer' && race.throws(this)) (this.power = null), this.events.push({ kind: 'throw', force: 1 });
        else this.events.push({ kind: 'nope', force: 1 }); // (no floor for the ball or the soap, or nobody for the clock or the gum: it keeps it)
      }
      this.useHeld = input.use;
    } else if (!input.use) this.useHeld = false;
    // (in a cannon it shrinks to fit, its time waits, and it grows back as it flies)
    if (!this.loaded && this.giant > 0 && (this.giant -= DT) <= 0) (this.giant = 0), this.events.push({ kind: 'shrink', force: 1 });
    this.grows(t);
    if (this.big || this.bubble > 0 || this.slow > 0 || this.gum > 0) this.safe = Math.max(this.safe, 0.2); // (nobody holds on to it)
    if (!this.big && this.ghost && !busy) this.ghost = this.spared > 0 || this.amid(race);
  }
  /** Bigger, or back to its size, a step more. */
  grows(t: Tuning): void {
    this.big = this.giant > 0 && !this.loaded ? Math.min(1, this.big + DT / (this.bouncing ? GIANT.fills : GIANT.grow)) : Math.max(0, this.big - DT / (this.loaded ? GIANT.packs : GIANT.shrink));
    this.size = 1 + (t.giantSize - 1) * this.big * this.big * (3 - 2 * this.big);
  }
  /** Giant: how tall it can be, as a share of itself, under the arch of a checkpoint. */
  private ducks(race: Race): number {
    if (!this.big || this.flight || this.wire || this.height > GIANT.clears) return 1;
    const { sections } = race.track, r = RADIUS * this.size, early = r + len(this.lastVel) * 0.1;
    if (![this.checkpoint, this.checkpoint + 1].some((i) => i && sections[i] && this.s > sections[i].s - early && this.s < sections[i].s + r * 0.5)) return 1;
    return Math.max(GIANT.thin, Math.min(1, 1 + (GIANT.ducks - 1) * this.big, (GIANT.clears - this.height) / (2 * r)));
  }
  /** Whether it is inside a trap or another ball: solid again there, it would be shot out. */
  private amid(race: Race): boolean {
    const p = this.body.translation(), near = (q: { point: V3; isInside: boolean } | null) => !!q && (q.isInside || len(sub(q.point, p)) < RADIUS + 0.05);
    return race.near(this.s).some((x) => Math.abs(x.s - this.s) < 14 + (x.def.kind === 'hand' ? x.span : 0) && x.colliders.some((c) => near(c.projectPoint(p, true)))) || race.balls.some((b) => b !== this && b.body.isEnabled() && len(sub(b.body.translation(), p)) < 2 * RADIUS);
  }
  /** Giant: the walls keep all of it in, over a gap too. */
  private within(f: Frame, here: Track['samples'][number], v: V3): V3 {
    const r = RADIUS * this.size * this.wasTight, out = Math.sign(this.lat) || 1, room = Math.max(0, f.half - r), keep = (past: number, way: number) => {
      const away = dot(v, f.right) * way;
      if (past > 0 && away > -past * GIANT.wall) v = add(v, f.right, -way * (away + past * GIANT.wall));
    };
    if (!f.closed) keep(Math.abs(this.lat) - room, out);
    if (here.inner) keep(Math.min(here.inner + r, (here.inner + f.half) / 2) - Math.abs(this.lat), -out);
    return v;
  }
  /** Giant: no trap does anything to it. Through doors, past logs and boulders and under presses it squeezes as jelly; the rest it simply rolls over. */
  private through(race: Race, trap: Trap, f: Frame, v: V3): V3 {
    const d = trap.def, p = this.body.translation(), r = RADIUS * this.size, past = trap.past(p), off = across(f, this.lat - trap.lat);
    const toward = (lat: number) => (v = add(v, f.right, ((lat - this.lat) * GIANT.turn - dot(v, f.right)) * (1 - Math.exp(-GIANT.turn * 2 * DT))));
    if (d.kind === 'door') {
      // by the nearest of its row, pushing its leaves apart
      if (past < -GIANT.finds || past > r || race.near(this.s).some((x) => x.s === trap.s && x.def.kind === 'door' && Math.abs(x.lat - this.lat) < Math.abs(off))) return v;
      toward(trap.lat);
      if (past > -r - 0.5) this.tight.side = Math.max(GIANT.thin, Math.min(1, Math.max(GIANT.gap, trap.opened(race.time) * d.half) / r));
    }
    if (d.kind === 'press' && Math.abs(past) < d.hz + r * 0.6 && Math.abs(off) < d.half + r * 0.6) this.tight.up = Math.min(this.tight.up, Math.max(GIANT.low, Math.min(1, trap.pressed(race.time).gap / (2 * r))));
    if (d.kind === 'roller' || d.kind === 'boulder') {
      const long = (d.kind === 'roller' ? d.hh : 0) + d.r;
      if (past < -long - GIANT.finds || past > long + r * 0.5) return v;
      // by whichever side has room by the time it gets there; once beside it, by the one it is on
      const far = Math.max(0, -past - long - r), log = trap.rolled(race.time + far / Math.max(20, dot(v, f.fwd))).lat, side = far ? (log > 0 ? -1 : 1) : Math.sign(this.lat - log) || 1;
      const edge = f.half - r * GIANT.thin, to = Math.max(-edge, Math.min(edge, log + side * (d.r + r)));
      if ((to - this.lat) * side > 0) toward(to);
      if (!far) this.tight.side = Math.max(GIANT.thin, Math.min(1, (Math.abs(this.lat - log) - d.r) / r));
    }
    if (d.kind === 'herd') for (const x of trap.woolly(add(p, f.up, r - RADIUS), this.s, r, race.time)) {
      if (trap.hit(x, race.time) > 0.5) this.events.push({ kind: 'plough', force: 0.5 });
      trap.knock(x, race.time);
    }
    if (d.kind === 'traffic' && Math.abs(past) < d.hz + r * 0.7 && this.height < 2 * d.r) {
      // what comes at it from the side presses it thin; what goes over it, flat; and on it rolls, as fast
      const room = Math.min(...trap.crossing(race.time).map((x) => (Math.abs(this.lat - x.lat) - d.r) / r)), under = Math.max(0, Math.min(1, (GIANT.thin - room) / (GIANT.thin + 0.2)));
      this.tight.side = Math.min(this.tight.side, under ? GIANT.thin + (1 - GIANT.thin) * under : Math.min(1, room));
      this.tight.up = Math.min(this.tight.up, 1 + (GIANT.rolled - 1) * under);
    }
    const wide = d.kind === 'mushroom' || d.kind === 'pin' || d.kind === 'rock' ? d.r : d.kind === 'spinner' || d.kind === 'sweeper' ? d.arm : d.kind === 'press' || d.kind === 'door' || d.kind === 'popper' ? d.half : d.kind === 'key' ? (trap.pushed(race.time).high > 0.3 ? d.half : -99) : d.kind === 'slider' ? d.half ?? 2 : d.kind === 'hammer' ? 2 * (d.big ?? 1) : d.kind === 'blades' ? 99 : -99;
    if (past >= -r && past < dot(v, f.fwd) * DT - r && Math.abs(off) < wide + r * 0.8) {
      trap.struck = race.time;
      this.events.push({ kind: 'plough', force: 1 });
    }
    return v;
  }
  /** Up in the air by a jump of its own, and not thrown there. */
  get hopped(): boolean {
    return !this.grounded && this.sinceJump <= this.airTime + COYOTE;
  }
  /** With no floor under it, flying or hanging: a giant grows all round its middle. */
  get floats(): boolean {
    return !!this.flight || !!this.wire;
  }
  /** Whether a giant, a bouncing ball or a bomb can flatten it now. */
  get flattens(): boolean {
    return !this.big && this.spared <= 0 && this.mown >= GIANT.again && this.body.isEnabled() && this.finished < 0 && !this.bouncing && !this.whirl && !this.loaded;
  }
  /** Flat under something huge, and off to that side at `push` m/s, but on it goes, with `keep` of its speed; false = its bubble took it. */
  flatten(race: Race, fwd: V3, right: V3, side: number, push = GIANT.side, keep = GIANT.keep): boolean {
    if (this.saved(race, null)) return (this.mown = -BUBBLE.again), false;
    const v = this.body.linvel(), { up } = this.frame;
    this.mown = 0;
    this.flat = GIANT.flat;
    this.shaken(race);
    this.hook = this.prey = -1;
    this.charge = 0;
    if (this.flight) this.spun = SPIN.time;
    this.events.push({ kind: 'hit', force: 1 });
    this.body.setLinvel(add(add(scale(fwd, Math.max(GIANT.least, dot(v, fwd) * keep)), right, side * push), up, Math.min(0, dot(v, up))), true);
    return true;
  }
  /** Into a ball of the ramparts' cannons: buried there, it throws you back and toward the open side; grazed, you go round it; falling on you, flat. A giant presses it into the floor. */
  shelled(race: Race): void {
    const r = RADIUS * this.size, middle = add(this.body.translation(), this.frame.up, r - RADIUS), { fwd, right, up } = this.frame, speed = this.body.linvel();
    if ((this.bumped += DT) < BUMP.helps && this.grounded && dot(speed, fwd) < BUMP.upTo) this.body.setLinvel(add(speed, fwd, BUMP.push * DT), true);
    for (const trap of race.near(this.s)) {
      const d = trap.def;
      if (d.kind !== 'salvo' || Math.abs(trap.s - this.s) > d.r + r + 2) continue;
      for (const x of trap.about(race.time)) {
        if (trap.over(x, race.time)) continue;
        const to = sub(middle, trap.shell(x)), far = len(to);
        if (far > d.r + r) continue;
        if (this.big || (this.spared > 0 && x.since >= 0)) {
          trap.press(x, race.time);
          this.events.push({ kind: 'plough', force: 1 });
        } else if (x.since < 0) {
          if (this.flattens) this.flatten(race, fwd, right, Math.sign(dot(to, right)) || (this.berth % 2 ? 1 : -1));
        } else if (this.mown > 0.5) {
          const n = scale(to, 1 / Math.max(0.01, far)), v = this.body.linvel(), into = -dot(v, n);
          if (into <= 0) continue;
          const open = trap.open(this.lat, this.frame.half, race.time), aside = Math.max(-BUMP.side, Math.min(BUMP.side, (open - this.lat) / BUMP.clear));
          if (-dot(n, fwd) < BUMP.front || dot(v, fwd) < 12) {
            const off = add(v, n, into);
            this.body.setLinvel(-dot(n, fwd) < BUMP.front ? off : add(off, right, aside - dot(off, right)), true); // (slowly into it: along it, to the open side)
            continue;
          }
          if (this.saved(race, trap)) continue; // (and the next step it presses it into the floor)
          trap.knock(x, race.time);
          this.bumped = 0;
          this.shaken(race);
          this.hook = this.prey = -1;
          this.charge = 0;
          this.events.push({ kind: 'hit', force: 1 });
          this.body.setLinvel(add(add(scale(fwd, -BUMP.back), right, aside), up, BUMP.up), true);
          return;
        }
      }
    }
  }
  /** Giant: flattens whoever it rolls over, and they go on; another giant, they push each other apart. (Among friends, only those moved here, by a friend's too; and so with all that is done to others.) */
  mows(race: Race): void {
    const r = RADIUS * this.size, middle = add(this.body.translation(), this.frame.up, this.floats ? 0 : r - RADIUS), f = this.frame;
    for (const b of race.balls) {
      if (b === this || b.led || !b.body.isEnabled() || b.finished >= 0 || b.bouncing || b.whirl || b.loaded) continue;
      const to = sub(add(b.body.translation(), b.frame.up, b.floats ? 0 : RADIUS * (b.size - 1)), middle), d = len(to), side = Math.sign(dot(to, f.right)) || (b.berth % 2 ? 1 : -1), v = b.body.linvel();
      if (b.big) {
        if (d < r + RADIUS * b.size) b.body.setLinvel(add(v, f.right, side * GIANT.shove * DT), true);
        continue;
      }
      if (!b.flattens || d > r + RADIUS * 0.5) continue;
      if (this.prey === b.slot) this.prey = -1;
      if (b.flatten(race, f.fwd, f.right, side)) race.did(this, b, 'squash');
    }
  }

  /** Saved by a bubble and still inside another ball: apart sideways, or they'd roll on one in the other, and no post would touch it. */
  parts(race: Race): void {
    if (!this.ghost || this.big || this.spared > 0) return;
    for (const b of race.balls) {
      const to = sub(b.body.translation(), this.body.translation());
      if (b === this || !b.body.isEnabled() || len(to) >= 2 * RADIUS) continue;
      const side = (Math.sign(dot(to, this.frame.right)) || (b.berth > this.berth ? 1 : -1)) * GIANT.shove * DT;
      for (const [x, way] of [[this, -side], [b, side]] as const) if (!x.led) x.body.setLinvel(add(x.body.linvel(), this.frame.right, way), true);
    }
  }

  /** Through a turbo arch: faster than the last one, and up toward the next; sideways it is up to whoever flies. */
  private soaring(race: Race, trap: Trap, f: Frame, p: V3, v: V3): V3 {
    const { track, tuning: t } = race, d = trap.def, n = (this.soar?.n ?? 0) + 1, land = d.kind === 'gate' && d.land;
    const next = land ? null : race.traps.filter((x) => x.def.kind === 'gate' && x.s > trap.s && x.s - trap.s < GATE.reach).reduce<Trap | null>((a, x) => (a && a.s < x.s ? a : x), null);
    this.shaken(race);
    this.hook = this.prey = -1;
    this.charge = 0;
    this.soar = { from: trap, next, n, t: 0 };
    this.flung = land ? -GATE.last : 0;
    trap.struck = race.time;
    this.events.push({ kind: 'gate', force: land ? 1 : 0.5 });
    const on = Math.max(dot(v, f.fwd), t.topSpeed * this.pace * (GATE.first + GATE.more * (n - 1)));
    const { fwd, right } = track.samples[trap.s + 20], goal = next ? next.middle : onTrack(track.samples[trap.s + (land || 60)], 0, RADIUS), to = sub(goal, p), way = add(to, right, -dot(to, right)), time = dot(way, fwd) / on;
    return add(add(scale(way, 1 / time), { x: 0, y: 1, z: 0 }, (t.gravity * time) / 2), right, dot(v, right));
  }

  /** A press: flat, but on it goes under it. */
  private pressed(race: Race, trap: Trap, f: Frame, v: V3): V3 {
    const d = trap.def, { gap } = trap.pressed(race.time), on = trap.past(this.body.translation());
    const touches = d.kind === 'press' && Math.abs(on) < d.hz + RADIUS && Math.abs(this.lat - trap.lat) < d.half + RADIUS * 0.5 && gap < this.height + 2 * RADIUS && this.height < gap + PRESS.tall;
    const mine = this.under === trap;
    if (!touches) {
      if (mine) this.under = null;
      return v;
    }
    if (!mine && this.saved(race, trap)) return v;
    const still = mine || (d.kind === 'press' && !!d.tell && this.flat > 0); // (side by side: from one to the next, flat as it was, it is all one knock)
    this.flat = PINNED.flat;
    if (still) {
      this.under = trap;
      return v;
    }
    this.under = trap;
    this.hook = this.prey = -1;
    this.charge = 0;
    this.events.push({ kind: 'hit', force: 1 });
    return add(scale(f.fwd, Math.max(PINNED.least, dot(v, f.fwd) * PINNED.keep)), f.right, dot(v, f.right));
  }

  /** Something has it all to itself: it passes through the rest, and nobody holds on. */
  private caught(race: Race): void {
    this.shaken(race);
    this.hook = this.prey = -1;
    this.charge = 0;
    this.sweet = this.puffed = this.grounded = false;
    this.collider.setSensor(true);
  }
  private loads(race: Race, trap: Trap): void {
    this.caught(race);
    this.loaded = { trap, t: 0 };
    this.events.push({ kind: 'hit', force: 0.5 });
  }
  /** In a cannon, peeping out, until it fires. (In the great one, down at the bottom of it, in the dark.) */
  private aiming(race: Race): void {
    const { trap } = this.loaded!, d = trap.def, t = (this.loaded!.t += DT);
    this.safe = PREY.safe;
    this.body.setLinvel(scale(sub(trap.muzzle, this.prev), Math.min(1, t / (d.kind === 'cannon' && d.great ? 2.5 : 0.15)) / DT), true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    if (d.kind !== 'cannon' || t < (d.wait ?? SHOT.wait)) return;
    this.loaded = null;
    trap.struck = race.time;
    const s = trap.s + d.range, into = race.near(s).find((x) => x.def.kind === 'cannon' && x.def.up && x.s === s && Math.abs(x.lat - d.to) < 0.5);
    this.thrown(race.track, this.prev, { s, time: d.time ?? SHOT.time, high: d.high ?? SHOT.high }, d.to, SHOT.speed);
    if (into) (this.bouncing!.into = into), (this.bouncing!.to = add(into.pose(0).p, into.up, 1.5));
    if (d.aims) this.bouncing!.aims = { lat: d.to, by: d.aims };
    if (d.great) this.bouncing!.high = lob(race.track.samples[trap.s], this.prev, onTrack(race.track.samples[s], d.to, falls(race.track.samples[s]))), (this.bouncing!.speed = race.track.samples[s].sky ? SHOT.plunge : SHOT.speed);
  }

  /** Past the finish: what stops it short of the wall at the end, each in its place, and keeps it there (the brake alone would go on into reverse). In a court, all in a row along its far wall, the player in the middle. */
  halts({ track, tuning }: Race): Input {
    const v = this.body.linvel(), along = dot(v, this.frame.fwd), { court } = track, n = this.berth % ROW.n, a = (n % 2 ? 1 : -1) * Math.ceil(n / 2) * ROW.apart;
    const room = Math.max(1, (court ? track.length - ROW.off - (court.r - ROW.off) * (1 - Math.cos(a)) : track.length - 6 - (this.berth % 4) * 3) - this.s);
    return {
      ...NO_INPUT,
      throttle: along > 0.5 ? -Math.max(1, along ** 2 / (2 * tuning.brake * room)) : along > 0 ? -along * 2 : Math.min(1, -along / 2),
      steer: court ? Math.max(-1, Math.min(1, ((court.r - ROW.off) * Math.sin(a) - this.lat) * ROW.pull - dot(v, this.frame.right) * ROW.calm)) : 0,
    };
  }

  /** After the step: where it is on the course, checkpoints, falls, the finish. */
  track(race: Race): void {
    const { track, time } = race;
    if (this.bouncing?.thrown || this.whirl || this.loaded) return; // already counts as there, or going nowhere
    const p = this.body.translation();
    let best = Infinity, at = this.s;
    // (off a cliff, the course it is over is the one down there, however near the edge still is)
    const cliff = track.cliffs.find((c) => Math.abs(c - this.s) <= 10 && dot(sub(p, track.samples[c - 1].p), track.samples[c - 1].fwd) > 1) ?? 0;
    for (let i = Math.max(cliff, this.s - 10); i <= Math.min(track.length - 1, this.s + 10); i++) {
      const q = track.samples[i].core, d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
      if (d < best) (best = d), (at = i);
    }
    // off the course: maybe it is cutting across to a stretch further on
    if (Math.abs(this.lat) > track.samples[at].half + 1 && !track.samples[at].helix)
      for (let i = at + 11; i <= Math.min(track.length - 1, at + SHORTCUT); i++) {
        const q = track.samples[i].p, d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
        if (d < best) (best = d), (at = i);
      }
    this.s = at;
    const f = (this.frame = locate(track.samples[at], p));
    this.lat = f.lat;
    const height = (this.height = (race.tiltAt(at)?.floor(at, p).height ?? f.height) - RADIUS);
    const next = track.sections[this.checkpoint + 1];
    if (next && at >= next.s && this.grounded && Math.abs(this.lat) < f.half) this.checkpoint++;
    if (this.finished < 0 && at >= track.finish && height > -1) {
      this.finished = time;
      this.events.push({ kind: 'finish', force: 1 });
    }
    // (on a tilting floor, a pipe or a corkscrew, below the floor itself: its low side is a long way down)
    if ((race.tiltAt(at) || sticks(track.samples[at]) ? height : p.y - track.samples[at].p.y) < -(track.samples[at].clings ? CUT_DEPTH : FALL_DEPTH) && !this.bouncing) this.startBounce(track, p);
  }

  /** Fell in a gap: up again in an arc, to the far side. */
  private startBounce(track: Track, from: V3): void {
    let s = this.s;
    const vast = track.samples[s].vast;
    while (track.samples[s].gap && s < track.length - 1) s++;
    s = Math.min(track.finish - 1, s + BOUNCE.on);
    const half = track.samples[s].half - 2;
    const time = vast ? Math.max(BOUNCE.time, (s - this.s) / BOUNCE.vast) : BOUNCE.time;
    this.bouncing = { from, to: onTrack(track.samples[s], Math.max(-half, Math.min(half, this.lat)), RADIUS + 0.5), s, t: 0, time, high: (BOUNCE.high * time) / BOUNCE.time, speed: 0.85, thrown: false, back: false };
    this.collider.setSensor(true);
    this.hook = this.prey = -1;
    this.falls++;
    this.events.push({ kind: 'fall', force: 1 });
  }
  /** Holding a hidden hook: a short cut throws by itself once there; a big one only if let go inside its window. */
  private secret(track: Track, h: Track['hooks'][number], held: boolean, p: V3, past: number, v: V3): V3 {
    const at = this.s - h.s - h.out;
    this.sweet = at >= 0 && (!h.window || at <= h.window);
    if (h.window ? !held && this.sweet : this.sweet) this.thrown(track, p, h.to!, this.lat * 0.5, THROW.speed);
    else if (held && past < 0.97 && (!h.window || at <= h.window)) return v;
    else if (h.window && this.heldFor > 0.1) {
      const f = track.samples[this.s];
      v = add(scale(f.fwd, -THROW.back), f.up, THROW.up);
      this.events.push({ kind: 'hit', force: 0.6 });
    }
    this.hook = -1;
    this.sweet = false;
    return v;
  }
  /** Grabbed a fake: now it's the hook that won't let go. */
  private tricked(track: Track, from: V3): void {
    const h = track.hooks[this.hook], f = track.samples[h.s], to = sub(from, h.p), x = dot(to, f.right);
    this.whirl = { from, t: 0, angle: Math.atan2(dot(to, f.up), x), turn: x < 0 ? -1 : 1 };
    this.collider.setSensor(true);
    this.grounded = this.puffed = false;
    this.events.push({ kind: 'tricked', force: 1 });
  }
  /** Round and round it, facing the way it came, ever faster; then off to one of its spots. */
  private whirled(race: Race): void {
    const w = this.whirl!, { track } = race, h = track.hooks[this.hook], f = track.samples[h.s];
    const k = Math.min(1, (w.t += DT) / WHIRL.time), a = w.angle + w.turn * WHIRL.turns * 2 * Math.PI * k * k, near = Math.min(1, w.t / WHIRL.reel);
    const on = add(add(h.p, f.right, Math.cos(a) * WHIRL.r), f.up, Math.sin(a) * WHIRL.r), p = add(w.from, sub(on, w.from), near * near * (3 - 2 * near));
    this.body.setLinvel(scale(sub(p, this.prev), 1 / DT), true); // (the step takes it there)
    this.body.setAngvel(scale(f.fwd, w.turn * 14), true);
    this.safe = PREY.safe;
    if (k < 1) return;
    // which spot: by the clock, so the same race always goes the same
    const luck = (n: number) => Math.abs(Math.sin(race.time * 913.7 + this.slot * 71.3 + n) * 9871) % 1;
    const s = h.s + h.trick![Math.floor(luck(0) * h.trick!.length)];
    while (track.sections[this.checkpoint].s > s) this.checkpoint--; // (or going back to the last one would undo it)
    this.thrown(track, p, { s, time: TOSS.time, high: TOSS.high }, (luck(1) - 0.5) * track.samples[s].half, TOSS.speed);
    this.hook = -1;
  }
  /** Into the pouch of the slingshot, or the globe, if the race starts in one. */
  sits(race: Race): void {
    this.seated = race.traps.find((x) => x.def.kind === 'sling' || x.def.kind === 'globe') ?? null;
    if (!this.seated) return;
    this.collider.setSensor(true); // (squeezed closer than they fit)
    this.body.setTranslation(this.seat(race), true);
    this.prev = this.body.translation();
  }
  /** Where its place in it is now. */
  private seat(race: Race): V3 {
    const { s, def } = this.seated!, S = race.track.samples;
    if (def.kind === 'globe') {
      const { lat, on, up } = tossed(this.berth, race.time), f = S[s];
      return add(onTrack(f, lat, RADIUS + up), f.fwd, on);
    }
    if (def.kind !== 'sling') return this.prev;
    const { back, gone } = stretched(def, race.time), [lat, on, heap] = SEATS[this.berth], at = Math.max(0, s - Math.max(0, back) + on), i = Math.min(S.length - 2, Math.floor(at)), up = RADIUS + heap + SLING.lift * gone ** 3;
    const a = onTrack(S[i], lat, up), b = onTrack(S[i + 1], lat, up);
    return add(a, sub(b, a), at - i);
  }
  /** Squeezed in it with the rest, back and back (or tossed about in the globe), and off: where each comes down is up to them. */
  slung(race: Race): void {
    const { track } = race, { s, def } = this.seated!, p = this.seat(race);
    this.body.setLinvel(scale(sub(p, this.prev), 1 / DT), true); // (the step takes it there)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    const sling = def.kind === 'sling';
    this.grounded = sling || tossed(this.berth, race.time).up < 0.1;
    this.airTime = 0;
    this.safe = PREY.safe;
    if (!sling && def.kind !== 'globe') return;
    if (sling) this.tight = { side: 1 - (1 - SQUEEZE) * stretched(def, race.time).taut, up: 1 };
    if (race.time < 0) {
      const tug = (sling ? SLING.tugs : GUSTS).findIndex(([from]) => race.time + from >= 0 && race.time + from < DT);
      if (tug >= 0) this.events.push({ kind: 'tug', force: tug + 1 });
      return;
    }
    if (race.time < (sling ? throws(def) : leaves(this.berth))) return;
    this.seated = null;
    this.tight = { side: 1, up: 1 };
    const to = Math.round(s + (sling ? 0 : GLOBE.door) + def.range + LANDS[this.berth]), on = track.samples[to], lat = Math.sign(SEATS[this.berth][0]) * 3;
    this.thrown(track, this.prev, { s: to, time: def.time, high: lob(track.samples[s], this.prev, onTrack(on, lat, falls(on)), sling ? SLING.pitch : RISES) }, lat, SLING.speed);
    this.bouncing!.aims = { lat, by: SLING.aims };
  }

  /** Off over the edge, flapping, to another part of the course. */
  private thrown(track: Track, from: V3, { s, time, high }: { s: number; time: number; high: number }, lat: number, speed: number): void {
    this.whirl = null;
    this.bouncing = { from, to: onTrack(track.samples[s], lat, RADIUS + 0.2), s, t: 0, time, high, speed, thrown: true, back: s < this.s };
    this.collider.setSensor(true);
    this.s = s;
    this.grounded = false;
    this.puffed = true;
    this.flung = 0;
    this.sweet = false;
    this.events.push({ kind: 'thrown', force: 1 });
  }
  private bounce(race: Race, input: Input): void {
    const { track, tuning: t } = race, b = this.bouncing!;
    if (b.aims) {
      const on = track.samples[b.s], most = on.half - 2;
      b.aims.lat = Math.max(-most, Math.min(most, b.aims.lat + input.steer * b.aims.by * DT));
      b.to = onTrack(on, b.aims.lat, falls(on));
    }
    const k = Math.min(1, (b.t += DT) / b.time), way = sub(b.to, b.from), up = track.samples[b.s].clings ? track.samples[b.s].up : { x: 0, y: 1, z: 0 };
    const p = add(add(b.from, way, k), up, 4 * k * (1 - k) * b.high);
    this.body.setTranslation(p, true);
    this.lastVel = scale(track.samples[b.s].fwd, t.topSpeed * b.speed);
    this.body.setLinvel(k < 1 ? add(scale(way, 1 / b.time), up, (4 * (1 - 2 * k) * b.high) / b.time) : this.lastVel, true);
    if (b.thrown) this.puffed = k < 0.9; // (back to its size to land)
    if (k < 1) return;
    this.s = b.s;
    this.airTime = 0;
    if (b.into) return (this.bouncing = null), this.loads(race, b.into);
    if (b.thrown && !track.samples[b.s].sky) this.events.push({ kind: 'land', force: 18 });
    this.endBounce();
  }
  private endBounce(): void {
    if (this.bouncing || this.whirl || this.loaded) this.collider.setSensor(false);
    this.bouncing = this.whirl = this.loaded = this.under = this.slammed = null;
  }

  /** Back to the last checkpoint (the player's key). */
  respawn(track: Track): void {
    this.place(track, this.checkpoint ? track.sections[this.checkpoint].s + 1 : GRID.s, true);
  }
}

/** A course before anything is on it. Its floor, a world with nothing else in it, takes the longest: it can come as a snapshot out of another thread. */
export interface Ground { track: Track; mesh: TrackMesh; floor: Uint8Array }
const tiltsOf = (track: Track): Tilt[] => {
  const all: Tilt[] = [];
  for (const e of track.tilts) all.push(new Tilt(track.samples, e, all.find((x) => x.s1 + 1 === e.s0)));
  return all;
};
export function floorOf(track: Track, mesh: TrackMesh, tilts = tiltsOf(track)): RAPIER.World {
  // (nor has a double helix a solid floor, nor a corkscrew in pieces: it goes aside under the balls, and they would trip on its seams, or run into the edge of the next piece; Ball.stuck holds them to it)
  const still = mesh.indices.filter((_, i) => { const s = mesh.sampleOf[Math.floor(i / 3)]; return !tilts.some((t) => t.has(s)) && !track.samples[s].helix && !track.samples[s].clings; });
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  // (the flag keeps a rolling ball from tripping on the seams between triangles)
  world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.positions, still, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES).setFriction(0.05).setRestitution(0));
  return world;
}

export class Race {
  readonly course: Course;
  readonly track: Track;
  readonly mesh: TrackMesh;
  readonly world: RAPIER.World;
  readonly traps: Trap[];
  readonly tilts: Tilt[];
  private around: Trap[][]; // the traps near each NEAR.step metres of course
  readonly balls: Ball[] = [];
  /** The great bouncing balls about. */
  bouncers: Bouncer[] = [];
  /** And the waves of the bombs. */
  blasts: Blast[] = [];
  /** And the puddles of soap. */
  foams: Foam[] = [];
  /** The road that is yarn, if there is one, and up to which metre it is unrolled: it goes with the first, and never back. */
  readonly yarn: { from: number; out: number; made: number } | null;
  /** What the capsules give comes out of it: the same race, the same powers. */
  seed = 1;
  tuning: Tuning;
  /** Race clock; negative = countdown. */
  time = -COUNTDOWN;

  /** RAPIER.init() must have been awaited. `ready` = its ground, laid beforehand (src/game/loader.ts). */
  constructor(course: Course, tuning: Tuning, players = 1, ready?: Ground) {
    this.course = course;
    this.tuning = tuning;
    this.track = ready?.track ?? buildTrack(course);
    this.mesh = ready?.mesh ?? trackMesh(this.track);
    this.tilts = tiltsOf(this.track);
    const yarn = yarnOf(this.track.samples);
    this.yarn = yarn && { from: yarn.from, out: yarn.out, made: yarn.from };
    this.world = ready ? RAPIER.World.restoreSnapshot(ready.floor) : floorOf(this.track, this.mesh, this.tilts);
    this.world.gravity = { x: 0, y: -tuning.gravity, z: 0 };
    this.world.timestep = DT;
    // off: it cut a ball's step short at every seam it brushed, and they shuddered. A step (0.35 m, 0.9 at the very most) is under a ball's width
    this.world.integrationParameters.maxCcdSubsteps = 0;
    // off: after every step it lists every body and collider again, in case a soft body was torn (there are none, and nothing is made during a step): 40% of a long race
    this.world.mapNewSoftBodies = () => {};
    const { court } = this.track;
    if (court) for (let i = 0, N = 16; i < N; i++) { // (over its wall too, all round)
      const a = ((2 * i + 1) / N - 1) * court.ends, c = inCourt(court, a, court.r + 0.3, 1.5), out = sub(inCourt(court, a, 1), court.mid), q = qBasis(cross(court.f.up, out), court.f.up, out);
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(court.r * Math.sin(court.ends / N) + 0.2, 2.2, 0.3).setTranslation(c.x, c.y, c.z).setRotation(q));
    }
    for (const s of court ? [0] : [0, this.track.length - 2]) {
      const f = this.track.samples[s], c = onTrack(f, 0, 1.5), q = new Trap(this.track, { def: { kind: 'pin', r: 1 }, s, lat: 0 }).pose(0).q;
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(f.half, 2.2, 0.3).setTranslation(c.x, c.y, c.z).setRotation(q));
    }
    this.traps = this.track.traps.map((e) => new Trap(this.track, e));
    for (const t of this.traps) t.build(this.world, this.time);
    this.around = Array.from({ length: Math.ceil(this.track.length / NEAR.step) }, (_, i) => this.traps.filter((t) => t.s + t.span > i * NEAR.step - NEAR.back && t.s - t.span < (i + 1) * NEAR.step + NEAR.ahead));
    for (const h of this.track.hooks) {
      if (h.floats) continue;
      const m = scale(add(h.p, h.foot), 0.5);
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(len(sub(h.p, h.foot)) / 2, HOOK_POLE).setTranslation(m.x, m.y, m.z).setFriction(0));
    }
    for (let i = 0; i < players; i++) this.balls.push(new Ball(this.world, i, tuning.bounce));
    this.restart(COUNTDOWN);
  }

  restart(countdown = COUNTDOWN): void {
    this.time = -countdown;
    for (const t of this.traps) t.place(this.time);
    for (const t of this.tilts) t.reset();
    this.bouncers = [];
    this.blasts = [];
    this.foams = [];
    if (this.yarn) this.yarn.made = this.yarn.from;
    for (const m of this.balls) m.restart(this.track, this.balls.length === 1), m.sits(this), m.led?.begins(this, m);
  }

  /** The traps a ball at metre `s` can touch, or a bot has to think about yet. */
  near(s: number): Trap[] {
    return this.around[Math.floor(s / NEAR.step)];
  }
  /** The tilting floor at metre `s`, if it is one. */
  tiltAt(s: number): Tilt | undefined {
    return this.tilts.find((t) => t.has(s));
  }
  /** How many hold on ahead of ball i, itself included, down to an ordinary hook or the last one held. */
  links(i: number): number {
    let n = 0;
    for (let b = this.balls[i]; n < this.balls.length; b = this.balls[b.prey]) {
      const h = this.track.hooks[b.hook];
      if (h && !h.to && !h.trick) return n + 1;
      if (b.prey < 0) return n;
      n++;
    }
    return this.balls.some((x) => x.led) ? 0 : n; // (round and round: two friends holding each other, each on its own screen, are no whip)
  }
  /** What a capsule gives, the `n`-th of that ball: any of them, by luck; to whoever goes first, none that needs somebody ahead; nor a bomb or soap with nobody else about. */
  deals(ball: Ball, n: number): Power {
    const first = this.placeOf(ball.slot) === 1, alone = !this.balls.some((b) => b !== ball && b.body.isEnabled());
    const from = POWERS.filter((p) => !(first && AHEAD.includes(p)) && !(alone && (p === 'bomb' || p === 'soap')));
    return from[Math.floor(seeded(seedOf(this.seed, 'power', ball.berth, n))() * from.length)];
  }
  /** A great bouncing ball, ahead; false = there is no floor there for it. */
  throws(ball: Ball): boolean {
    const fits = Bouncer.fits(this, ball);
    if (fits) this.bouncers.push(new Bouncer(this, ball));
    return fits;
  }
  /** Whether there is somewhere to fall, or something you have to get right not to, from `back` m before metre `s` to `ahead` m past it. */
  drops(s: number, ahead: number, back = 0): boolean {
    const { samples, length } = this.track;
    for (let i = Math.max(0, s - back); i <= Math.min(length - 1, s + ahead); i++) if (samples[i].gap || samples[i].leap) return true;
    return this.near(s).some((x) => (x.def.kind === 'cannon' || x.def.kind === 'gate' || x.def.kind === 'plate') && x.s > s - Math.max(2, back) && x.s - s < ahead);
  }
  /** Soap, behind it; false = no floor there for it. */
  soaps(ball: Ball): boolean {
    const fits = Foam.fits(this, ball);
    if (fits) this.foams.push(new Foam(this, ball));
    return fits;
  }
  /** Whoever goes ahead of it and a clock can slow down. */
  slowed(ball: Ball): Ball[] {
    return this.balls.filter((b) => b.s > ball.s && b.slows(this.tuning));
  }
  /** A clock, on all of them: in a moment it strikes; how many. */
  clocks(ball: Ball): number {
    const ahead = this.slowed(ball);
    for (const b of ahead) b.led ? b.led.does(ball, b, 'clock') : this.warns(b, ball);
    return ahead.length;
  }
  /** That one's clock is about to strike it. */
  warns(b: Ball, by: Ball): void {
    b.due = this.tuning.clockWarn;
    b.events.push({ kind: 'warned', force: by.slot });
  }
  /** The nearest ahead of it, in reach, that gum can stick to. */
  within(ball: Ball): Ball | null {
    return this.balls.reduce<Ball | null>((a, b) => (b.s > ball.s && b.s - ball.s < this.tuning.gumReach && b.sticky(this.tuning) && (!a || b.s < a.s) ? b : a), null);
  }
  /** Gum, on that one: in a moment it sticks; which. */
  gums(ball: Ball): number {
    const b = this.within(ball)!;
    b.led ? b.led.does(ball, b, 'gum') : this.aims(b, ball);
    return b.slot;
  }
  /** That one's gum is on its way to it. */
  aims(b: Ball, by: Ball): void {
    b.gumDue = this.tuning.gumWarn;
    b.gummer = by.slot;
    b.events.push({ kind: 'aimed', force: by.slot });
  }
  /** What `by` used got `b`, who is moved here: it hears of it, wherever it is moved. */
  did(by: Ball, b: Ball, kind: 'squash' | 'bonk' | 'blasted' | 'slid'): void {
    by.led ? by.led.does(b, by, kind) : by.events.push({ kind, force: kind === 'squash' ? 1 : b.slot });
  }
  /** Among friends: some are moved elsewhere. */
  get shared(): boolean {
    return this.balls.some((b) => b.led);
  }
  /** How many race (the first is the player). */
  setPlayers(n: number): void {
    this.balls.forEach((m, i) => m.body.setEnabled(i < n));
  }
  /** 1 = first. */
  placeOf(i: number): number {
    const me = this.balls[i], ahead = (b: Ball) => (b.finished >= 0 ? me.finished < 0 || b.finished < me.finished : me.finished < 0 && b.s > me.s);
    return 1 + this.balls.filter((b) => b !== me && b.body.isEnabled() && ahead(b)).length;
  }

  applyTuning(): void {
    this.world.gravity = { x: 0, y: -this.tuning.gravity, z: 0 };
    for (const m of this.balls) m.collider.setRestitution(this.tuning.bounce);
  }

  step(inputs: Input[]): void {
    this.time += DT;
    const waiting = this.time < 0;
    for (const t of this.traps) t.advance(this.time);
    for (const t of this.tilts) t.step(this.balls.filter((b) => b.body.isEnabled() && b.grounded && t.has(b.s)).map((b) => b.lat / b.frame.half), DT);
    for (const m of this.balls) m.events.length = 0;
    this.balls.forEach((m, i) => {
      if (!m.body.isEnabled()) return;
      if (m.led) return m.led.leads(this, m);
      m.live(this, waiting ? NO_INPUT : m.finished >= 0 ? m.halts(this) : inputs[i] ?? NO_INPUT);
      if (waiting && !m.seated) m.body.setLinvel({ x: 0, y: Math.min(0, m.body.linvel().y), z: 0 }, true);
    });
    if (!waiting) for (const m of this.balls) if (m.big && m.body.isEnabled() && !m.bouncing && !m.whirl && !m.loaded) m.mows(this);
    if (!waiting) for (const m of this.balls) if (m.body.isEnabled() && !m.bouncing && !m.whirl && !m.loaded) m.parts(this);
    if (!waiting) for (const m of this.balls) if (m.body.isEnabled() && !m.led && !m.bouncing && !m.whirl && !m.loaded) m.shelled(this);
    for (const x of this.bouncers) x.step(this);
    if (this.bouncers.some((x) => x.burst > 1)) this.bouncers = this.bouncers.filter((x) => x.burst <= 1); // (a second for its scraps)
    for (const x of this.blasts) x.step(this);
    if (this.blasts.some((x) => x.gone(this))) this.blasts = this.blasts.filter((x) => !x.gone(this));
    for (const x of this.foams) x.step(this);
    if (this.foams.some((x) => x.gone(this))) this.foams = this.foams.filter((x) => !x.gone(this));
    this.world.step();
    for (const m of this.balls) if (m.body.isEnabled()) m.led ? m.led.lands(this, m) : m.track(this);
    const { yarn } = this;
    if (yarn) for (const m of this.balls) if (m.body.isEnabled()) yarn.made = Math.max(yarn.made, unrolled(yarn, m.s));
  }

  dispose(): void {
    this.world.free();
  }
}
