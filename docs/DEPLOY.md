# Deploying and playing online

There are two parts:

- **The game** is a static website on Vercel. Everyone, you included, plays from there.
- **The game server** runs the online battles. Vercel can't run it, so it runs on your own PC
  while you play. Later it can move to a host that is always on.

```
Your friend's browser ─┐
                       ├──► Vercel site (the game itself)
Your browser ──────────┘         │
                                 ▼  "where is the server?"
                     Cloudflare tunnel (a public address)
                                 │
                                 ▼
                     Your PC: npm start -w server
```

## 1. Put the game on Vercel (once)

Import the GitHub repo in Vercel with these settings:

| Setting | Value |
|---|---|
| Root directory | the repo root (the build needs `shared`, so don't pick `client`) |
| Build command | `npm run build` |
| Output directory | `client/dist` |
| Node version | 24.x |
| Environment variables | none |

Online play shows "Coming soon" on the site until a server is named. Battles against bots
and the campaign work as normal.

## Own domain and Google (once)

The game lives at **https://tumblehorde.mmaxlab.com**. `tumblehorde.vercel.app` keeps working.

1. **Vercel:** open the project, then **Settings → Domains**, and add `tumblehorde.mmaxlab.com`.
   Copy the CNAME value Vercel shows.
2. **Simply.com:** open **mmaxlab.com → DNS** and add a record: type **CNAME**, name
   `tumblehorde`, value from Vercel. Wait until Vercel shows **Valid Configuration**.
3. **Google Search Console:** in the `mmaxlab.com` *Domain* property (it covers every
   subdomain), go to **Sitemaps** and submit `https://tumblehorde.mmaxlab.com/sitemap.xml`.
   Then use **URL inspection** on `https://tumblehorde.mmaxlab.com/` and click
   **Request indexing**.

The address is written in `client/index.html` (canonical, link previews), `client/public/robots.txt`,
`client/public/sitemap.xml` and `client/public/how-to-play/index.html`. Change them all if it ever moves.

## 2. Install the tunnel program (once)

In PowerShell:

```
winget install --id Cloudflare.cloudflared
```

You need the tunnel because the Vercel site uses `https`. The browser then only connects to
a secure `wss://` address, so it won't connect straight to your home PC. The tunnel gives
your PC a public `wss://` address for free, and you don't have to change anything on your
router.

## 3. Play online with friends (every time)

1. **Start the server.** In a terminal in the project folder:
   ```
   npm start -w server
   ```
   It prints `listening on ws://localhost:2567`. Leave the window open.

2. **Start the tunnel.** In a second terminal:
   ```
   cloudflared tunnel --url http://localhost:2567
   ```
   It prints an address like `https://funny-words-here.trycloudflare.com`. Leave this
   window open too.

3. **Make the game link.** Take the game address, add `?server=`, then the tunnel address
   with `https` changed to `wss`:
   ```
   https://tumblehorde.mmaxlab.com/?server=wss://funny-words-here.trycloudflare.com
   ```
   The tunnel address changes every time, so make a new link each time.

4. **Play.** Open the link and click **Create room**. Send your friend the same link and the
   room code. They open the link and join with the code.

5. **Stop.** Close both terminal windows. Online play stops, and the Vercel site still works
   against bots.

> **Known problem:** the invite link that the lobby copies leaves out the `?server=` part,
> so a friend who opens it can't find your server. Until that is fixed, send the link from
> step 3 and the room code yourself.

## Later: online play that is always on

When people want to play while your PC is off, run the same server on a host that stays up:

- **Oracle Always Free:** a free virtual machine. You set up Node, the firewall and
  certificates yourself.
- **Render, Railway or Fly.io:** about $5–10 a month (check the current prices). Connect the
  repo, set the start command to `npm start -w server`, and you get a `wss://` address.
- **Colyseus Cloud:** managed hosting from the Colyseus makers. The easiest to scale, and the
  most expensive.

Then in Vercel, add the environment variable `VITE_SERVER_URL` with that `wss://` address
and redeploy. The Online button then always shows, and nobody needs a `?server=` link.

A fixed address on your own PC works the same way. A *named* Cloudflare tunnel on a domain
you own (for example `wss://game.yourdomain.com`) can go in `VITE_SERVER_URL`. Online play
then works whenever your PC is running the server, and players get a connection error when
it isn't.
