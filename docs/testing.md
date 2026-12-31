# Testing Triple Trouble

From the repository root on macOS or Linux, install the locked packages and the two Playwright browsers.

```sh
npm ci
npx playwright install chromium webkit
npm run test:all
```

On Linux machines missing browser libraries, use `npx playwright install --with-deps chromium webkit`. The full runner needs WebGL 2, local loopback ports and a writable `/tmp`. It builds the game, runs the simulation, starts a Vite preview for the production tests and a dev server for the instrumented sequences. It closes the servers when the tests finish. Screenshots and recordings go to `/tmp` and can be overwritten by the next run.

## Hog Cup motorcycle circuit

Use `npm run dev` or open the standalone `Triple Trouble.html` from
`npm run build`. Finish Classic and ride the motorcycle through the gate.
Choose **Continue to Level 2** on the results screen. The race has no
separate page or menu shortcut. Check that defeat, pause, and Winter
results offer no way to continue to the race.

- Hold W or the touch throttle through the three start tones. Verify that
  all three numbered bikes launch together, the timer starts at green, and
  the first crossing under the arch leaves the lap counter at 1/2.
- Verify silence from the music channel during the countdown, then listen
  for the guitar at green. M or the music button toggles the song independently
  of engine and hit sounds. Check quieter music during a fall or threat, pause
  and resume, fade on finish and one new playhead after restarting.
- Check direction and recommended speed against the track map. Slow with S,
  turn with A or D, take the inside kerb and accelerate on exit. Check the
  narrow bridge, the marked jump and the downhill braking zone on both laps.
- Slipstream a rival. Close from the left, hit with Space or a primary click
  and check that the same pig gets up and rejoins. Hold C during an overtake.
- Let a pig hit you or strike a barrier at speed. During the fall, verify
  the clock and the other bikes keep moving. Pause, resume, watch the rider
  stand, run back and mount. Check brief protection and cigarette continuity.
- Cross the timing line twice after the start. Check places, times for
  finishers and remaining metres for riders still on course. R resets the
  whole grid. Check the touch controls in landscape and reduced motion.
- Run the simulation in `tests/unit/race.spec.ts` with `npm test`. The controls
  suite runs `tests/browser/race.mjs` for the new entry point in WebKit.

## Profiling

Run `node scripts/profile.mjs` to compare nine fixed views and the cost of a close-range hit in mobile WebKit. See the [performance baseline](performance.md) for the setup, findings and limits of the measurements.

## Focused checks

- `npx playwright test tests/unit/duel.spec.ts` runs the duel simulation. The runner discovers all specs in [tests/unit](../tests/unit/) automatically.
- `node scripts/test-all.mjs finale` follows the solo pig through the winning duel. `node scripts/test-all.mjs endings` covers the throw, defeat, retry, bartender and cabinet outcomes.
- `node scripts/test-all.mjs editions-touch` runs just the touch path. The local `campaign` group runs both devices.
- The [shared frame clock](../tests/support/frames.mjs) advances only the callbacks queued for the current frame. The audio and game code still run. The HTML rehearsal URLs below remain stable.

On macOS the [headless Chromium launcher](../tests/support/chromium.mjs) enables Metal. Up to two isolated browser processes share the local servers. The longer real-time factory checks start first. Use `HRYAPA_SOFTWARE=1 npm run test:all` to force serial software rendering. Other platforms and CI keep the serial software path within each job. A failed scenario still fails the run, and the runner waits for the other active browser to close before shutting down the servers.

## Continuous integration

The build job runs the cache and rollback tests, `npm run build` and `npm test` every time. Twelve parallel browser jobs follow. The final `test` check requires the build and every browser job to succeed. A new push to the same PR cancels the previous run.

For a fresh browser run, **Prepare Playwright** installs the locked npm packages. Chromium-only jobs try the headless shell with the runner's installed libraries and install missing Linux dependencies if launch fails.

The `devices` job pulls the official Playwright image matching the version installed by `npm ci`. **Run browser suite** starts Vite and runs the tests inside that image using its Chromium, WebKit and Linux libraries. The container shares the checkout, npm packages and game build with the runner. A reused result skips the image pull and test run.

