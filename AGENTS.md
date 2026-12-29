# Working on Triple Trouble

Write all documentation and comments in English. This includes Markdown files,
source code, tests, scripts, configuration files and generated file headers.

## Get started

This is a TypeScript, Three.js and Web Audio game built with Vite. Use Node.js
22 or later and npm. The runtime assets are checked in. A clean checkout needs
no API keys or separate copy of Hryapa-2.

- Use `git status --short --branch` before editing. Work on a feature branch
  based on `main`. Keep unrelated local changes out of commits.
- Run `npm ci` when dependencies are missing or the lockfile changes.
- Start the dev server with `npm run dev`. Use the URL printed by Vite.
- Run `npm run build` for both `dist/` and the self-contained
  `Triple Trouble.html`. Use `npm run preview` to test the hosted build.
  For a phone on the same trusted Wi-Fi, serve only `dist/` on the computer's
  LAN address, for example `python3 -m http.server 5185 --bind <LAN-IP> --directory dist`.
  Rebuild after edits and refresh the phone.

## Find the right module

| Area | Start here |
| --- | --- |
| Menus, pause, input and frame loop | `src/main.ts`, `index.html`, `src/hud.ts`, `src/style.css`, `src/meters.css` |
| Game state, damage, movement and collisions | `src/sim.ts`, `src/yard.ts`, `src/roll.ts`, `src/spray.ts` |
| Classic arrival and feeding | `src/arrival.ts`, `src/arrival-view.ts`, `src/feeding.ts`, `src/sleep.ts`, `src/pigsty.ts`, `src/apples.ts` |
| Winter rules and visuals | `src/night.ts`, `src/winter.ts`, `src/holiday.ts` |
| Camera, environment and pig models | `src/view.ts`, `src/art.ts`, `src/retro.ts`, `src/rig.ts`, `src/shapes.ts` |
| Weapons, hands and smoking | `src/weapon.ts`, `src/revolver.ts`, `src/classic-hands.ts`, `src/cigarette.ts`, `src/smoking.ts` |
| Coins and HOG SPIN | `src/slots.ts`, `src/cabinet.ts`, `src/rewards.ts` |
| Barn, keepsake, exit and stats | `src/barn.ts`, `src/keepsake.ts`, `src/departure.ts`, `src/cockpit.ts`, `src/stats.ts` |
| Sound, music and transitions | `src/audio.ts`, `src/music.ts`, `src/feeding-audio.ts`, `src/ride-audio.ts` |

## Adding a feature

- Check [edition behavior](docs/editions.md) first. Fresh Classic starts in
  the car, continues to the feeding task and then enters combat. A retry skips
  the errand. Winter begins in combat. A bare `new Game()` starts in combat
  for simulation tests. The menu in `main.ts` chooses the actual opening.
- Keep gameplay in the fixed 1/60 s simulation. Use phase-specific time for
  cutscenes, menus and the barn. The score clock counts combat only. Keep
  rendering and browser input separate from the simulation.
- Share world coordinates and bounds between meshes and movement. For new
  obstacles check corners, jumping, knockback, pulls and the paths to the
  barn and collectibles. Verify the other edition has no invisible barriers.
- Support keyboard/mouse and landscape touch. Check pointer lock, pause,
  resume, reduced motion and return to menu. Keep the crosshair clear.
  Verify that held input survives transitions where control should continue.
- Follow the low-poly world and pixel-art HUD style. Reuse geometry and
  materials, batch static props, and avoid per-frame texture creation.
  Match the camera to the displayed canvas when Safari changes its size.
- Pause audio with gameplay. Stop old sources on skip, replay or edition
  change. Guard asynchronous loads against stale scenes.
- Put runtime media in `src/assets/` and record its origin in
  [the asset guide](src/assets/README.md). Check hosted and offline loading.
  Keep local generation files, temporary captures and credentials out of Git.

## Game version

- Bump the game version once per player-facing update. Keep the same number for
  follow-up edits in that PR. Skip documentation-only and tooling-only changes.
- Check the latest main version and release tags before merging. Use
  `npm version patch --no-git-tag-version` for routine fixes, polish and small
  additions. Reserve minor bumps for substantial features such as a new mode
  and major bumps for a new generation of the game.
- Commit both package files. The bottom-right main menu label reads the version
  from package.json. Verify it shows `vX.Y.Z` in the built game.
- When publishing a release, tag the released main commit as `vX.Y.Z` matching
  that label and use the same tag for the GitHub release.

## Verification

Use the smallest relevant check while iterating. For a change spanning
gameplay and rendering, run the full suite before reporting results.

| Command | Coverage |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm test` | Simulation, slots, weapons, music and display |
| `node scripts/test-all.mjs controls` | Desktop, touch, offline sky and mobile WebKit |
| `node scripts/test-all.mjs combat` | Shots, poses, menu, winter audio, wounds and rolls |
| `node scripts/test-all.mjs campaign` | Spray, death, barn exit and edition transitions |
| `npm run test:all` | Fresh build, unit tests and all browser groups |

Install browsers with `npx playwright install chromium webkit`. Build before
running an individual browser group. The runners manage their own servers.
See [testing](docs/testing.md) for individual scripts and manual device checks.

For a late-game scene, arrange state in a test using the dev-server module
imports in `tests/editions.mjs` or `tests/death.mjs`. Keep forced kills,
teleports and time controls in tests. Verify the real menu path separately.
Register new browser scenarios in `scripts/browser-suites.mjs` and update
the test guide. Report browser emulation and physical-device results separately.

Before sharing, inspect the diff, run `git diff --check` and confirm the PR
targets `main`. Include how to test the feature and any remaining limitations.

As the final step before opening a pull request, compare the root
`README.md` with the game and project as they stand on the branch. Correct
any outdated information and include those changes in the PR. Leave the
file unchanged if it is already accurate.
