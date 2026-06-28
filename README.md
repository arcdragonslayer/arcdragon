# 🐉 ARCDRAGON SLAYER

**A walkable 3D neon-voxel arcade world that runs entirely in your browser.**

ARCDRAGON SLAYER is a *Ready Player One*-style arcade: build your **slayer**, roam a neon synthwave plaza, walk up to classic arcade cabinets and play the real games inside, explore explorable mini-worlds, then unlock and battle the final boss — the **ARCDRAGON KING**. No game engine, no build step, no framework: just vanilla JavaScript and Three.js. Served over http, offline-capable, and deployable to plain shared hosting.

It plays on **desktop (keyboard + mouse)** and on **smartphones / tablets (on-screen touch controls)**.

The in-game reward currency is **$DRAGO**, earned by playing games and clearing worlds.

---

## ✨ Feature Highlights

- **Walkable 3D plaza** — a neon-grid synthwave lobby ("Grand Arcade Plaza") with floating signage, ambient particles, plaza spotlights, and a wandering bot player for that MMO feel.
- **🌐 Real multiplayer (shared world)** — with the optional backend enabled, players in the same zone see each other **live**: smooth voxel avatars with floating nametags, a **real shared global chat**, and a true live **"online" count**. Without the backend the game runs solo (local-only chat). See [Real Multiplayer](#-real-multiplayer) below.
- **6 playable arcade cabinets** — walk up, press **E**, and play the real 2D game on a CRT overlay:
  - 🐍 **SERPENT** (Snake)
  - 🏓 **PADDLE WAR** (Pong)
  - 🧱 **BLOCKFALL** (Tetris)
  - 👾 **STAR INVADERS** (Space Invaders)
  - 🟡 **CHOMP** (Pac-Man)
  - 🦍 **KONG CLIMB** (Donkey Kong)
- **5 explorable mini-worlds** behind neon doors and a warp portal:
  - 🎤 **Neon Stage** — walk up a ramp onto a lit dance floor and play a rhythm performance minigame.
  - 👹 **Monster Arena** — third-person shooter against voxel monster waves, ending in a boss.
  - 🗝️ **Co-op Dungeon** — torch-lit crawl with treasure chests and roaming enemies.
  - 🎰 **Prize Vault** — claw machine: spend coins to win pets, accessories, or more coins.
  - 🎣 **Fishing Cove** — charge-cast, hook, and reel in fish for $DRAGO.
- **🐲 ARCDRAGON KING final boss** — a rigged GLB dragon that *flies, flaps its wings, and breathes fire*. It scales in difficulty with a 5-stage colour-shifting HP bar and is **beatable only on the 11th attempt**. The boss gate stays **LOCKED until all 6 arcade cabinets have been played**. Win to claim **50,000 $DRAGO**.
- **📱 Mobile / touch support** — on phones and tablets the game shows **on-screen controls**: a left **virtual joystick** to move, **drag the 3D view** to look/steer, and **JUMP / ATTACK / E (interact)** buttons, plus **⎋** (leave room/cabinet) and **💬** (toggle chat). Controls auto-appear on touch devices and drive the plaza, the arcade cabinets, and the dragon battle with one scheme. The layout is responsive — the HUD, character creator, and modals adapt to small screens. Desktop keeps full keyboard + mouse.
- **🦖 Fierce pixel-dragon brand** — a side-profile pixel arcade-dragon logo (used as the favicon and boot logo), and a landing page where two mirrored GLB dragons breathe fire across the title.
- **👻 Phantom wallet login (Solana) — with guest fallback** — explore right away as a **guest (walk-only)**; connect Phantom whenever you like. A guest can **upgrade to a full player in-game** via the 👻 CONNECT WALLET button (guests can walk and look around, but can't play games or chat until they connect). One wallet = one slayer; returning wallets reload their saved character.
- **💾 Session persistence + ⏏ EXIT** — your session sticks across page refreshes (you stay in the world, no need to recreate your slayer), and a 2-step **⏏ EXIT** button returns you to the home/hero screen.
- **🎨 Character creator (name required)** — voxel "boxel" cube-head slayer with selectable colours, hair, and gear, shown on a draggable 3D preview. A name is required before you can enter.
- **🤖 BLOCKY in-game guide** — a blocky voxel coach that slides into the centre of the screen to walk you through the controls and your mission, plus a **❓ HOW TO PLAY** panel and **📖 DOCS** available anytime.
- **💬 Global chat** — talk to other players, with an **ARCPLAYER** helper bot that answers your questions (powered by Claude when a backend key is configured, otherwise built-in keyword replies).
- **🏆 Leaderboards** — per-game and per-world high-score boards plus a dedicated **DRAGON SLAYERS** ranking, all named and **starting completely empty** (real players only).
- **🛍️ Shops & pets** — Accessory Shop and Pet Shop: buy and equip cosmetics, and an active **pet that follows you everywhere**.
- **🪙 $DRAGO economy** — earn coins from every cabinet game-over and from world rewards; spend them in the shops and the prize vault.
- **🔊 Sound** — looping background music plus Web Audio sound effects (footsteps, jumps, punches, coins, explosions), with a **one-click 🔊/🔇 mute toggle** (bottom-right) that works on the hero **and** in-game.
- **🗺️ Minimap, head nametags & levels** — a radar minimap in the plaza, and your name + level floating above your head.

---

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| Rendering | [Three.js](https://threejs.org/) **r128** (bundled locally in `lib/`) |
| 3D model loading | `GLTFLoader` + `SkeletonUtils` (r128 global builds, bundled) — used for the rigged GLB boss dragon |
| Language | Vanilla **JavaScript**, IIFE modules attached to `window` (no framework, no build step) |
| Styling | Plain CSS (`css/style.css`), Press Start 2P web font |
| Arcade games | Pure 2D `<canvas>` (no Three.js) on a CRT overlay |
| Input | Desktop keyboard + mouse; **on-screen touch controls** for mobile (`js/touch.js`) |
| Persistence | `localStorage` (always), optional **PHP + MySQL** backend |
| Multiplayer | optional shared-world via **PHP polling** (`api/mp.php` + MySQL), client in `js/mp.js` |
| Wallet | Phantom (Solana) via `window.solana`, guest (walk-only) fallback |

Everything ships as static files. The optional backend is a small PHP API.

---

## 📁 Project Structure

```
ARCADEVERSE/
├── index.html              # single entry point — loads everything in order
├── css/
│   └── style.css           # all styling (HUD, overlays, hero, shops, neon theme)
├── js/
│   ├── launch.js           # go-live settings (CA / buy URL / socials / domain)
│   ├── site.js             # deploy role flag (landing vs game) — generated by the build
│   ├── brand.js            # brand/name/ticker config (merges launch.js over defaults)
│   ├── net.js              # backend probe + localStorage fallback (window.Net)
│   ├── leaderboard.js      # per-game/world high scores
│   ├── wallet.js           # $DRAGO coins, owned/equipped items, progress
│   ├── avatar.js           # voxel "boxel" character + pets builder
│   ├── arcade.js           # game registry + CRT cabinet overlay manager
│   ├── mmo.js              # wandering bot player(s)
│   ├── mp.js               # real multiplayer client (PHP polling → shared avatars/chat/online count)
│   ├── shop.js             # accessory + pet shops
│   ├── world.js            # 3D plaza, room manager, movement, cameras
│   ├── rank.js             # leaderboards/ranks overlay
│   ├── chat.js             # global chat + ARCPLAYER bot (AI or keyword)
│   ├── audio.js            # background music + Web Audio SFX
│   ├── docs.js             # in-game docs overlay
│   ├── airdrop.js          # claim / airdrop panel
│   ├── hero.js             # landing page (battle scene + GLB dragons)
│   ├── guide.js            # "how to play" overlay
│   ├── coach.js            # BLOCKY in-game guide
│   ├── touch.js            # mobile on-screen controls (joystick + buttons + drag-to-look)
│   ├── character.js        # create-your-slayer screen + 3D preview
│   ├── main.js             # boot → hero → create → world wiring + session
│   ├── games/              # the 6 arcade cabinet games (pure 2D canvas)
│   │   ├── serpent.js      #   SERPENT (Snake)
│   │   ├── paddle.js       #   PADDLE WAR (Pong)
│   │   ├── blockfall.js    #   BLOCKFALL (Tetris)
│   │   ├── invaders.js     #   STAR INVADERS (Space Invaders)
│   │   ├── chomp.js        #   CHOMP (Pac-Man)
│   │   └── kong.js         #   KONG CLIMB (Donkey Kong)
│   └── rooms/              # the explorable worlds (register into ROOMS)
│       ├── arena.js        #   Monster Arena
│       ├── stage.js        #   Neon Stage
│       ├── dungeon.js      #   Co-op Dungeon
│       ├── prizevault.js   #   Prize Vault
│       ├── fishing.js      #   Fishing Cove
│       └── dragon.js       #   ARCDRAGON KING final boss
├── assets/
│   ├── logo.svg            # pixel dragon logo (favicon + boot logo)
│   ├── favicon.png         # PNG favicon / apple-touch-icon
│   ├── og-image.png        # social link-preview card
│   ├── models/
│   │   └── dragon.glb      # rigged dragon (~18 MB, loads over http only)
│   └── audio/
│       └── bgm.mp3         # background music
├── lib/
│   ├── three.min.js        # Three.js r128 (bundled, offline)
│   ├── GLTFLoader.js       # GLB loader (r128 global build)
│   └── SkeletonUtils.js    # skeleton clone helper (r128)
├── api/                    # optional PHP/MySQL backend
│   ├── api.php             # get / save / airdrop / ai actions
│   ├── mp.php              # real-time multiplayer endpoint (presence + shared chat + online count)
│   ├── config.php          # DB credentials + optional Claude/Anthropic key + CORS
│   └── schema.sql          # players + mp_players + mp_chat table schemas
└── build-hostinger.sh      # builds the two upload-ready deploy zips
```

> A `brand/` folder (logo PNG, social/OG banners) lives in the repo for marketing assets but is intentionally **not** part of the deployed game.

---

## ▶️ Running Locally

> **Important:** ARCDRAGON SLAYER must be served over **http**, not opened directly from `file://`. The boss dragon is an ~18 MB `.glb` model, and browsers block large 3D file fetches over `file://`. If you open `index.html` directly, the game still runs but the boss falls back to a low-detail placeholder dragon. Use a local web server instead.

Pick any of the following:

**Option A — double-click launcher (macOS):**

```bash
# Double-click PLAY-LOCAL.command in Finder, or run:
./PLAY-LOCAL.command
```
Starts a no-cache local server on port `8777` and opens your browser.

**Option B — the bundled no-cache server:**

```bash
python3 serve.py          # serves on http://localhost:8777
# or pick a port:
python3 serve.py 8080
```
`serve.py` sends `Cache-Control: no-store`, so your browser always loads the latest code and model — handy during development.

**Option C — any static server:**

```bash
python3 -m http.server 8777
# then open http://localhost:8777/index.html
```

Then visit **http://localhost:8777/index.html**.

> To connect a wallet locally you'll need the Phantom browser extension installed. You can always explore as a **guest (walk-only)** without it.

---

## 🎮 Controls

The game plays on desktop with keyboard + mouse, and on phones/tablets with on-screen touch controls.

### Desktop (keyboard + mouse)

| Action | Input |
| --- | --- |
| Move | **W A S D** |
| Steer / look | **Mouse** (move to turn the camera) |
| Run / sprint | **Double-tap W** (any movement direction) |
| Jump | **Space** |
| Attack | **Click** (punch when unarmed, shoot/swing in combat rooms) |
| Interact / enter | **E** (cabinets, doors, portals, the dragon gate) |
| Leave / back | **ESC** (exit a game or room back to the plaza) |

### Mobile (touch)

On-screen controls appear automatically on touch devices:

| Action | Input |
| --- | --- |
| Move | Left **virtual joystick** |
| Look / steer | **Drag** the 3D view |
| Jump | **⤴ JUMP** button |
| Attack | **💥 ATTACK** button (punch / shoot / swing) |
| Interact / enter | **✋ E** button (cabinets, doors, portals, the dragon gate) |
| Leave / back | **⎋** button (exit a game or room) |
| Toggle chat | **💬** button |

The touch controls drive the same inputs as the desktop game, so the plaza, the arcade cabinets, and the dragon battle all work on mobile. The keyboard hint and minimap are hidden on touch screens to keep the view clear.

In-game buttons handle the rest: 🏆 RANKS, 🪂 AIRDROP, ❓ HOW TO PLAY, 📖 DOCS, ⏏ EXIT, and 👻 CONNECT WALLET (for guests upgrading to a full player).

---

## 🚀 Build & Deploy (Hostinger Shared Hosting)

The game is static and runs on standard Apache + PHP shared hosting. The deploy is **split across two domains**: a marketing **landing** on the main domain and the full **game** on a play subdomain.

1. **Build the upload packages:**

   ```bash
   ./build-hostinger.sh
   ```
   This strips macOS cruft and produces **two** ready-to-upload zips on your Desktop, each containing only what the live site needs (`index.html`, `.htaccess`, `js/`, `css/`, `assets/`, `lib/`, `api/`):

   | Zip | Host it on | What it is |
   | --- | --- | --- |
   | `ARCDRAGON-1-MAIN-DOMAIN.zip` | the **main domain** | the marketing **landing** + character creation. Building your slayer there and pressing **ENTER** hands the player off to the game subdomain. |
   | `ARCDRAGON-2-SUBDOMAIN-GAME.zip` | the **game subdomain** | the full **game** world. |

2. **Upload each zip into the matching domain's `public_html/` and Extract it.** Either way, `index.html` must land at that domain's web root.

3. **(Optional) Enable the backend** — see below. Until then, the game runs entirely on its `localStorage` fallback.

The two zips are nearly identical — the only difference is a generated **`js/site.js`** that sets the deploy **role**: `landing` for the main-domain zip and `game` for the subdomain zip. The landing build redirects the player to the game subdomain on **ENTER** (carrying the new slayer config across), while the game build loads straight into the world. (When running locally, `js/site.js` defaults to the `game` role so you always test the full world.)

The bundled `.htaccess` handles gzip, caching, directory protection, and the correct MIME type for the `.glb` model.

> The dragon model path is lowercase `assets/models/dragon.glb`. Linux hosting is case-sensitive, so keep the filename lowercase if you swap the model.

### Go-live settings

Site/go-live settings (contract address, buy URL, social links, domain) live in a single file, **`js/launch.js`**. Edit it, save, and re-upload that one file — nothing else changes.

---

## 🗄️ Optional Backend

ARCDRAGON SLAYER **works fully offline / with no backend** — all profiles, coins, items, and scores persist to `localStorage`. The PHP/MySQL backend is entirely optional and adds:

- server-side player profiles (one wallet = one slayer) and airdrop/referral records, and
- an **AI-powered ARCPLAYER chat** — when you supply a Claude/Anthropic API key, the in-game ARCPLAYER helper answers via Claude (`api/api.php?action=ai`); leave the key blank to use the built-in keyword replies.

To enable it:

1. Create a MySQL database and import `api/schema.sql` (via phpMyAdmin).
2. Edit `api/config.php`:
   - set your **database credentials** (and CORS settings), and
   - *(optional)* paste a **Claude/Anthropic API key** into `$ANTHROPIC_API_KEY` to make ARCPLAYER AI-powered (leave it blank for keyword replies).
3. Upload the `api/` folder (it's already included in both build outputs).

The client (`js/net.js`) automatically **probes `api/api.php`**: if the backend responds correctly it uses the server, otherwise it **transparently falls back to `localStorage`**. The game never breaks if the backend is absent or misconfigured.

---

## 🌐 Real Multiplayer

ARCDRAGON SLAYER has an optional **shared-world** mode: a real-time plaza where you see other live players moving around you.

- **Live avatars** — every player in the **same zone** (the plaza, or a given room) renders as a smooth, position-lerped voxel avatar with a floating nametag.
- **Shared global chat** — one real chat shared across everyone online, not just a local feed.
- **True online count** — the HUD "online" number reflects the players who are actually live right now.

**How it works:** the client (`js/mp.js`) lightly **polls a single PHP endpoint (`api/mp.php`)** a few times a second, sending your position, name, look, and any queued chat line, and getting back the other live players in your zone plus the shared chat and the live online count. Presence is stored in MySQL and stale sessions are pruned automatically, so the online list stays current.

**This needs the optional backend (DB).** It piggybacks on the same PHP/MySQL backend as above:

1. Import **`api/schema.sql`** — alongside the `players` table it also creates the multiplayer tables **`mp_players`** (live presence) and **`mp_chat`** (shared chat).
2. Make sure `api/config.php` has valid **database credentials** (same file as the rest of the backend).
3. Upload the `api/` folder (already included in both build outputs).

**Without the backend, the game runs solo:** `js/mp.js` quietly stops after a few failed attempts, and chat falls back to local-only — single-player still works exactly as before.

---

## 📝 Notes

- $DRAGO is the in-game reward currency earned by playing — it's the score/economy that powers the shops, the prize vault, and the dragon reward.
- Built with vanilla JS and Three.js r128, verified with **0 console errors** in a headless browser across the full flow (boot → create → plaza → cabinets → worlds → boss), including mobile touch emulation.
</content>
</invoke>
