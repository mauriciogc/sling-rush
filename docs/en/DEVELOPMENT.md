# Development

[Español](../es/DESARROLLO.md) · English

How to run Sling Rush, how it is built and what each file does. To get to know the game, see the [README](README.md); its sections and powers are in [Mechanics](MECHANICS.md).

## Running it

With [Node 24](https://nodejs.org):

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run dev` | The game at http://localhost:5180 |
| `npm run celular` | The same, open to your wifi, to try it on a phone |
| `npm run check` | Checks the types |
| `npm run build` | The version to publish, in `dist/` |
| `npx vite preview` | The built version, at http://localhost:5181 |
| `npm run amigos` | The game and its rooms from your computer: [Your own server](SERVER.md) |

## How it is designed

- **The race and the drawing are separate.** `src/sim/` is the pure race: it knows nothing about Three.js and also runs in Node, so it can be tested without a screen. `src/game/` draws it and reads the controls.
- **Nothing is truly random.** Everything comes from a seed (`seed.ts`); the simulation never uses `Math.random`. The same seed gives the same track on every machine.
- **Traps are functions of the clock.** At the same moment of the race they are always in the same place. That is why they don't have to be sent over the internet when playing with friends.
- **Each section is a function of its seed.** Seed 0 is the original and never changes; the others give its variants. `pieces.ts` joins them in any order and checks that they don't overlap.
- **All the handling numbers are in one file**, `tuning.ts`.
- **Almost everything you see is drawn by code.** The only pictures are those on the "Tu carrera" cards, and they come from the game itself.

## How a track loads

1. A separate thread (`ground.ts`) picks the track from its seed and builds its floor.
2. The rest is built a little on each frame, while you roll down the menu's ramp: that ramp is the loading screen.
3. During the race, what is less than 500 m away is built first. What is more than 800 m away leaves the scene.

The goal is 60 frames per second in every section.

## With friends

- The server is a Cloudflare Worker (`src/cloud/worker.ts`) with one Durable Object per room and another that keeps track of them all.
- Each machine simulates its own ball and reports its state 20 times a second. The others are drawn where they should be now, not where they were.
- **Whoever takes a hit decides whether it landed.** That way nothing hits you that you didn't see.
- Whoever created the room moves the rivals. If they leave, someone else takes over. A rival takes the place of anyone who disconnects.
- Page and server compare versions: nobody gets in with a different one.

## Offline

`src/sw.js` keeps a copy of the game the first time it is opened. After that it opens with or without a connection. A new version downloads in the background and shows up the next time you open it. It only works once built, not with `npm run dev`.

## What is saved

Everything lives in the browser's `localStorage`, under keys that start with `racer.` (the game's working name): settings, records, your ball, your race and the rooms' password.

## The files

### The base

| File | What it does |
|---|---|
| `index.html` | The page, and the first load with its bar |
| `src/main.ts` | Starts the game |
| `src/sw.js` | The copy for playing offline |
| `src/style.css`, `menu.css`, `panel.css` | The styles |
| `src/logo/`, `src/pics/`, `public/` | The logo and its typeface, the pictures of the sections, and the app icons |
| `scripts/amigos.ts` | `npm run amigos` |
| `vite.config.ts`, `wrangler.jsonc` | How it is built and how it is published |

### `src/sim/`: the race

| File | What it does |
|---|---|
| `race.ts` | The world, the balls, the checkpoints and the clock |
| `track.ts` | From a list of sections to a track measured meter by meter |
| `traps.ts` | The traps |
| `tuning.ts` | The handling numbers |
| `courses.ts`, `pieces.ts`, `biomes.ts` | The sections and their variants, how they join and which biome each belongs to |
| `seed.ts`, `vec.ts` | Repeatable randomness, and vector math |
| `bot.ts`, `rivals.ts` | How a rival drives, and the levels |
| `lures.ts` | The rings each seed adds |
| `friend.ts` | The balls moved by another machine |
| `blast.ts`, `bouncer.ts`, `foam.ts` | Powers: the bomb, the beach ball and the soap |
| `river.ts`, `air.ts`, `crags.ts`, `tilt.ts` | The water, the air currents, the rocks in the sky and the tilting floor |
| `hole.ts`, `upfall.ts`, `well.ts`, `yarn.ts` | The connectors: black hole, upside-down waterfall, well and ball of yarn |

And one per section (in parentheses, its name in the game; what each one is, in [Mechanics](MECHANICS.md#sections)):

| Biome | Files |
|---|---|
| Velocidad | `start.ts` and `globe.ts` (Salida and its gumball machine), `bends.ts` (Eses), `leaps.ts` (Rampa), `uturns.ts` (Vuelta en U), `voids.ts` (Hueco), `helix.ts` (Doble hélice), `corkscrew.ts` (Sacacorchos), `pipe.ts` (Tubo por fuera), `tube.ts` (Tubo), `spiral.ts` (Espiral), `rotors.ts` (Aspas), `halfpipe.ts` (Media luna), `arches.ts` (Vuelo de arcos), `arrows.ts` (Flechas), `fans.ts` (Ventiladores), `snail.ts` (Caracol), `cables.ts` (Los Cables), `finals.ts` (Final) |
| Fortaleza | `pinball.ts` (Pinball), `plates.ts` (Plataformas), `colors.ts` (Colores), `waves.ts` (Ola), `presses.ts` (Prensas), `doors.ts` (Puertas), `cannons.ts` (Cañones), `ledges.ts` (Cornisa), `asedio.ts` (El Asedio) |
| Pradera | `poppers.ts` (Botadores), `balance.ts` (Balanza), `logs.ts` (Rodillo), `traffic.ts` (Cruce), `herd.ts` (La estampida), `humps.ts` (Lomas), `leaves.ts` (Aspas altas), `ladera.ts` (La Ladera). Hongos is in `courses.ts` |
| Los Rápidos | `rapids.ts` (Río bravo), `torrent.ts` (Torrente), `delta.ts` (El Delta) |
| Las Alturas | `dive.ts` (Salto al vacío), `soar.ts` (Vuelo libre), `storm.ts` (La Tormenta), `carpet.ts` (La Alfombra) |

### `src/game/`: what you see

| File | What it does |
|---|---|
| `game.ts` | The game loop and the camera |
| `input.ts`, `touch.ts` | Keyboard and gamepad, and fingers on a phone |
| `scene.ts`, `place.ts`, `land.ts` | The scenery, what the biomes share and how each one looks |
| `toon.ts` | The style: palettes, material and sky |
| `loader.ts`, `ground.ts`, `ramp.ts` | Loading another track without stopping the game |
| `menu.ts`, `panel.ts`, `grip.ts`, `settings.ts`, `hud.ts` | The menu, the slanted panel, the hand on the ring, the settings and the race display |
| `yours.ts`, `pics.ts` | "Tu carrera" (Your race) and its pictures |
| `mine.ts`, `portrait.ts` | "La tuya" (Yours), the ball you paint, and its portrait |
| `friends.ts` | The rooms' screens |
| `fluff.ts`, `skin.ts`, `streaks.ts`, `trails.ts` | The ball: body, paint and trails |
| `speed.ts`, `turbo.ts`, `machines.ts`, `round.ts`, `cables.ts` | Velocidad: the place, the turbo arches, the machines, the tubes and the rails |
| `fort.ts`, `siege.ts`, `battery.ts`, `greatgun.ts`, `shaft.ts` | Fortaleza: the place, its traps, El Asedio, the giant cannon and the wells |
| `meadow.ts`, `wood.ts`, `grove.ts`, `flock.ts`, `yarn.ts` | Pradera: the place, its traps, the trees, the sheep and the ball of yarn |
| `water.ts`, `flume.ts`, `isles.ts`, `upfall.ts`, `fish.ts` | Los Rápidos: the river, the torrent, the islands, the upside-down waterfall and the fish |
| `aloft.ts`, `tempest.ts`, `rain.ts`, `carpet.ts` | Las Alturas: the place, the storm, the rain and the carpet |
| `hole.ts` | The black hole |
| `signal.ts`, `sling.ts`, `gumball.ts` | The start: traffic light, slingshot and gumball machine |
| `rings.ts`, `capsule.ts` | Rings and capsules |
| `balloons.ts`, `beach.ts`, `bomb.ts`, `foam.ts`, `gum.ts`, `soap.ts`, `watch.ts` | Powers: turbo, beach ball, bomb, soap, gum, bubble and clock |
| `mud.ts`, `wind.ts`, `tipping.ts` | The mud, the wind and what sits on a tilting floor |

### `src/net/` and `src/cloud/`: the rooms

| File | What it does |
|---|---|
| `talk.ts` | The messages between page and server |
| `link.ts` | The page's side |
| `room.ts` | A room: places, track, who moves the rivals and when it starts |
| `look.ts` | How a painted ball is described |
| `worker.ts` | The server on Cloudflare |
