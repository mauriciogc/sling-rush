# Your own server

[Español](../es/SERVIDOR.md) · English

How to play Sling Rush with friends without relying on the public server. To get to know the game, see the [README](README.md).

In the published game, creating a room asks for a password; joining one only takes its code. On your own server, you set the password. There are two ways:

| | From your computer | On Cloudflare |
|---|---|---|
| Account | No | Yes, the free one |
| Address | New every time | Always the same |
| Your computer | On while you play | Can be off |
| Good for | An evening with friends | Having it always ready |

Both need [Node 24](https://nodejs.org) and the code:

```sh
git clone https://github.com/mauriciogc/sling-rush.git
cd sling-rush
npm install
```

## From your computer

Just once, install [cloudflared](https://developers.cloudflare.com/tunnel/downloads/), the program that gives the game an internet address:

```sh
brew install cloudflared                  # Mac
winget install Cloudflare.cloudflared     # Windows
```

And every time you want to play:

```sh
npm run amigos
```

1. In about a minute, the game opens in your browser.
2. **Con amigos** (With friends) > **Crear sala** (Create room) > **Copiar enlace** (Copy link).
3. Send them the link. They install nothing: they open it and they are in your room. It holds eight.

Leave the computer on and that window open. Ctrl+C turns it off. The address and the password are new every time.

Tested on Mac; not yet on Windows or Linux.

## On Cloudflare

A single Worker serves both the game and the rooms.

```sh
npx wrangler login                    # sign in to your account
npm run build                         # builds the game into dist/
npx wrangler deploy                   # publishes it and gives you its address
npx wrangler secret put ROOMS_KEY     # the password for creating rooms: you type it
```

Until there is a password there are no rooms, and the menu doesn't show "Con amigos". The password is kept as a secret on Cloudflare: don't put it in any file.

To publish automatically on every change, connect your copy of the repo from the Cloudflare dashboard (Workers), with `npm run build` as the build command and `npx wrangler deploy` as the deploy command. Each deploy disconnects anyone who is in a room.

## Settings

In `wrangler.jsonc`, under `vars`:

| | What it is | Default |
|---|---|---|
| `ROOMS_OPEN` | Rooms open at once | 10 |
| `RACES_A_DAY` | Races a day, across all rooms | 50 |
| `IDLE_MINUTES` | Minutes without activity before a room closes | 15 |
| `LINGER_SECONDS` | Seconds an empty room is kept | 60 |

They are set to stay within the free plan: a three-minute race with eight people uses about 1,500 of the day's 100,000 requests. On the free plan, going over costs nothing: it stops responding until the next day.

## Trying it without publishing

```sh
cp .dev.vars.example .dev.vars        # test password: prueba
npm run dev                           # http://localhost:5180
```

With this, `http://localhost:5182` is the built game (the last `npm run build`) with its rooms, just as it would be once published.

## If something goes wrong

- **"Con amigos" doesn't show up:** `ROOMS_KEY` is missing, or the page doesn't come from your server.
- **"Hay una versión nueva del juego" (There is a new version of the game):** someone has the old one open. "Actualizar" (Update) fixes it.
- **Wrong password five times:** you have to wait a minute.
- **The connection drops mid-race:** you carry on alone against rivals, and at the end you can go back to the room.

How the rooms work inside: [Development](DEVELOPMENT.md#with-friends).