Local browser checks run silently. Headless Chromium uses a silent output device so its audio clock keeps advancing even when the host device stalls. In WebKit, [the test page](../scripts/silent-audio.mjs) routes live Web Audio through a final zero-gain node and mutes media elements. Audio tests still observe decoding, scheduling, looping and stopping. The game's own sound preference is unaffected.

Use `node scripts/test-all.mjs <name>` with a job name to reproduce one CI job or with a local group to run the related checks together. Run `npm run build` first for jobs that use the preview or standalone HTML. The dev-only jobs start Vite from source and skip the artifact download.

| Local group | CI job | Coverage |
| --- | --- | --- |
| `controls` | `input-1`, `input-2` | Two Playwright shards covering offline desktop and touch preview |
| `controls` | `devices` | Offline sky, mobile WebKit and the motorcycle race |
| `controls` | `factory` | Level 5 menus, both mini-games, Pie Shift music and effect levels, playback and records |
| `combat` | `weapons` | Shooting, menu captures, Winter audio, wounds and roll |
| `combat` | `attacks` | Windowed mouse look after Skip Intro, spin and Corrida |
| `combat` | `finale` | Solo pig, apple returns, duel, impact and sky transition |
| `combat` | `poses` | Desktop and touch jump, impact, roll and shockwave cues |
| `campaign` | `story` | Liquid attacks, death and barn exit (dev only) |
| `campaign` | `endings` | Tiebreaker, defeat, retry, bartender, Classic HOG SPIN, disco and jackpot |
| `campaign` | `editions-desktop`, `editions-touch` | Classic and Winter transitions, camera settings, Winter HUD and crates on each device |

Running `node scripts/test-all.mjs` without a name runs the complete browser suite once. Use `node scripts/ci-matrix.mjs` to validate the assignment and print the CI matrix.

### Reusing browser checks

Each job summary shows whether the suite ran, reused its exact success marker or matched a passing PR run. Each key covers the suite inputs, hosted files, standalone HTML, runner OS, architecture, image, Node and npm versions. Each cache entry holds just a success marker.

- A change to `tests/browser/shooting.mjs` invalidates only `weapons`. A change to `tests/browser/browser.spec.ts` invalidates both input shards. Each shard has its own cache key.
- Documentation, previews, the profiler and standalone unit test edits can reuse browser results. All unit tests still run.
- Changes to game code, assets, the workflow, dependencies, shared test helpers or an unrecognized input invalidate all jobs. Assign each new browser script to exactly one suite in [browser-suites.mjs](../scripts/browser-suites.mjs).

