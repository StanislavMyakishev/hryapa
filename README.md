# hryapa · Triple Trouble

[**Play on Cloudflare Pages**](https://triple-trouble-piglets.pages.dev/) · [Game concept](docs/concept.md) · [Blender library](art/README.md) · [Assets and credits](src/assets/README.md) · [Testing](docs/testing.md)

The game opens on the Classic farm. The loading screen stays up while the game prepares the menu font, the pigs and the farm textures. Winter costumes load in the background. The version appears in the lower right.

Choose **Our Team** to meet Nastya, Stas and Dilyara. Drag a pig to turn it, then tap its head or rear to see how it reacts.

## Level 5 · Multiverse

Choose **Level 5** to play the bonus tape. Answer **Yes** to the first question to reach the rhythm game choice. Use **Back** to change your answer without restarting the tape. **Back to Menu** ejects it.

- **Pie Shift** — Choose **Yes** to the Guitar Hero question. The first move or pour starts the track. Use the arrow keys, A/D or 1–4 to select a lane, then press Space on the beat. On touchscreens, tap a lane to move and pour. Hold through the end of long pies.
- **Cream Pie Counter** — Choose **No** to the Guitar Hero question. Watch the full intro. The 45-second clock starts with your first pour. Hold Space or touch the screen, then release just before the gold line. Cream rises faster in narrow sections, and a few drops still fall after you let go.

Both games show the controls until your first action. **Best** tracks filled pies and tips separately in this browser. Finish a round with a higher score to see **New Record!** If browser storage is blocked, scores last only until you reload.

## The farm and Hog Cup

**Feeding time in Classic** — A friend drops you off at the farm. Press **Space** or tap **Skip** to skip the drive. The three pigs are asleep on straw by the barn. Follow the arrow inside, take the basket in your right hand and bring the apples to a pig. Your left hand is free to light a cigarette. When the pig turns around, sidestep the jet while you draw your revolver. Pause and choose **Skip Intro** to go straight to the ambush. Retrying after a defeat also starts there. Winter Edition goes straight into its usual fight.

**After the fight** — The barn doors slide open after the third pig in Classic or after Santa in Winter Edition. When the camera returns, follow the gold arrow inside. Walk around the vehicle to find a family photo on the workbench. Take it along to see it again on the results screen. Board the motorcycle in Classic or the sleigh in Winter Edition to ride through the farm gates and finish level 1. The results show fight time, shots fired and coins collected. Each character prints with a short grunt.

**Hog Cup · Level 2** — Finish Classic on the motorcycle and choose **Continue to Level 2** on the stats screen. Race three pigs for two laps. Hold W for throttle, brake with S and steer with A/D. Swing to the right with Space or a click, smoke with C, toggle the soundtrack with M and pause with Esc. After a crash the rider gets back on the bike while the race continues.

**Revolver and left hand** — In both editions each shot leaves an empty chamber in the cylinder. Watch it swing out and refill on reload. Press C or tap the cigarette to light it. The player takes an initial draw, exhales and returns the cigarette to the left hand. Hold the same control to take each of three more draws. Release to exhale. The player flicks the butt away after the last one. In Winter a quick second tap throws it early, and either throw can ignite fuel.

**Silent Night, Violent Night** — Choose Winter Edition for five extra weapons, destructible presents, frozen ponds and a fourth boss outside the barn. [Winter weapons and survival guide](docs/violent-night.md)

**Wounds and retro splashes** — Bullet holes follow moving skin and stay until death. Bleeding tapers off over 8–12 seconds. Both editions use stepped droplets and pixelated stains. Press C or tap the cigarette beside the health bar to light up. A direct vomit or rear jet hit puts it out, even during damage immunity. You can relight after the hiss. Press the button again in Winter to flick a lit cigarette into the yard.

**Classic and Winter Edition** — Start on the original farm with three adaptive Jungle DnB tracks, or play in the snow with Pig Bells. Both editions share HOG SPIN and a revolver hand that changes as health falls. [Compare editions and learn how to play HOG SPIN](docs/editions.md)

**Roll & Pull** — Watch for the crouch. The pig shifts its weight, folds its legs, rolls shoulder to shoulder and rocks back onto its hooves. Aim at the moving mouth during the pull. [Watch the roll](previews/roll.mp4)

**Liquid attacks** — Dodge the three arcing bursts. The rear jet starts at full pressure, then sputters and falls short. [Mechanics and screenshots](docs/liquid-spray.md)

**Christmas update** — Santa hats, falling snow, a frosted barn and a metal version of Jingle Bells led by pig honks. [Winter rendering](src/winter.ts) slows down snowfall when reduced motion is enabled.

Once the fight starts, close the distance to break the gold targets, then decide which special attack you want to face in the last round. Each kill makes the survivors angrier. The final pig needs a precise shot at the pulsing red target.

A single-player WebGL 2 shooter for desktop and landscape phones. Contains graphic gore, loud gunfire and animal screams.

![The Christmas farm](previews/christmas.png)

## Farm controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | WASD | Left thumb pad |
| Aim | Mouse, right drag or arrows | Drag on the right |
| Take the apples in Classic | E near the basket | TAKE APPLES |
| Shoot | Left click or hold | Press Fire and drag to track |
| Switch weapon in Winter | Q or 1–6 | Tap the weapon name |
| Reload | R | Reload |
| Light cigarette | C or cigarette button | Cigarette button |
| Draw | Hold C, release to exhale | Hold the cigarette button, then release |
| Flick early in Winter | Tap C again | Tap the cigarette again |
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
| [loading.css](src/loading.css), [classic-textures.ts](src/classic-textures.ts) and [winter-outfit.ts](src/winter-outfit.ts) | Loading screen, menu textures and seasonal costumes |
| [television.ts](src/television.ts), [factory.ts](src/factory.ts) and [cream-counter.ts](src/cream-counter.ts) | Level 5 tape, Pie Shift and Cream Pie Counter |
| [slots.ts](src/slots.ts), [cabinet.ts](src/cabinet.ts) and [slot-art.ts](src/slot-art.ts) | Coins, payouts, 3D cabinet, reel textures and symbols |
| [weapon.ts](src/weapon.ts), [grip.ts](src/grip.ts) and [rewards.ts](src/rewards.ts) | Revolver, changing hands, healing and electricity |
| [art.ts](src/art.ts), [retro.ts](src/retro.ts) and [rig.ts](src/rig.ts) | Farm, face meshes, rendering and skeletal poses |
| [view.ts](src/view.ts) and [remains.ts](src/remains.ts) | Camera, ground waves, wounds, debris and collisions |
| [audio.ts](src/audio.ts) and [music.ts](src/music.ts) | Web Audio effects, the winter loop and Classic playlist |
| [art/blender](art/README.md) | Editable Classic and Winter scenes, linked source libraries and GLB export |
| [src/assets](src/assets/) and [scripts](scripts/) | Runtime media, asset preparation and test runner |
| [tests](tests/) and [previews](previews/) | Automated checks and gameplay stills |

## Deploy

[GitHub Actions](https://github.com/StanislavMyakishev/hryapa/actions/workflows/pages.yml) builds the game and runs fast tests first. On `main`, the current commit can then publish to [Cloudflare Pages](https://triple-trouble-piglets.pages.dev/). The eight parallel [browser checks](docs/testing.md#continuous-integration) follow deployment. If a browser job fails while its release is still live, Actions restores the most recent earlier production deployment with a successful main workflow. The workflow stays red and Git history stays unchanged. If no verified deployment exists or the API fails, inspect the rollback job and use the Cloudflare dashboard. Cancelled runs do not trigger recovery. Pull requests skip deployment and run browser checks immediately after the build.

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
