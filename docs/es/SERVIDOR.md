# Tu propio servidor

Español · [English](../en/SERVER.md)

Cómo jugar Sling Rush con amigos sin depender del servidor público. Para conocer el juego, ve el [README](../../README.md).

En el juego publicado, crear una sala pide una contraseña; entrar a una, solo su código. Con tu propio servidor, la contraseña la pones tú. Hay dos maneras:

| | Desde tu compu | En Cloudflare |
|---|---|---|
| Cuenta | No | Sí, la gratuita |
| Dirección | Nueva cada vez | Siempre la misma |
| Tu compu | Prendida mientras juegan | Puede estar apagada |
| Sirve para | Una tarde con amigos | Tenerlo siempre listo |

Las dos necesitan [Node 24](https://nodejs.org) y el código:

```sh
git clone https://github.com/mauriciogc/sling-rush.git
cd sling-rush
npm install
```

## Desde tu compu

Una sola vez, instala [cloudflared](https://developers.cloudflare.com/tunnel/downloads/), el programa que le da al juego una dirección de internet:

```sh
brew install cloudflared                  # Mac
winget install Cloudflare.cloudflared     # Windows
```

Y cada vez que quieran jugar:

```sh
npm run amigos
```

1. En un minuto, más o menos, se abre el juego en tu navegador.
2. **Con amigos** > **Crear sala** > **Copiar enlace**.
3. Pásales el enlace. Ellos no instalan nada: lo abren y ya están en tu sala. Caben ocho.

Deja la compu prendida y esa ventana abierta. Con Ctrl+C se apaga. La dirección y la contraseña son nuevas cada vez.

Está probado en Mac; en Windows y Linux, todavía no.

## En Cloudflare

Un solo Worker sirve el juego y las salas.

```sh
npx wrangler login                    # entra a tu cuenta
npm run build                         # arma el juego en dist/
npx wrangler deploy                   # lo publica y te da su dirección
npx wrangler secret put ROOMS_KEY     # la contraseña para crear salas: la escribes tú
```

Mientras no haya contraseña no hay salas, y el menú no muestra "Con amigos". La contraseña se guarda como secreto en Cloudflare: no la pongas en ningún archivo.

Para que se publique solo con cada cambio, conecta tu copia del repo desde el panel de Cloudflare (Workers), con `npm run build` para armar y `npx wrangler deploy` para publicar. Cada publicación desconecta a quien esté en una sala.

## Configuración

En `wrangler.jsonc`, dentro de `vars`:

| | Qué es | Viene en |
|---|---|---|
| `ROOMS_OPEN` | Salas abiertas a la vez | 10 |
| `RACES_A_DAY` | Carreras al día, entre todas | 50 |
| `IDLE_MINUTES` | Minutos sin que nadie haga nada para cerrar una sala | 15 |
| `LINGER_SECONDS` | Segundos que se guarda una sala vacía | 60 |

Están así para no pasarse de lo gratuito: una carrera de tres minutos con ocho personas gasta unas 1,500 de las 100,000 peticiones del día. En el plan gratis, al pasarse no se cobra: deja de responder hasta el día siguiente.

## Para probarlo sin publicar

```sh
cp .dev.vars.example .dev.vars        # contraseña de prueba: prueba
npm run dev                           # http://localhost:5180
```

Con esto, `http://localhost:5182` es el juego ya armado (el último `npm run build`) con sus salas, como quedaría publicado.

## Si algo no sale

- **No aparece "Con amigos":** falta `ROOMS_KEY`, o la página no viene de tu servidor.
- **"Hay una versión nueva del juego":** alguien tiene abierta la de antes. Con "Actualizar" queda.
- **Contraseña equivocada cinco veces:** hay que esperar un minuto.
- **Se va la conexión a media carrera:** sigues solo contra rivales, y al final puedes volver a la sala.

Cómo funcionan las salas por dentro: [Desarrollo](DESARROLLO.md#con-amigos).
