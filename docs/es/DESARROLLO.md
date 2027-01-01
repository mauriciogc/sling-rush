# Desarrollo

Español · [English](../en/DEVELOPMENT.md)

Cómo correr Sling Rush, cómo está hecho y qué hace cada archivo. Para conocer el juego, ve el [README](../../README.md); sus tramos y poderes, en [Mecánicas](MECANICAS.md).

## Correrlo

Con [Node 24](https://nodejs.org):

```sh
npm install
npm run dev
```

| Comando | Qué hace |
|---|---|
| `npm run dev` | El juego en http://localhost:5180 |
| `npm run celular` | Lo mismo, abierto al wifi, para probarlo en un teléfono |
| `npm run check` | Revisa los tipos |
| `npm run build` | La versión para publicar, en `dist/` |
| `npx vite preview` | Lo ya armado, en http://localhost:5181 |
| `npm run amigos` | El juego y sus salas desde tu compu: [Tu propio servidor](SERVIDOR.md) |

## Cómo está pensado

- **La carrera y el dibujo van separados.** `src/sim/` es la carrera pura: no sabe de Three.js y corre también en Node, así que se puede probar sin pantalla. `src/game/` la dibuja y lee los controles.
- **Nada es al azar de verdad.** Todo sale de una semilla (`seed.ts`); en la simulación nunca se usa `Math.random`. La misma semilla da la misma pista en todas las máquinas.
- **Las trampas son funciones del reloj.** A la misma hora de la carrera están siempre en el mismo lugar. Por eso con amigos no hay que mandarlas por internet.
- **Cada tramo es una función de su semilla.** La 0 es la original y no cambia nunca; las demás dan sus variantes. `pieces.ts` los une en cualquier orden y revisa que no se encimen.
- **Todos los números del manejo están en un archivo**, `tuning.ts`.
- **Casi todo lo que se ve se dibuja por código.** Las únicas fotos son las de las tarjetas de "Tu carrera", y son del propio juego.

## Cómo carga una pista

1. Un hilo aparte (`ground.ts`) escoge la pista por su semilla y arma su piso.
2. El resto se construye un poco en cada cuadro, mientras bajas por la rampa del menú: esa rampa es la pantalla de carga.
3. En la carrera se arma primero lo que tienes a menos de 500 m. Lo que queda a más de 800 m sale de la escena.

La meta es 60 cuadros por segundo en cualquier tramo.

## Con amigos

- El servidor es un Worker de Cloudflare (`src/cloud/worker.ts`) con un Durable Object por sala y otro que lleva la cuenta de todas.
- Cada máquina simula su propia bolita y dice cómo va 20 veces por segundo. Las demás se dibujan donde deberían ir ahora, no donde iban.
- **Quien recibe un golpe decide si le tocó.** Así nada te pega si no lo viste.
- Quien creó la sala mueve a los rivales. Si se va, lo toma otro. A quien se desconecta lo sigue un rival.
- Página y servidor comparan versiones: nadie entra con una distinta.

## Sin internet

`src/sw.js` guarda una copia del juego la primera vez que se abre. Después abre con o sin red. Una versión nueva se baja por detrás y se ve la próxima vez que lo abras. Solo funciona ya armado, no con `npm run dev`.

## Qué se guarda

Todo vive en el `localStorage` del navegador, en claves que empiezan con `racer.` (el nombre de trabajo del juego): ajustes, récords, tu bolita, tu carrera y la contraseña de las salas.

## Los archivos

### La base

| Archivo | Qué hace |
|---|---|
| `index.html` | La página, y la primera carga con su barra |
| `src/main.ts` | Arranca el juego |
| `src/sw.js` | La copia para jugar sin internet |
| `src/style.css`, `menu.css`, `panel.css` | Los estilos |
| `src/logo/`, `src/pics/`, `public/` | El logo y su letra, las fotos de los tramos, y los íconos de la app |
| `scripts/amigos.ts` | `npm run amigos` |
| `vite.config.ts`, `wrangler.jsonc` | Cómo se arma y cómo se publica |

### `src/sim/`: la carrera

| Archivo | Qué hace |
|---|---|
| `race.ts` | El mundo, las bolitas, los puntos de control y el reloj |
| `track.ts` | De una lista de tramos a una pista medida metro a metro |
| `traps.ts` | Las trampas |
| `tuning.ts` | Los números del manejo |
| `courses.ts`, `pieces.ts`, `biomes.ts` | Los tramos y sus variantes, cómo se unen y a qué bioma va cada uno |
| `seed.ts`, `vec.ts` | El azar que se repite, y las cuentas con vectores |
| `bot.ts`, `rivals.ts` | Cómo maneja un rival, y los niveles |
| `lures.ts` | Los aros que agrega cada semilla |
| `friend.ts` | Las bolitas que mueve otra máquina |
| `blast.ts`, `bouncer.ts`, `foam.ts` | Poderes: la bomba, la pelota y el jabón |
| `river.ts`, `air.ts`, `crags.ts`, `tilt.ts` | El agua, las corrientes de aire, las rocas del cielo y el piso que se inclina |
| `hole.ts`, `upfall.ts`, `well.ts`, `yarn.ts` | Los conectores: hoyo negro, cascada al revés, pozo y madeja |

Y uno por tramo:

| Bioma | Archivos |
|---|---|
| Velocidad | `start.ts` y `globe.ts` (Salida y su máquina de chicles), `bends.ts` (Eses), `leaps.ts` (Rampa), `uturns.ts` (Vuelta en U), `voids.ts` (Hueco), `helix.ts` (Doble hélice), `corkscrew.ts` (Sacacorchos), `pipe.ts` (Tubo por fuera), `tube.ts` (Tubo), `spiral.ts` (Espiral), `rotors.ts` (Aspas), `halfpipe.ts` (Media luna), `arches.ts` (Vuelo de arcos), `arrows.ts` (Flechas), `fans.ts` (Ventiladores), `snail.ts` (Caracol), `cables.ts` (Los Cables), `finals.ts` (Final) |
| Fortaleza | `pinball.ts` (Pinball), `plates.ts` (Plataformas), `colors.ts` (Colores), `waves.ts` (Ola), `presses.ts` (Prensas), `doors.ts` (Puertas), `cannons.ts` (Cañones), `ledges.ts` (Cornisa), `asedio.ts` (El Asedio) |
| Pradera | `poppers.ts` (Botadores), `balance.ts` (Balanza), `logs.ts` (Rodillo), `traffic.ts` (Cruce), `herd.ts` (La estampida), `humps.ts` (Lomas), `leaves.ts` (Aspas altas), `ladera.ts` (La Ladera). Hongos está en `courses.ts` |
| Los Rápidos | `rapids.ts` (Río bravo), `torrent.ts` (Torrente), `delta.ts` (El Delta) |
| Las Alturas | `dive.ts` (Salto al vacío), `soar.ts` (Vuelo libre), `storm.ts` (La Tormenta), `carpet.ts` (La Alfombra) |

### `src/game/`: lo que se ve

| Archivo | Qué hace |
|---|---|
| `game.ts` | El ciclo del juego y la cámara |
| `input.ts`, `touch.ts` | Teclado y control, y los dedos en el celular |
| `scene.ts`, `place.ts`, `land.ts` | El escenario, lo que comparten los biomas y cómo se ve cada uno |
| `toon.ts` | El estilo: paletas, material y cielo |
| `loader.ts`, `ground.ts`, `ramp.ts` | Cargar otra pista sin detener el juego |
| `menu.ts`, `panel.ts`, `grip.ts`, `settings.ts`, `hud.ts` | El menú, el panel inclinado, la mano del aro, los ajustes y el marcador |
| `yours.ts`, `pics.ts` | "Tu carrera" y sus fotos |
| `mine.ts`, `portrait.ts` | "La tuya", la bolita que pintas, y su retrato |
| `friends.ts` | Las pantallas de las salas |
| `fluff.ts`, `skin.ts`, `streaks.ts`, `trails.ts` | La bolita: cuerpo, pintura y estelas |
| `speed.ts`, `turbo.ts`, `machines.ts`, `round.ts`, `cables.ts` | Velocidad: el lugar, los arcos turbo, las máquinas, los tubos y los rieles |
| `fort.ts`, `siege.ts`, `battery.ts`, `greatgun.ts`, `shaft.ts` | Fortaleza: el lugar, sus trampas, El Asedio, el cañón gigante y los pozos |
| `meadow.ts`, `wood.ts`, `grove.ts`, `flock.ts`, `yarn.ts` | Pradera: el lugar, sus trampas, los árboles, los borregos y la madeja |
| `water.ts`, `flume.ts`, `isles.ts`, `upfall.ts`, `fish.ts` | Los Rápidos: el río, el torrente, las islas, la cascada al revés y el pez |
| `aloft.ts`, `tempest.ts`, `rain.ts`, `carpet.ts` | Las Alturas: el lugar, la tormenta, la lluvia y la alfombra |
| `hole.ts` | El hoyo negro |
| `signal.ts`, `sling.ts`, `gumball.ts` | La salida: semáforo, resortera y máquina de chicles |
| `rings.ts`, `capsule.ts` | Aros y cápsulas |
| `balloons.ts`, `beach.ts`, `bomb.ts`, `foam.ts`, `gum.ts`, `soap.ts`, `watch.ts` | Poderes: turbo, pelota, bomba, jabón, chicle, burbuja y reloj |
| `mud.ts`, `wind.ts`, `tipping.ts` | El lodo, el viento y lo que va sobre un piso que se inclina |

### `src/net/` y `src/cloud/`: las salas

| Archivo | Qué hace |
|---|---|
| `talk.ts` | Los mensajes entre la página y el servidor |
| `link.ts` | El lado de la página |
| `room.ts` | Una sala: lugares, pista, quién mueve a los rivales y cuándo arranca |
| `look.ts` | Cómo se describe una bolita pintada |
| `worker.ts` | El servidor en Cloudflare |
