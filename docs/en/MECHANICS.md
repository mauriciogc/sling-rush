# Mechanics

[Español](../es/MECANICAS.md) · English

Everything in Sling Rush and why it's there. To get to know the game, see the [README](README.md); how it is programmed, in [Development](DEVELOPMENT.md). Sections and biomes keep the name they have in the game, with its meaning beside it.

- [The rules behind it](#the-rules-behind-it)
- [How you move](#how-you-move)
- [Rings](#rings)
- [Powers](#powers)
- [Sections](#sections): [Velocidad](#velocidad-speed), [Fortaleza](#fortaleza-fortress), [Pradera](#pradera-meadow), [Los Rápidos](#los-rápidos-the-rapids), [Las Alturas](#las-alturas-the-heights)
- [Connectors](#connectors)
- [Your race and your ball](#your-race-and-your-ball)
- [What was removed](#what-was-removed)

## The rules behind it

Everything in the game had to pass through here:

- **In the end, it's speed.** The starting idea was "as if Mario Kart, Fall Guys, a marble race and F-Zero had a child".
- **"How did I get here?", never "I can't get past this".** A hit costs about a second and doesn't stop you.
- **Nothing hits you from behind.** You see every obstacle coming, from the front or the side. Only pulls and powers come from behind.
- **You only fall at ramps and gaps.** The edges hold you in.
- **One color, one meaning.** Green speeds you up, brick red hits you, purple is a ring, brown is mud and slows you down, and only water looks like water.
- **Jumping isn't faster than rolling**, except in Lomas, on purpose.
- **It shouldn't feel repetitive.** Almost every section has variants, and each race mixes them.

## How you move

| | What it does | Why |
|---|---|---|
| **Roll** | You speed up and steer. With speed, the ball stretches and the camera widens | The sense of speed comes more from that than from the number |
| **Double jump** | Two in a row at most, the second one lower | To correct a mistake, not to fly away |
| **Hand** | It grabs a ring or the rival ahead and pulls you. Let go in time and you shoot forward | It's what gives the game its name: it's you and your sling |
| **Whip** | Grab a rival who is already being pulled by something: the chain flings you even further | It rewards hanging on to whoever is winning |
| **Boost chain** | Each boost you take without missing leaves you faster than the last | A line worth learning |

## Rings

They are purple with a cream band, the same in every biome.

- **The good ones** are where there is something to pull for: a bend to swing around or a gap to cross. Never as decoration.
- **The trick one** has two bands, and that's the only thing that gives it away. It spins you around and throws you anywhere: into a trap, into the mud or far ahead. It's absurd and unpredictable on purpose.

## Powers

They come from the yellow capsules. You carry one at a time and use it whenever you like. The capsules are placed in calm parts, so that grabbing one isn't another trap.

| | What it does | Why |
|---|---|---|
| **Gigante** (Giant) | Five times bigger for 5 seconds. Traps do nothing to you | The most absurd of all, and the first one made |
| **Pelota** (Beach ball) | A huge beach ball that bounces ahead and flattens whoever it lands on | Attacking forward with something you can see coming by its shadow |
| **Turbo** | A balloon in each hand that deflates and pushes you | The size of the balloon tells you how much is left |
| **Burbuja** (Bubble) | Takes one hit for you and pops | You save it for the worst moment |
| **Reloj** (Clock) | Everyone ahead moves in slow motion for 3 seconds | For whoever is behind. It slows their time, not their path, so nobody falls because of it |
| **Chicle** (Gum) | It sticks to the one ahead. Each jump pulls a piece off | Nobody explains it: you find out by hopping in desperation |
| **Bomba** (Bomb) | You are the bomb: a wave spreads around you and flattens those nearby | You avoid it by jumping over it |
| **Jabón** (Soap) | You leave a trail of foam; whoever steps on it spins | You go around it, not over it |

Whoever is in first place doesn't get the beach ball, clock or gum: they need someone ahead.

## Sections

There are 43, in five biomes. The start and the finish are always there; the rest change in every race.

### Velocidad (Speed)

Dark asphalt, teal walls and ivory railings, with islands and windmills in the background. Here it's almost all running, turning and flying.

<table>
<tr><td width="270"><img src="../../src/pics/salida-original.webp" alt="Salida (Start)" width="250"></td><td><b>Salida</b> (Start)<br>All eight set off together, with a traffic light, and the road drops away just ahead.<br><br><i>Why:</i> So that you can't see everything that's coming. The slingshot and the gumball machine fling you out; the dive is a cliff.<br><br><sub>Variants: dive, gumball machine, slingshot</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/eses.webp" alt="Eses (S-bends)" width="250"></td><td><b>Eses</b> (S-bends)<br>Wide bends from side to side, with a ring on the inside of each.<br><br><i>Why:</i> This is where you learn to use the hand: let go of one ring and reach the next.<br><br><sub>Variants: on edge, hand over hand</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/rampa.webp" alt="Rampa (Ramp)" width="250"></td><td><b>Rampa</b> (Ramp)<br>A descent, a ramp and a gap to jump.<br><br><i>Why:</i> The first big jump. In strides there are several in a row, each shifted to one side, so you aim in mid-air.<br><br><sub>Variants: loop, strides</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelta-en-u.webp" alt="Vuelta en U (U-turn)" width="250"></td><td><b>Vuelta en U</b> (U-turn)<br>The track turns all the way around.<br><br><i>Why:</i> It punishes going wide and rewards the ring in the middle. On the big wall you climb it and turn at the top.<br><br><sub>Variants: hairpins, big wall</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/hueco.webp" alt="Hueco (Gap)" width="250"></td><td><b>Hueco</b> (Gap)<br>The track breaks off and continues lower down; a ring hangs above.<br><br><i>Why:</i> To turn a fall into a decision: jump or swing.<br><br><sub>Variants: beams, vines</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/doble-helice.webp" alt="Doble hélice (Double helix)" width="250"></td><td><b>Doble hélice</b> (Double helix)<br>The floor splits into two tracks that coil around each other, one upside down above the other.<br><br><i>Why:</i> Two equally good paths, both in sight all the time. It's the only place where you can glide.<br><br><sub>Variants: clean, mud</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/sacacorchos.webp" alt="Sacacorchos (Corkscrew)" width="250"></td><td><b>Sacacorchos</b> (Corkscrew)<br>The floor turns all the way over and you go with it, stuck to it.<br><br><i>Why:</i> Pure sense of speed, with nothing in the way. Ten boosts in a zigzag reward moving around.<br><br><sub>Variants: split, boosts</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/tubo-por-fuera.webp" alt="Tubo por fuera (Outside the tube)" width="250"></td><td><b>Tubo por fuera</b> (Outside the tube)<br>You roll around a cylinder without falling off, however fast you go.<br><br><i>Why:</i> Riding underneath the road feels impossible. Following the boosts takes you there on its own.<br><br><sub>Variants: zigzag, short, spiral</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/tubo.webp" alt="Tubo (Tube)" width="250"></td><td><b>Tubo</b> (Tube)<br>The floor closes into a tube and you can roll on the ceiling.<br><br><i>Why:</i> If the whole tube is floor, dodging is no longer just left or right.<br><br><sub>Variants: traps, mixed, petals</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/espiral.webp" alt="Espiral (Spiral)" width="250"></td><td><b>Espiral</b> (Spiral)<br>A huge banked curve that passes under itself and ends in the air.<br><br><i>Why:</i> You choose your way: the inside is shorter, between posts; the outside is longer, with boosts.<br><br><sub>Variants: open, funnel, long, narrow</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/aspas.webp" alt="Aspas (Blades)" width="250"></td><td><b>Aspas</b> (Blades)<br>Low spinning arms that you jump over.<br><br><i>Why:</i> An obstacle you understand at a glance. In clock they are giant hands; in gears they turn together.<br><br><sub>Variants: gears, clock</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/media-luna.webp" alt="Media luna (Half-pipe)" width="250"></td><td><b>Media luna</b> (Half-pipe)<br>Half a tube with enormous balls swinging from wall to wall.<br><br><i>Why:</i> Giant things are funny and you see them coming. They flatten you, but you keep rolling.<br><br><sub>Variants: mixed, short, small with bends, long, pairs with bends, with bends, pairs, many small</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelo-de-arcos.webp" alt="Vuelo de arcos (Flight of arches)" width="250"></td><td><b>Vuelo de arcos</b> (Flight of arches)<br>A ramp and five green arches in the air; each one launches you to the next.<br><br><i>Why:</i> Flying without complications: you only line up sideways.<br><br><sub>Variants: sweep, short</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/flechas.webp" alt="Flechas (Arrows)" width="250"></td><td><b>Flechas</b> (Arrows)<br>A floor of tiles that carry you where they point.<br><br><i>Why:</i> Luck and outrage: watching someone else go by while you're sent back. There are always two fast columns.<br><br><sub>Variants: by floors, backward, side to side</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/ventiladores.webp" alt="Ventiladores (Fans)" width="250"></td><td><b>Ventiladores</b> (Fans)<br>Side wind against posts and mud, then one that lifts you up.<br><br><i>Why:</i> You can't touch what moves you, so you have to correct early.<br><br><sub>Variants: zigzag, close together</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/caracol.webp" alt="Caracol (Snail)" width="250"></td><td><b>Caracol</b> (Snail)<br>Tight turns going down, one above another.<br><br><i>Why:</i> Turning and turning, faster and faster. In ramps there is a jump on every turn; in steps it's a spiral staircase.<br><br><sub>Variants: steps, ramps</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/los-cables.webp" alt="Los Cables (The Cables)" width="250"></td><td><b>Los Cables</b> (The Cables)<br>The floor runs out and you ride down hanging from rails, hopping from one to another.<br><br><i>Why:</i> To change the rules near the end: nobody falls, but a rail that ends costs you time.<br><br><sub>Variants: relays, braid, swing</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/final-original.webp" alt="Final (Finish)" width="250"></td><td><b>Final</b> (Finish)<br>A steep drop, a jump and the straight to the finish line.<br><br><i>Why:</i> So the race can be won or lost in the last few meters. Past the line, all eight arrive at a round plaza.<br><br><sub>Variants: piano, funnel, zigzag</sub></td></tr>
</table>

### Fortaleza (Fortress)

Sand-colored stone, battlements and castles with purple roofs. It's the biome of obstacles.

<table>
<tr><td width="270"><img src="../../src/pics/pinball.webp" alt="Pinball" width="250"></td><td><b>Pinball</b><br>A field of posts to bounce through.<br><br><i>Why:</i> Finding a gap at full speed. In path there is a clean route winding between them.<br><br><sub>Variants: path</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/plataformas.webp" alt="Plataformas (Platforms)" width="250"></td><td><b>Plataformas</b> (Platforms)<br>Plates that slide from side to side, with another floor below.<br><br><i>Why:</i> Missing doesn't put you out: you land on the floor below and carry on. If you can see the front of the plate, jump it; if not, roll on.<br><br><sub>Variants: well, mountain</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/colores.webp" alt="Colores (Colors)" width="250"></td><td><b>Colores</b> (Colors)<br>Arches that paint you blue or yellow, and rows of boosts in both colors.<br><br><i>Why:</i> Yours push you and the others slow you down: you have to read what's coming and switch in time.<br><br><sub>Variants: with bends, long, short</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/ola.webp" alt="Ola (Wave)" width="250"></td><td><b>Ola</b> (Wave)<br>A tiled floor that comes at you in waves.<br><br><i>Why:</i> It's rhythm: one jump per crest.<br><br><sub>Variants: two sets, fast, few and big</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/prensas.webp" alt="Prensas (Presses)" width="250"></td><td><b>Prensas</b> (Presses)<br>Blocks that fall from the ceiling; the floor turns red first.<br><br><i>Why:</i> They flatten you, but you keep rolling flat. In mosaic, big and small ones fall out of step and the shadows guide you.<br><br><sub>Variants: mosaic, long</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/puertas.webp" alt="Puertas (Doors)" width="250"></td><td><b>Puertas</b> (Doors)<br>Rows of doors that open and close on their own.<br><br><i>Why:</i> A closed one sends you back. In running, the gap moves from door to door.<br><br><sub>Variants: running</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/canones.webp" alt="Cañones (Cannons)" width="250"></td><td><b>Cañones</b> (Cannons)<br>You roll in and it fires you out by itself, always to the same spot.<br><br><i>Why:</i> No aiming and nothing to press: it's a free flight. The giant one takes up the whole road.<br><br><sub>Variants: mouths, well, relay, giant</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/cornisa.webp" alt="Cornisa (Ledge)" width="250"></td><td><b>Cornisa</b> (Ledge)<br>A road along the castle wall, under swinging hammers.<br><br><i>Why:</i> Timing yourself against something enormous. A hammer blow sends you from wall to wall.<br><br><sub>Variants: giants, well, broken, closing</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/el-asedio.webp" alt="El Asedio (The Siege)" width="250"></td><td><b>El Asedio</b> (The Siege)<br>You ride down the ramparts while cannons fire ahead of you.<br><br><i>Why:</i> The cannonballs stay stuck in the ground and draw the path, until the next volley changes it.<br><br><sub>Variants: volleys, light, corridor, well</sub></td></tr>
</table>

### Pradera (Meadow)

Golden earth, grass and wood. It's the biome of big things that roll, hop and run.

<table>
<tr><td width="270"><img src="../../src/pics/botadores.webp" alt="Botadores (Poppers)" width="250"></td><td><b>Botadores</b> (Poppers)<br>Plates that shake and throw you into the air.<br><br><i>Why:</i> The shaking is the warning: dodge them or make use of them.<br><br><sub>Variants: long</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/balanza.webp" alt="Balanza (Seesaw)" width="250"></td><td><b>Balanza</b> (Seesaw)<br>A floor that tilts toward wherever most of you are.<br><br><i>Why:</i> The only trap made of the other racers. In the middle, a little too much and it goes on its own.<br><br><sub>Variants: two in a row, long</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/rodillo.webp" alt="Rodillo (Roller)" width="250"></td><td><b>Rodillo</b> (Roller)<br>Giant logs that roll from wall to wall.<br><br><i>Why:</i> They drag you sideways and let you go slower. It also has a fake ring, to tempt you.<br><br><sub>Variants: two rings, mixed, back to back, enormous</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/cruce.webp" alt="Cruce (Crossing)" width="250"></td><td><b>Cruce</b> (Crossing)<br>Eight lanes of huge things crossing nonstop.<br><br><i>Why:</i> Like crossing an avenue. If you get hit, you go rolling forward.<br><br><sub>Variants: with bends, long, short</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/hongos.webp" alt="Hongos (Mushrooms)" width="250"></td><td><b>Hongos</b> (Mushrooms)<br>A corridor of mushrooms that bounce you upward.<br><br><i>Why:</i> Every bounce costs time, so the trick is to get through without touching them.<br><br><sub>No variants: it worked best that way</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-estampida.webp" alt="La estampida (The Stampede)" width="250"></td><td><b>La estampida</b> (The Stampede)<br>Flocks of sheep running along with you, slower than you.<br><br><i>Why:</i> You go over them, hopping from back to back.<br><br><sub>Variants: together, short</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/lomas.webp" alt="Lomas (Hills)" width="250"></td><td><b>Lomas</b> (Hills)<br>The track rises and falls in seven waves, each longer than the last.<br><br><i>Why:</i> It's the only place where jumping well gains speed: you jump at the foot of one and land on the back of the next.<br><br><sub>Variants: short</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/aspas-altas.webp" alt="Aspas altas (Tall blades)" width="250"></td><td><b>Aspas altas</b> (Tall blades)<br>Red blades too tall to jump.<br><br><i>Why:</i> No lane is always clear. If they hit you three times in a row, they pass over you so nobody gets stuck.<br><br><sub>Variants: forest, three arms</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-ladera.webp" alt="La Ladera (The Hillside)" width="250"></td><td><b>La Ladera</b> (The Hillside)<br>An open, very steep mountain with trees and stumps.<br><br><i>Why:</i> No lanes: go down wherever you like.<br><br><sub>Variants: in rows, clearings, dense</sub></td></tr>
</table>

### Los Rápidos (The Rapids)

A canyon with a river. The dark water is the fast water.

<table>
<tr><td width="270"><img src="../../src/pics/rio-bravo.webp" alt="Río bravo (Wild river)" width="250"></td><td><b>Río bravo</b> (Wild river)<br>You float downriver between rocks and end in a waterfall.<br><br><i>Why:</i> Reading the water: the dark part runs faster. The rocks are right where you'd most like to go.<br><br><sub>Variants: bends, rapids, zigzag, bends and rapids</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/torrente.webp" alt="Torrente (Torrent)" width="250"></td><td><b>Torrente</b> (Torrent)<br>A tube full of water that carries you faster than anything else.<br><br><i>Why:</i> Just dodging, with no boosts or brakes.<br><br><sub>Variants: mixed, bars, to the sides</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/el-delta.webp" alt="El Delta (The Delta)" width="250"></td><td><b>El Delta</b> (The Delta)<br>The river splits into channels between islands and joins up again.<br><br><i>Why:</i> Choosing a channel before you can see all of it: the fast one has more rocks.<br><br><sub>Variants: gullies, fan, braid</sub></td></tr>
</table>

### Las Alturas (The Heights)

Blue rock floating among clouds. There's hardly any floor here.

<table>
<tr><td width="270"><img src="../../src/pics/salto-al-vacio.webp" alt="Salto al vacío (Leap into the void)" width="250"></td><td><b>Salto al vacío</b> (Leap into the void)<br>An almost vertical fall between platforms.<br><br><i>Why:</i> The fastest one. In the double fall there is a tube of water between the two: a one-second change of world.<br><br><sub>Variants: double fall, slits, dive, whirl</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/vuelo-libre.webp" alt="Vuelo libre (Free flight)" width="250"></td><td><b>Vuelo libre</b> (Free flight)<br>No floor: you fly on your own and you steer, going through rings.<br><br><i>Why:</i> A break from the ground without a break from the speed.<br><br><sub>Variants: canyon, nosedive, eye of the needle</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-tormenta.webp" alt="La Tormenta (The Storm)" width="250"></td><td><b>La Tormenta</b> (The Storm)<br>The same flight, without rings and in the rain: the wind is in charge.<br><br><i>Why:</i> The currents are tunnels. Getting into one carries you between the rocks.<br><br><sub>Variants: whirl, up and down, side to side</sub></td></tr>
<tr><td width="270"><img src="../../src/pics/la-alfombra.webp" alt="La Alfombra (The Carpet)" width="250"></td><td><b>La Alfombra</b> (The Carpet)<br>A flying carpet above the road, and clouds that blow to knock you off.<br><br><i>Why:</i> You go faster up there. If you fall you carry on below, and some fans bring you back up.<br><br><sub>Variants: in hops, gale, S-bends</sub></td></tr>
</table>

## Connectors

They join two sections with a sudden change of world, short and clean, with nothing to dodge. At most one appears per race, and sometimes none, so that it stays a surprise.

<table>
<tr><td width="270"><img src="../../src/pics/hoyo.webp" alt="Black hole" width="250"></td><td><b>Black hole</b> (Velocidad)<br>The road breaks into pieces, it swallows you and you come out in another biome.</td></tr>
<tr><td width="270"><img src="../../src/pics/pozo-aire.webp" alt="Well" width="250"><br><img src="../../src/pics/pozo-agua.webp" alt="Well" width="250"><br><img src="../../src/pics/pozo-flechas.webp" alt="Well" width="250"></td><td><b>Well</b> (Fortaleza)<br>The floor runs out and you fall down a tower. Turbo rings, water or arrows get you out.</td></tr>
<tr><td width="270"><img src="../../src/pics/cascada-cresta.webp" alt="Upside-down waterfall" width="250"><br><img src="../../src/pics/cascada-cueva.webp" alt="Upside-down waterfall" width="250"><br><img src="../../src/pics/cascada-pez.webp" alt="Upside-down waterfall" width="250"></td><td><b>Upside-down waterfall</b> (Los Rápidos)<br>The water runs up the mountain and you go with it. You come out over the crest, through a cave or through a giant fish.</td></tr>
<tr><td width="270"><img src="../../src/pics/madeja-lomas.webp" alt="Ball of yarn" width="250"><br><img src="../../src/pics/madeja-nudo.webp" alt="Ball of yarn" width="250"></td><td><b>Ball of yarn</b> (Pradera)<br>A ball of yarn rolls ahead, making the road as it unwinds.</td></tr>
</table>

## Your race and your ball

- **Tu carrera (Your race):** you choose up to 11 sections, their order, their variants and a connector. It also works in a room with friends.
- **La tuya (Yours):** a ninth ball that you paint yourself, with 16 flavors and 11 patterns, all ice cream and sweets. The pattern rolls; the face doesn't.
- **Rivals:** Fácil (Easy), Normal, Difícil (Hard) and Superdifícil (Very hard), so it's fun both for beginners and for those who know it by heart.

## More pictures

<p>
  <img src="../../src/pics/salida-resortera.webp" alt="Start: the slingshot" title="Start: the slingshot" width="32%">
  <img src="../../src/pics/salida-maquina.webp" alt="Start: the gumball machine" title="Start: the gumball machine" width="32%">
  <img src="../../src/pics/salida-clavado.webp" alt="Start: the dive" title="Start: the dive" width="32%">
  <img src="../../src/pics/final-embudo.webp" alt="Finish: the funnel" title="Finish: the funnel" width="32%">
  <img src="../../src/pics/final-piano.webp" alt="Finish: the piano" title="Finish: the piano" width="32%">
  <img src="../../src/pics/final-zigzag.webp" alt="Finish: the zigzag" title="Finish: the zigzag" width="32%">
</p>

## What was removed

It also says a lot about the game:

| | Why it went |
|---|---|
| Gliding by holding the jump | It took the fun out of the gaps. It stayed only in Doble hélice |
| Ice | Sometimes slow, sometimes fast, and you couldn't tell why |
| Spinning platforms | At this speed you only had to steer the other way. The mushrooms came out of them |
| Whirlpools that swallowed you | They looked too much like the floor fans |
| Revolving doors | Slow |
| Bounces that sped you up | Being helped by a crash is confusing |
