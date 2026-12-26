# Testing Triple Trouble

From the repository root on macOS or Linux, install the locked packages and the two Playwright browsers.

```sh
npm ci
npx playwright install chromium webkit
npm run test:all
```

On Linux machines missing browser libraries, use `npx playwright install --with-deps chromium webkit`. The full runner needs WebGL 2, local loopback ports and a writable `/tmp`. It builds the game, runs the simulation, starts a Vite preview for the production tests and finally starts a dev server for the instrumented sequences. It closes the servers when the tests finish. Screenshots and recordings go to `/tmp` and can be overwritten by the next run.

## Profiling

Run `node scripts/profile.mjs` to compare nine fixed views and the cost of a close-range hit in mobile WebKit. See the [performance baseline](performance.md) for the setup, findings and limits of the measurements.

## Continuous integration

The build job runs `npm run build` and `npm test` every time. Three parallel jobs share its hosted and offline builds. The final `test` check requires the build and every browser suite to succeed. A new push to the same PR cancels the previous run.

To reproduce a single job locally, run `npm run build` and then one of these commands.

| Command | Coverage |
| --- | --- |
| `node scripts/test-all.mjs controls` | Desktop and touch controls, offline sky and mobile WebKit |
| `node scripts/test-all.mjs combat` | Shooting, poses, menu captures, winter audio, wounds and roll |
| `node scripts/test-all.mjs campaign` | Liquid attacks, death, barn exit and both editions |

On a PR, a suite can reuse a previous success only when its input key matches exactly. The key covers the built files, runner image, architecture, Node and npm versions, and all tracked files except the root README, Markdown in `docs/` and the other suites' browser entry points. Editing `tests/poses.mjs` invalidates combat. Editing game code, assets, the lockfile or shared test tools invalidates all three. The cache holds a success marker for each suite. Deployment always uses the current run's build.

Use **Re-run all jobs** to force a fresh run. Pushes to `main`, manual runs and local `npm run test:all` also run every suite from scratch. Register each new browser scenario in [browser-suites.mjs](../scripts/browser-suites.mjs). CI checks for missing or duplicate entries before starting the browser jobs.

## Run one check

Run `npm run build` first for the offline and production tests. For checks marked preview, start `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` in another terminal. For the editions, wounds, liquid, roll and death sequences, use `npm run dev -- --host 127.0.0.1 --port 5181 --strictPort`.

| Command | Target | What to check |
| --- | --- | --- |
| `npm run typecheck` | TypeScript | Source types and module paths |
| `npm test` | [Simulation](../tests/sim.spec.ts), [display](../tests/display.spec.ts), [slots](../tests/slots.spec.ts), [weapon](../tests/weapon.spec.ts) and [music](../tests/music.spec.ts) | Resolution recovery, distant head detail, feeding route, first attack and dodge, coin routes, payouts, hand stages, sight clearance, music transitions and cleanup. All six kill orders, armor, range, reload, ordinary play, defeat, reset, jumping, turning, suction, acid, cover and debris collisions |
| `npm run test:e2e` | [Offline desktop and touch preview](../tests/browser.spec.ts) | Title, fullscreen by icon, mobile manifest and icons, start, move, fire, zoom, pause, resume and return to menu |
| `node tests/sky.mjs` | Offline | Count black pixels in the sky near the fence. Inspect `sky.png` on failure. |
| `node tests/webkit.mjs` | Preview | Rapid taps, firing, viewport scale, canvas resizing without a window resize and pause in mobile WebKit |
| `node tests/shooting.mjs` | Preview | One click spends one round and plays the revolver sample. Review `shot.webm`, `shot.png`, `impact33.png` and `drip.png`. |
| `node tests/poses.mjs` | Preview | Jump, landing, roll and shockwave cues. Inspect `jump.png`, `impact.png`, `roll.png`, `wave.png` and their mobile counterparts. |
| `node tests/check.mjs` | Preview | Capture `title.png` and `fight.png` for visual review. This is a capture tool. |
| `node tests/christmas.mjs` | Preview | Check the seasonal title capture and one 32-second pig-honk music loop. |
| `node tests/editions.mjs` | Dev only | Classic on desktop and touch. Check the car ride, subtitles, pause, fade to the farm, sleep animation and sound, cigarette and basket, first jet and combat music. Check the cabinet, rewards, death voice and a clean Winter restart. Inspect `/tmp/hryapa-*.png`. |
| `node tests/wounds.mjs` | Dev only | Inspect `bleed39.png` and `smoke39.png`. Check jump, roll, persistence and cleanup. |
| `MOBILE=1 node tests/liquid.mjs` | Dev only | Inspect the liquid captures in landscape with touch controls. |
| `node tests/roll.mjs` | Dev only | Measure hoof and body clearance, knee movement and reset. Inspect front and side captures in `/tmp/roll37-*.png`. |
| `node tests/liquid.mjs` | Dev only | Capture the triple spray and compare jet speed at full pressure and cutoff. Inspect `spray-front.png`, `spray-side.png`, `spray-floor.png`, `rear-pressure.png`, `rear-tail.png` and `rear-runoff.png`. |
| `node tests/death.mjs` | Dev only | Three cries, winter blackout, Santa fight, 144 pieces with shadows and ground stains through the exit, automatic door opening, camera return, walk inside, photo pickup, pause during the wipe and sleigh ride, open farm gate, typed stats with one grunt per character and clean replay with one music loop. Inspect `burst34.png`, `settled34.png`, `santa40.png`, `death34.webm`, `barn-*.png` and `sleigh-*.png`. |

For a deployed site, use the [production checks](../README.md#deploy). Setting `GAME_URL` on an individual browser test overrides its default target. The editions, death, roll and liquid tests import development modules and need the dev server.

## Manual release checks

- [ ] On a physical iPhone in Safari, rotate to landscape and show or hide the browser bars. Check that the view keeps its proportions and attack captions stay above the bottom controls. Hold movement while aiming, tapping Fire and jumping. Verify that controls remain reachable and page scale stays fixed.
- [ ] On Android, check the same gestures and try a headset. Listen through a full music loop and a kill. Pause, resume, mute and restart.
- [ ] On desktop, check pointer capture, Escape, fallback arrow aiming and the downloaded offline HTML with networking disabled.
- [ ] Test reduced motion, a jump near the fence and gunfire from behind the barn. Check close and distant hit feedback.
- [ ] Play several rounds on a phone to look for heat, frame drops, audio stacking and debris left after restart.

Emulated browser tests do not establish physical-device performance. The source of the gameplay goals and the separate reference checklist are in [the concept brief](concept.md).