[GitHub scopes PR caches to their merge ref](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#restrictions-for-accessing-a-cache). On a cache miss after merging, [ci-reuse.mjs](../scripts/ci-reuse.mjs) looks up the PR that produced the exact commit on `main`. It checks the source repository, branch and head SHA, the workflow and its overall result, the individual job and its successful `Verified` step.

If the final PR job used a cache hit, the lookup checks the ten most recent successful PR runs for that branch. It requires a successful execution of the same suite with the exact key. A missing match, failed check or unavailable API triggers a fresh browser run. The job never imports a PR artifact. Deployment always uses the new build from `main`.

Use **Re-run all jobs** or a manual workflow dispatch to force fresh browser checks. A local `npm run test:all` always runs the complete game suite. Use `node --test scripts/ci-reuse.test.mjs` for the separate workflow checks.

## Run one check

Run `npm run build` first for the offline and production tests. For checks marked preview, start `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` in another terminal. For the editions, wounds, liquid, roll, spin, Corrida and death sequences, use `npm run dev -- --host 127.0.0.1 --port 5181 --strictPort`.

| Command | Target | What to check |
| --- | --- | --- |
| `npm run typecheck` | TypeScript | Source types and module paths |
| `npm test` | [Simulation](../tests/unit/sim.spec.ts), [route](../tests/unit/farm-route.spec.ts), [barn jobs](../tests/unit/barn-chores.spec.ts), [target practice](../tests/unit/range.spec.ts), [duel](../tests/unit/duel.spec.ts), [finale](../tests/unit/finale.spec.ts), [spin and Corrida](../tests/unit/spin-corrida.spec.ts), [Winter](../tests/unit/winter.spec.ts), [display](../tests/unit/display.spec.ts), [slots](../tests/unit/slots.spec.ts), [weapon](../tests/unit/weapon.spec.ts), [movement](../tests/unit/movement.spec.ts) and [music](../tests/unit/music.spec.ts) | Resolution recovery, distant head detail, feeding route, interrupted sweeping and repair, compression readings, ratchet strokes, valve replacement, seat cleaning and diagonal tightening, Classic hay collisions and Winter clearance, pickup at the gate, practice range collisions and shot placement, return in fog, first attack and dodge, Classic drops and payouts, Winter barn cover, hand stages, wrist limits, barrel clearance, sprint stamina, planted feet, trigger timing, lens projection, music transitions and cleanup. All six kill orders, Classic throat timing and damage, Winter armor, range, reload, ordinary play, defeat, reset, jumping, turning, suction, acid, cover and debris collisions |
| `npm run test:e2e` | [Offline desktop and touch preview](../tests/browser/browser.spec.ts) | Title, fullscreen by icon, mobile manifest and icons, start, move, fire, interrupt a Classic reload after one round, check for unwanted attack captions, zoom, toggle the Classic HUD and switch Fisheye across editions, check stage-specific How to Play tips, resume and return to menu |
| `node tests/browser/sky.mjs` | Offline | Count black pixels in the sky near the fence. Inspect `sky.png` on failure. |
| `node tests/browser/webkit.mjs` | Preview | Loading with delayed pig models and Winter outfits, rapid taps, firing, viewport scale, canvas resizing and pause in mobile WebKit |
| `node tests/browser/shooting.mjs` | Preview | One click spends one round and plays the revolver sample. Review `shot.webm`, `shot.png`, `impact33.png` and `drip.png`. |
| `node tests/browser/poses.mjs` | Preview | Jump, landing, roll and shockwave cues. Inspect `jump.png`, `impact.png`, `roll.png`, `wave.png` and their mobile counterparts. |
| `node tests/browser/christmas.mjs` | Preview | Capture `title.png` and `fight.png` in the same visit. Check the seasonal title, stereo Winter master and first 16-second loop. Set `GAME_URL` to the standalone HTML file URL to check offline playback. |
| `node tests/browser/race.mjs` | Dev only | Classic motorcycle departure, Level 2 access, countdown, music, controls, recovery, two laps and restart in WebKit. |
| `node tests/browser/editions.mjs` | Dev only | Classic on desktop and touch. Check the car ride, subtitles, fade to the farm, sleep animation and sound, lighter grip and cigarette. Check the open hand before the first click and the gold outline on the nearest apple. Pause with an apple in hand. Pick the apples out of order and verify the camera and basket stay still even without pointer lock. Check the pigs wake and return to sleep. Clip on the camera at the shooting table, fire, reload and leave mid-reload and check the transition back to normal vision. [Sweep all four sections and repair the bike](../tests/support/barn-chores.mjs) using mouse and touch. Check both gauge readings, remove the cover, use the spring compressor, flip the head, service the valve, reassemble the parts and check the headlight. Watch the checklist clear. Board the car, pause the ride, check the return trip subtitles in fog and take the next morning's basket to check the first jet and combat music. Check the cabinet, rewards, wounded reload grip, stereo finale mixes, reaction snorts, photo turn and pocket insertion, then a clean Winter restart. Test Shift, both stick thresholds, right-click aiming and all six Winter weapons. Inspect `/tmp/hryapa-*.png`. |
| `node tests/browser/hog-spin.mjs` | Dev only | Check the diagonal flight, buried cabinet and countdown alignment with the boss bars. Shoot the tilted right reel. Pause and resume the disco track, then start a fresh run and check the jackpot turret and cabinet breakup. |
| `node tests/browser/wounds.mjs` | Dev only | Inspect `bleed39.png` and `smoke39.png`. Check jump, roll, persistence and cleanup. |
| `MOBILE=1 node tests/browser/liquid.mjs` | Dev only | Inspect the liquid captures in landscape with touch controls. |
| `node tests/browser/spin.mjs` | Dev only | Enter Classic via Skip Intro. Test the gold ring and Fisheye field of view and corner pixels across pause without attack captions, all four legs, the brief throat target, the Move Closer prompt after desktop knockback, reduced-motion touch retreat and recovery. |
| `node tests/browser/corrida.mjs` | Dev only | Check the first death reaction, two locked paths, pause, two keyboard dodges, collision stars and recovery. Repeat with one dodge and check that a hit prevents the stun. |
| `node tests/browser/last-pig.mjs` | Dev only | Check liquid during four jumps, reload, fire at the vest, pause and return one apple per turn. Measure the spinning T-pose, count all 50 apples and verify that each return removes only its own shadow. Check the vest disappears, follow the run from the combat position to the gun rack, the trigger hand, tumbleweed and bartender at the gate, check the barn clock and synchronized draw, then verify the dodge prompt, X-ray, single explosion, revolver bounce and remains in the yard. Sample the sky throughout the victory fade. |
| `node tests/browser/tiebreaker.mjs` | Dev only | Miss the dodge after throwing, wait through defeat, retry with both revolvers in flight and reach the bartender ending. |
| `node tests/browser/roll.mjs` | Dev only | Measure Winter hoof and body clearance, knee movement and reset. Inspect front and side captures in `/tmp/roll37-*.png`. In Classic, check the low air trails, orange tips, blast radius, hidden attack captions and health with and without retreating. |
| `node tests/browser/liquid.mjs` | Dev only | Capture triple spray and compare rear jet speed at full pressure and cutoff. Check that Classic droppings linger without hurting the player and that toxic puddles deal damage until they dry. Inspect `spray-front.png`, `spray-side.png`, `spray-floor.png`, `rear-pressure.png`, `rear-tail.png`, `rear-runoff.png`, `rear-ground.png` and `toxic-puddle.png`. |
| `node tests/browser/death.mjs` | Dev only | Three cries, four music loops, a single blackout cue, Santa fight, victory sting, 144 pieces with shadows and ground stains through the exit, automatic door opening, camera return, walk inside, photo pickup, pause during the wipe and sleigh ride, open farm gate, typed stats with one grunt per character and clean replay with one music loop. Inspect `burst34.png`, `settled34.png`, `santa40.png`, `death34.webm`, `barn-*.png` and `sleigh-*.png`. |

For a deployed site, use the [production checks](../README.md#deploy). Setting `GAME_URL` on an individual browser test overrides its default target. The scripts marked Dev only need the development server and its unbundled modules.

To rehearse the roll on the dev server, open [the roll test](http://127.0.0.1:5181/tests/roll.html) and select Classic. Stand still. Health should stay at 100 through all eight turns and drop to 84 at the explosion. Refresh, select Classic again and hold S or pull the stick back as soon as the dust at your feet starts moving toward the pig. Look for uninterrupted rotation with all four legs tucked in until the pig braces. The streaks should turn orange near the pig and stay pale near the player. They should disappear at the explosion. Keep backing away through the flash. Check that you keep all 100 HP. Use `?pig=0` for Nastya or `?pig=2` for Dilyara.

To try a Classic payout, open the [HOG SPIN rehearsal](http://127.0.0.1:5181/tests/hog-spin.html). Choose **HEARTS**, **MINIGUN**, **DISCO** or **777** and let the last reel stop. Check that the shield absorbs damage, holding fire leaves revolver ammo intact, pausing stops both the lights and the music, and the turret changes targets.

Choose **FREE SPIN** for a first landing two seconds after starting. Watch the machine cross the sky and land at a tilt. The gold HOG SPIN bar should line up with the boss bars once the cabinet is ready. It turns orange for the last two seconds. Approach it and press **E** or tap **SPIN** when the lights come on. Shoot the right reel after the cyan outline appears. On a second run let the seven-second timer expire. The sign, lever and reels should fly apart and the ground should clear. Later drops use the normal combat schedule.

Compare walking and running on both farms. Start on open ground, walk straight, then hold **Shift** for three seconds. Listen for the quick breaths and watch for the return to a walk. Pause and resume during a run. Verify that the player stops and that a pending shot does not fire. Run into a fence, reverse, jump, aim, fire a short click, then reload. Check the [handling timings](movement.md) and repeat with reduced motion. On touch, drag beyond the pad to run, ease back to walk and lift the finger to stop.

In a Classic fight, pause and switch **Fisheye** off. Resume and check that all four corners show the farm and the view returns to 72° before aiming. Move the mouse a little and stop. The weapon should hold its offset without turning the camera. Raise the sights, reload and repeat with **Fisheye** on. Check the setting survives a reload with browser storage enabled. Repeat in landscape with reduced motion and **Aim**. Switch to Winter and check the same lens setting. Raise all six weapons, try a crowbar swing and a throw, then reload the revolver. Verify the downward tilt, one round at a time, early close and the separate Nutcracker reload. Press **B** twice on desktop to check the Winter crosshair and return to the body camera.

To try a throat shot, open [the spin rehearsal](http://127.0.0.1:5181/tests/throat.html) on the dev server and select Classic. Stay still, wait for the landing and aim at the painted plate inside the mouth. A hit should break the plate, shut the jaw and take 30 HP. A second shot should take 12 HP. Compare the red hit mark on the first shot with the smaller, paler one on the second. The regular crosshair should return between shots. Reload the page and let the one-second window expire. Watch the pig tip back its head and swallow the plate. Listen for a single gulp on a miss. Use `?pig=0` for Nastya or `?pig=2` for Dilyara.

To rehearse Corrida on the dev server, open [the test yard](http://127.0.0.1:5181/tests/corrida.html) and select Classic. The fixture removes Stas on the first tick. Use `?lost=0`, `?lost=1` or `?lost=2` to remove Nastya, Stas or Dilyara. On the first gold arrows, hold D for about 0.6 seconds and stop. Dodge right again on the next arrows and turn left to see both pigs stagger and expose their throats. Reload the page and try going left first to make them miss each other.

To jump straight to the Classic duel, open [the showdown](http://127.0.0.1:5181/tests/last-pig.html?duel) and select Classic. Append `&pig=0` or `&pig=2` to change the opponent. Check that the pig starts in the yard, runs to the barn and takes the gun from the rail before the eye close-up on the original face. Look for the plaid sleeve, the tumbleweed by the barn, the bartender at the gate turning his glass and the pig looking at the clock above the barn doors. Check that the hands line up at noon before either gun rises. Both barrels should settle at the same height inside the gate. Check the pig's line and two full cylinders. Append `&part=fire` to skip to the draw. Fire into an oncoming round and look for the sparks. Try a second run without shooting. Dodge the first round and clear the double with one backbend. Shoot during the lean, then save a pair for the pig's recovery. Verify that a single hit kills either shooter and Reload does nothing. Pause during the X-ray and check that the bullet resumes from the same spot. Check that the gun lands beside the remains after the doors open.

Hold Fire from the draw to empty your gun first. Dodge the last incoming shot. Check that the held button does not throw. Use `&part=throw` for repeated attempts. Throw as soon as the prompt appears and dodge the pig's gun to see the bartender. Try again with a delayed throw and check for the revolver in the close-up. Skipping the dodge should lose. Use `&part=bar` to check the silent camera turn, the bartender's shot and his return to the glass. Try reduced motion and landscape touch as well.

Use [the fall rehearsal](http://127.0.0.1:5181/tests/last-pig.html?part=fall) to see all three pigs inspect the fallen farmer. Allow a fatal shot during the draw to see just the survivor. Miss the dodge after throwing your revolver and check that the hand is empty. In both duel losses, check that Skip stays hidden and Space leaves the scene running until the retry screen appears after 4.65 seconds. In the regular fight, pause mid-fall, resume and skip with Space or the touch button. Check that the time is frozen and a normal Classic retry starts with three pigs.

To rehearse the last pig, open [the solo yard](http://127.0.0.1:5181/tests/last-pig.html) on the dev server and select Classic. Stas starts with full health and the player starts empty. Use `?pig=0` for Nastya or `?pig=2` for Dilyara. Check that the windup stays dry and the flood advances from the fence during both turns. It should be halfway in after 1.9 seconds and reach the circle as the jets stop at 3.8 seconds. Check that square brown splashes merge into a trail along the arc. The moving flood should be the only green line on the ground, with no second outline at 22 m. Stay inside the circle and jump on the four sweeps. Check that the pig takes normal damage during the sweeps. As it stands, look for BULLETPROOF on its chest and back. Check that normal and boosted shots spark and ping without removing health. Watch for five upright turns with ten apples per turn. Check that bombs reach the outer lanes as well as the area near the pig. Shoot the apples closest to you, then repeat and move between the growing shadows. Each return should cost the pig 20 HP. Check that the vest disappears as soon as the last apple explodes or returns, that bullets work again and that the flood dries in uneven patches over 1.6 seconds after the attack. The fading patches should be harmless and stay in place when you turn. Pause to check that drying stops, then resume. Refresh to restart.

## Manual release checks

- [ ] Open the [puddle rehearsal](http://127.0.0.1:5181/tests/liquid.html) and choose Classic. Back away as the first spray leaves the pigs. Look for splashes at three distances. Walk into a puddle and check that HP drops by 4 each second. Jump clear, wait for the foam to disappear and walk across the dry stain.
- [ ] Open the [rear blast rehearsal](http://127.0.0.1:5181/tests/liquid.html?rear), choose Classic and sidestep the jet. Stand on the brown drops after landing. Check that they last eight seconds and that HP stays at 100.
- [ ] On a physical iPhone in Safari, rotate to landscape and show or hide the browser bars. Check that the view keeps its proportions and Winter attack captions stay above the bottom controls. Hold movement while aiming, tapping Fire and jumping. Verify that controls remain reachable and page scale stays fixed.
- [ ] In Classic, choose Skip Intro, wait three seconds, then walk straight toward Stas. Check for the gold ring after the triple spray and no text telling you how to dodge. Repeat and leave before the crouch to cancel the spin.
- [ ] In a regular Classic fight, kill one pig. Watch the survivors take turns charging when they have space. Check that the charge stops if another pig dies. On touch, use the stick to leave each marked lane.
- [ ] Reach the last Classic pig through the normal menu. Check rotation at close range and near the fence. Check that both hind hooves stay planted during recoil. Shoot an airborne apple, move clear of the other shadows and verify the blasts start at ground level. A lethal hit should stop the attack immediately. Check that the sun stays hidden as the moon rises, including when you win during a disco.
- [ ] Empty the Classic revolver with fire held. Check that all six rounds load. Fire three shots, reload and tap fire during extraction. All six chambers should fill. Repeat with a fresh press as the first cartridge comes up. Check that four rounds remain. Repeat again and press Reload before that cartridge seats to cancel the early close. Hold fire to shoot when the cylinder locks.
- [ ] On Android, check the same gestures and try a headset. Listen through a full music loop and a kill. Pause, resume, mute and restart.
- [ ] On desktop, check pointer capture, Escape, fallback arrow aiming and the downloaded offline HTML with networking disabled.
- [ ] Test reduced motion, a jump near the fence and gunfire from behind the barn. Check close and distant hit feedback.
- [ ] Play several rounds on a phone to look for heat, frame drops, audio stacking and debris left after restart.

Emulated browser tests do not establish physical-device performance. The source of the gameplay goals and the separate reference checklist are in [the concept brief](concept.md).

## Level 5

The controls group runs `tests/browser/factory.mjs` in Chromium. Check that the timecode sits on one line. Answer **No** to the first question, then use **Back** to return without ejecting the tape. Try the same from the second question. **Back to Menu** stays centred.

- Choose **Yes** twice to open Pie Shift. Wait before moving. The track should stay silent and the hint should remain until the first move or pour. Try arrows and Space, then tap a lane to move and pour. Hold a long pie until the trailing ring arrives. Releasing early or switching lanes breaks the streak. Verify pause, replay, Escape and return to menu.
- Choose **Yes**, then **No** to open Cream Pie Counter. Space and taps during the intro should have no effect. The controls disappear and the 45-second timer starts on the first pour. Release slightly before the line. Check that the last drops settle, that glass shapes change, and that replay resets the timer and tips.
- Finish a round, reload and check the best score on the next title card. A tie or lower score should preserve the record without another announcement.
