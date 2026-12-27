# hryapa · Triple Trouble

[**Play on Cloudflare Pages**](https://triple-trouble-piglets.pages.dev/) · [Game concept](docs/concept.md) · [Assets and credits](src/assets/README.md) · [Testing](docs/testing.md)

**New Year branch** · The public link serves main. To try this branch, follow the local instructions below. Choose **New Year** for [The Feast of Gluttony](docs/violent-night.md). The revolver is your only weapon. Deal damage within four metres of the impact to absorb blood. Each kill transforms the surviving pigs and the yard. Defeat Santa, enter the barn and follow the stairs into Hell.

**Classic** · Start with the drive and apple errand. This edition retains the slot machine, cigarettes, photo and motorcycle. [Compare editions](docs/editions.md)

## Previous releases

**Christmas update · v3.5** — Santa hats, falling snow, a frosted barn and a metal version of Jingle Bells led by pig honks. [Winter rendering](src/winter.ts) slows down snowfall when reduced motion is enabled.

Once the fight starts, close the distance to break the gold targets, then decide which special attack you want to face in the last round. Each kill makes the survivors angrier. The final pig needs a precise shot at the pulsing red target.

A single-player WebGL 2 shooter for desktop and landscape phones. Contains graphic gore, loud gunfire and animal screams.

![The Christmas farm](previews/christmas.png)

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | WASD | Left thumb pad |
| Aim | Mouse, right drag or arrows | Drag on the right |
| Take the apples in Classic | E near the basket | TAKE APPLES |
| Shoot | Left click or hold | Press Fire and drag to track |
| Skip the descent in New Year | Space | Skip |
| Reload | R | Reload |
| Light cigarette in Classic | C or cigarette button | Cigarette button |
| Draw in Classic | Hold C, release to exhale | Hold the cigarette button, then release |
| Jump | Space | Jump |
| Spin at the machine in Classic | E | SPIN |
| Pick up the photo in Classic | E at the workbench | TAKE PHOTO |
| Keep the photo in Classic | E or click | Tap the photo |
| Finish level 1 in Classic | E next to the vehicle | RIDE |
| Pause | P or Escape | Pause button |
| Fullscreen | Click the icon in the menu or on pause | Tap the same icon |

For landscape play from the home screen, add **Triple Trouble** from your phone’s browser. On iPhone, use **Share → Add to Home Screen** in Safari and launch the game from the pig icon.

In Classic, collect three coins and face the machine left of the barn doors. Jump for coins with blue arrows. Hearts restore up to 40 HP, lightning doubles damage for 10 seconds, and a mixed row pays nothing. The fight continues while the reels turn.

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

[GitHub Actions](https://github.com/StanislavMyakishev/hryapa/actions/workflows/pages.yml) builds the game once, runs the fast tests and splits the [browser checks](docs/testing.md#continuous-integration) across three machines. Pull requests can reuse matching results and run without deployment credentials. Pushes to `main` run all suites fresh. Only a passing build at the current tip of `main` can publish its tested `dist/` to [Cloudflare Pages](https://triple-trouble-piglets.pages.dev/).

### One-time setup

In [Actions repository secrets](https://github.com/StanislavMyakishev/hryapa/settings/secrets/actions), add both values under **New repository secret**.

| Secret | Value |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID that owns the Pages project `triple-trouble-piglets` |
| `CLOUDFLARE_API_TOKEN` | [Custom API token](https://dash.cloudflare.com/profile/api-tokens) with **Account → Cloudflare Pages → Edit** limited to that account |

After setup or token rotation, select **Actions → Test and deploy to Cloudflare Pages → Run workflow** on `main` to test and publish without another commit. Check the deployment log for the unique release URL.

### Manual fallback

From an authenticated Cloudflare account with access to the project, run the full suite first, then publish only the built site.

```sh
npm run test:all && npx wrangler@4.129.1 pages deploy dist --project-name triple-trouble-piglets --branch main
GAME_URL=https://triple-trouble-piglets.pages.dev npm run test:e2e
GAME_URL=https://triple-trouble-piglets.pages.dev node tests/webkit.mjs
```

Keep the previous deployment URL for rollback. [Version 3.4](https://fe243ebb.triple-trouble-piglets.pages.dev/) is the release with the death sequence and original soundtrack. See [third-party notices](public/NOTICE.txt) for bundled credits.
