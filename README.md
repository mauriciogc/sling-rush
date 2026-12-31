<h1 align="center">Sling Rush</h1>

<p align="center"><b>Carreras locas cuesta abajo.</b> Una bolita suave con cara rueda, salta y esquiva trampas por pistas flotantes.</p>

<p align="center">En el navegador de la compu, con teclado o control.</p>

## Cómo se juega

Llega antes que los siete rivales. Cada carrera es una pista distinta.

| | Teclado | Control |
|---|---|---|
| Rodar | W A S D | Palanca |
| Saltar | Espacio | A |
| Manita | E | X |
| Poder | Q | B |
| Mirar atrás | C | R3 |
| Último punto | T | Select |
| Reiniciar | R | Y |
| Pausa | Esc | Start |

## Para correrlo

Con Node 24:

```sh
npm install
npm run dev     # http://localhost:5180
npm run build   # la versión para publicar, en dist/
```

## Para jugar con amigos

Desde tu compu, sin cuentas ni publicar nada. Una sola vez, instala [cloudflared](https://developers.cloudflare.com/tunnel/downloads/), el programa que le da al juego una dirección de internet:

```sh
brew install cloudflared                  # Mac
winget install Cloudflare.cloudflared     # Windows
```

Y cada vez que quieran jugar:

```sh
npm run amigos
```

1. En un minuto, más o menos, se abre el juego en tu navegador.
2. Con amigos > Crear sala > Copiar enlace.
3. Pásales el enlace a tus amigos. Ellos no instalan nada: lo abren en su compu y ya están en tu sala. Caben ocho.

Tu compu es el servidor: déjala prendida y con esa ventana abierta. Con Ctrl+C se apaga. La dirección y la contraseña para crear salas son nuevas cada vez.

Hecho con Three.js y Rapier.

## Créditos

Hecho por mauriciogc, programado con Claude (Anthropic).
