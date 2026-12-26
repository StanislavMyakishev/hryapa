# hryapa · Triple Trouble

[**Play on Cloudflare Pages**](https://triple-trouble-piglets.pages.dev/) · [Game concept](docs/concept.md) · [Assets and credits](src/assets/README.md) · [Testing](docs/testing.md)

**Classic and Winter Edition · v3.8** — Start on the original farm with three adaptive Jungle DnB tracks, or play in the snow with Pig Bells. Both editions share HOG SPIN and a revolver hand that changes as health falls. [Сравнение версий и управление автоматом](docs/editions.md)

**Inside the barn** — Defeat all three bosses to see the doors slide open. When the camera returns, follow the gold arrow inside. Walk around the vehicle to find a family photo on the workbench. Take it along to see it again on the results screen. Board the motorcycle in Classic or the sleigh in Winter Edition to ride through the farm gates and finish level 1.

**Roll & Pull · v3.7** — Watch for the crouch. The pig shifts its weight, folds its legs, rolls shoulder to shoulder and rocks back onto its hooves. Aim at the moving mouth during the pull. [Watch the roll](previews/roll.mp4)

**Liquid attacks · v3.6** — Dodge the three arcing bursts. The rear jet starts at full pressure, then sputters and falls short. [Mechanics and screenshots](docs/liquid-spray.md)

**Christmas update · v3.5** — Santa hats, falling snow, a frosted barn and a metal version of Jingle Bells led by pig honks. [Winter rendering](src/winter.ts) slows down snowfall when reduced motion is enabled.

One revolver, three giant pigs and a barn. Close the distance to break the gold targets, then decide which special attack you want to face in the last round. Each kill makes the survivors angrier. The final pig needs a precise shot at the pulsing red target.

A single-player WebGL 2 shooter for desktop and landscape phones. Contains graphic gore, loud gunfire and animal screams.

![The Christmas farm](previews/christmas.png)

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | WASD | Left thumb pad |
| Aim | Mouse, right drag or arrows | Drag on the right |
| Shoot | Left click or hold | Press Fire and drag to track |
| Reload | R | Reload |
| Jump | Space | Jump |
| Spin at the machine | E | SPIN |
| Pick up the photo | E at the workbench | TAKE PHOTO |
| Keep the photo | E or click | Tap the photo |
| Finish level 1 | E next to the vehicle | RIDE |
| Pause | P or Escape | Pause button |
| Fullscreen | Click the icon in the menu or on pause | Tap the same icon |

For landscape play from the home screen, add **Triple Trouble** from your phone’s browser. On iPhone, use **Share → Add to Home Screen** in Safari and launch the game from the pig icon.

Collect three coins and face the machine left of the barn doors. Jump for coins with blue arrows. Hearts restore up to 40 HP, lightning doubles damage for 10 seconds, and a mixed row pays nothing. The fight continues while the reels turn.

Black blood means you are outside damage range. Move within 14 m of the boss’s center. Back away when a pig starts rolling. Use the barn against lasers and spray. Jump over the rising dirt when Nastya lands.

[Open the phone QR code](previews/play-qr.png) · [Mobile screenshot](previews/christmas-mobile.png)

## Run locally

Use Node.js 22 LTS or later and npm. The rig, textures, face colors and audio are checked in. The build needs no external model service or API key.

```sh
git clone https://github.com/StanislavMyakishev/hryapa.git
cd hryapa
npm ci
npm run dev
```

Open the URL Vite prints. For a production build, run `npm run build`. Serve `dist/` with `npm run preview`, or open the generated **Triple Trouble.html** directly for offline play.

## Check the game

```sh
npx playwright install chromium webkit
npm run test:all
```

The runner builds both versions, checks combat, physics, the slot machine, weapon and music, opens the game in browsers and checks controls, attacks, audio playback and replay. It starts and closes its own local servers. See [the test guide](docs/testing.md) for individual commands, capture paths and physical phone checks.

## Project map

| Location | Responsibility |
| --- | --- |
| [sim.ts](src/sim.ts) and [yard.ts](src/yard.ts) | Fixed-step combat, damage, pathfinding and barn cover |
| [barn.ts](src/barn.ts) and [photo.ts](src/photo.ts) | Door reveal, vehicle lighting and the family photo |
| [departure.ts](src/departure.ts), [road.ts](src/road.ts) and [cockpit.ts](src/cockpit.ts) | Farm exit, route and pixel-art riding view |
| [main.ts](src/main.ts), [hud.ts](src/hud.ts) and [style.css](src/style.css) | Edition selection, input, HUD, pause and replay |
| [slots.ts](src/slots.ts), [cabinet.ts](src/cabinet.ts) and [slot-art.ts](src/slot-art.ts) | Coins, payouts, 3D cabinet, reel textures and symbols |
| [weapon.ts](src/weapon.ts), [grip.ts](src/grip.ts) and [rewards.ts](src/rewards.ts) | Revolver, changing hands, healing and electricity |
| [art.ts](src/art.ts), [retro.ts](src/retro.ts) and [rig.ts](src/rig.ts) | Farm, face meshes, rendering and skeletal poses |
| [view.ts](src/view.ts) and [remains.ts](src/remains.ts) | Camera, ground waves, wounds, debris and collisions |
| [audio.ts](src/audio.ts) and [music.ts](src/music.ts) | Web Audio effects, the winter loop and Classic playlist |
| [src/assets](src/assets/) and [scripts](scripts/) | Runtime media, asset preparation and test runner |
| [tests](tests/) and [previews](previews/) | Automated checks and gameplay stills |

## Deploy

The live site uses Cloudflare Pages project `triple-trouble-piglets`. GitHub stores the source. Deployments are manual. From an authenticated Cloudflare account with access to this project, run the full suite first, then publish only the built site.

```sh
npx wrangler pages deploy dist --project-name triple-trouble-piglets --branch main
GAME_URL=https://triple-trouble-piglets.pages.dev npm run test:e2e
GAME_URL=https://triple-trouble-piglets.pages.dev node tests/webkit.mjs
```

Keep the previous deployment URL for rollback. [Version 3.4](https://fe243ebb.triple-trouble-piglets.pages.dev/) is the release with the death sequence and original soundtrack. See [third-party notices](public/NOTICE.txt) for bundled credits.
