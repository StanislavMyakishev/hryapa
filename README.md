# hryapa · Triple Trouble

[**Play on Cloudflare Pages**](https://triple-trouble-piglets.pages.dev/) · [Game concept](docs/concept.md) · [Assets and credits](src/assets/README.md) · [Testing](docs/testing.md)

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
| Pause | P or Escape | Pause button |

Black blood means you are outside damage range. Get within ten units of a boss's center. Back away when a pig starts rolling. Use the barn against lasers and spray. Jump over the rising dirt when Nastya lands.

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

The runner builds both versions, runs 36 simulation and physics cases, opens the game in browsers and checks controls, attacks, audio playback and replay. It starts and closes its own local servers. See [the test guide](docs/testing.md) for individual commands, capture paths and physical phone checks.

## Project map

| Location | Responsibility |
| --- | --- |
| [sim.ts](src/sim.ts) and [yard.ts](src/yard.ts) | Fixed-step combat, damage, pathfinding and barn cover |
| [main.ts](src/main.ts) and [style.css](src/style.css) | Input, HUD, pause, replay and victory timing |
| [art.ts](src/art.ts), [retro.ts](src/retro.ts) and [rig.ts](src/rig.ts) | Farm, revolver, face meshes, rendering and skeletal poses |
| [view.ts](src/view.ts) and [remains.ts](src/remains.ts) | Camera, ground waves, wounds, debris and collisions |
| [audio.ts](src/audio.ts) | Web Audio playback, spatial effects and music levels |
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
