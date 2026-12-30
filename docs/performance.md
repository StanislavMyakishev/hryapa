# Triple Trouble performance

## Shared graphics settings

Press **F** or enable the FPS counter from the menu. During play in either edition, `AUTO 5 · 100%` means full quality at the device's normal drawing-buffer size. The percentage is the scale on each axis. A 70% scale draws about 49% of the original pixels. The desktop limit is 1920 × 1080, the touch limit is 1280 × 640 and the software fallback limit is 960 × 414. The CSS controls and HUD retain their size.

[Graphics](../src/render/graphics.ts) supplies one set of steps to the [renderer](../src/farm/view.ts) across all phases and future levels. Each displayed gameplay frame contributes one interval. The fixed 60 Hz simulation, aiming, collision shapes and damage are independent. The adaptive profile normally targets 60 FPS without capping faster displays.

- Step 5 retains the full image. Step 4 still uses 100% resolution. It limits distant grass and fallen leaves to cells within 36 m and uses the existing distant head mesh beyond 19 m on desktop. Close-ups, weapons, terrain and interactive props retain their meshes.
- Steps 3, 2 and 1 use 90%, 80% and 70% resolution and ground ranges of 28, 23 and 18 m. The two lowest steps skip multisampling of the farm. Touch and software already use the compact path.
- The renderer estimates a 30 Hz browser limit from regular frame intervals near 33.3 ms, including in the menu. It needs ten matching intervals, with a penalty of two for each miss. Five consecutive intervals faster than 36 FPS establish a faster clock. Once seen, a slowdown during rendering cannot lower the target. Pausing the game lets the browser cadence be checked again without 3D rendering. This is a timing estimate. A device that renders at exactly 30 FPS from startup can look like a capped browser.
- At the normal target, each half-second window drops its slowest interval. Two consecutive windows below 54 FPS, or one below 40, lower quality by one step. Five consecutive windows above 58 FPS recover one step. If an upgrade fails within four windows, the next attempt needs twenty stable windows. With a 30 Hz clock the same checks use 27, 20 and 29 FPS respectively. The menu restores full quality. The counter always shows the measured FPS.
- Classic, Winter and future levels share the same pixel budget, steps, timing and world multisampling. Winter scales the flake count with the drawing buffer while preserving the storm buildup. Reduced motion keeps its fixed 950 flakes.

New levels using the shared draw path inherit the adaptive profile. Feed `graphics.current.groundRange` into any new decorative batches and invalidate cached visibility when the range changes. Keep gameplay objects visible at every step. Only the renderer samples the controller. A new scene or a new phase should reuse the current settings.

For a visual regression check run the fixed-camera benchmark below. It passes 1/60 s per frame to hold full quality. To check transitions, the display tests feed slow and fast intervals and the browser suite checks the counter in both editions.

## Results

The comparison uses `ca10e67` as the baseline on an Apple M4 Pro with Node 26.13.1 and Playwright WebKit 26.0. Both builds used the same mobile detail settings, a landscape 844 × 390 CSS viewport, DPR 3 and an 896 × 414 drawing buffer. Physical iPhone frame pacing, sustained GPU time, thermal throttling and memory pressure remain unmeasured.

| Measurement | Baseline | Optimized |
| --- | ---: | ---: |
| Close-range hit, median of 50 warm calls | 15 ms | 7 ms |
| Close-range hit, p95 | 16 ms | 8 ms |
| Triangles submitted in the car | 202,014 | 129,750 |
| Triangles submitted inside the barn | 244,814 | 155,078 |
| Triangles submitted in Classic combat | 313,314 | 295,290 |
| Triangles submitted in Winter combat | 396,580 | 374,860 |
| Menu requests before selection, uncompressed | 5.95 MB | 3.29 MB |
| Decoded Classic audio | 24.2 MiB | 22.2 MiB |
| Peak across the Classic drive | 75 ms | 36 ms |
| First Classic barn frame during the drive | 75 ms | 15 ms |
| Peak during the camera turn around 10 s | 66 ms | 28 ms |
| First Winter fight frame | 190 ms | 92 ms |

The last four rows measure work inside a single animation callback in a fresh local production session. Shader preparation now runs across menu and approach frames. The new drive peak occurs during photo upload at about 5 s. The first menu and Winter frames still exceed a 60 Hz frame budget. Callback durations vary with driver and cache state.

The renderer skips geometry outside the camera, reuses posed vertices within a single hit and updates the affected terrain bands and active particle buffers. It keeps the same models, textures, resolution policy, simulation rate and effects. The barn prepares only the selected vehicle and builds any missing parts immediately on Skip.

We compared rendered WebGL canvases with a fixed random seed, camera and game state in 22 views on both landscape touch and desktop WebKit. We also compared 25 full screens per viewport with CSS transitions and animations disabled. These included the six Winter weapons, reload, photo, both dashboards and a Classic to Winter switch. All 44 canvas captures and 50 full screens matched byte for byte. The wave calculation also matched the original heights and normals across 960 sampled frames on the two terrain grids.

## Baseline investigation

The following observations and experiments describe the original build.

### 1. Reuse posed vertices within one hit

[The hit handler](../src/main.ts) calls [mark](../src/farm/combat/impact-view.ts) to place a wound. It recomputes a bounding sphere and casts a ray against the posed body and face. The full-detail body has 15,145 vertices and 72,264 triangle indices. The head has 18,721 vertices and 110,592 indices. Adjacent triangles repeatedly ask Three.js to pose the same vertices. A single [Winter attack](../src/farm/winter/night.ts) can trigger several hits.

The baseline median for one close-range `mark` was **15 ms** across 50 warm calls. At 60 Hz a whole frame has 16.67 ms. The combat simulation, audio and rendering still have to run.

A separate in-memory WebKit experiment alternated 64 calls per variant. Reusing the computed vertex coordinates for the duration of a single hit changed the median from **16 to 6 ms** and p95 from **17 to 7 ms**. Across 72 paired rays in Classic and Winter, the ordered intersections, triangle IDs, distances and impact points matched exactly, including 12 fallback cases with no mesh intersection. This experiment measured the wound calculation alone.

Use reusable double-precision scratch storage scoped to each mesh and query. Keep the current index buffer, morph weights, skeleton, side tests and hit order. Invalidate between shots and before animating wounds. Test multiple hits per attack, moving limbs, blinking, rolls, Santa, the detail threshold and [wound attachment](../tests/browser/wounds.mjs).

### 2. Smooth first use of the barn and weapons

On a fresh local production build the first menu frame callback took 192 ms in both sampled sessions. The first Winter fight callback took 190 ms. In Classic the largest callback during the drive took **75 ms at 8.23 s**. [The renderer](../src/farm/view.ts) starts drawing the workshop at 65% of the 12.5 s drive, or 8.125 s. [The barn constructor](../src/farm/barn/barn.ts) builds both vehicles synchronously along with the props and lamps.

An isolated Node experiment measured median warm barn construction at 41.9 ms for both vehicles, 26.3 ms for Classic alone and 28.5 ms for Winter alone. Visible geometry and transforms matched. This excludes shader compilation and GPU uploads. Prepare the required model and materials incrementally during the trip, with an immediate fallback on Skip. Check the first rendered frame, vehicle shadows, edition switches, photo and departure. Profile the first Winter frame separately before choosing a shader warmup strategy.

### 3. Cull offscreen bodies conservatively

[The animated bodies](../src/farm/rig.ts) have frustum culling disabled. They submit 72,264 triangles in total even when the camera faces away. In a separate WebKit experiment, hiding only those bodies in four views produced byte-identical RGBA buffers. A front-facing control produced a different image, as expected.

| View | Original triangles | With offscreen bodies hidden | Reduction |
| --- | ---: | ---: | ---: |
| Car facing trees | 202,014 | 129,750 | 35.8% |
| Inside the barn | 244,814 | 172,550 | 29.5% |
| Classic facing away | 204,780 | 132,516 | 35.3% |
| Winter facing away | 216,960 | 144,696 | 33.3% |

These are submitted triangle counts. The experiment used known camera positions. A production fix needs conservative animated bounds and tests along the edge of the viewport. Keep animations running while culled so a turn immediately restores the correct pose.

Two other costs merit targeted measurements. [Roll effects](../src/farm/combat/attack-effects.ts) raise average draw calls from 126 to 290. Batching transparent pieces must preserve their blend order. Ground waves scan 21,307 mobile terrain vertices and dirty the full position and normal arrays, about 511 KB per active frame. Measure coalesced update ranges for both the previous and current rings. Verify the terrain returns to its original shape.

### 4. Defer assets that the menu never displays

The hosted build served locally without HTTP compression requested 5,951,584 bytes before edition selection, excluding internal blob URLs. Three images account for **2,669,115 bytes (44.8%)**. The [family photo](../index.html) is 2,281,880 bytes and the [two dashboard strips](../src/farm/barn/cockpit.ts) total 387,235 bytes. Moving those requests later reduces menu traffic. Compression and cache state will change actual network transfer.

Prepare the photo for the first barn view, including an immediate skip. Check [the texture loader](../src/farm/barn/photo.ts) for an image with no source yet. Load the selected dashboard before departure. The standalone HTML embeds all assets, so deferral there can save decode work but leaves the file size unchanged.

WebKit decoded about 24.2 MiB of audio samples on entry into Classic and 8.9 MiB in Winter at 44.1 kHz. This measures the volume decoded. Actual heap use may differ. [The shared audio initialization](../src/audio/audio.ts) fetches 140,444 bytes of Winter cues even in Classic. Load them on first Winter use. Release the [car audio reference](../src/audio/feeding-audio.ts) after natural completion as well as on skip. Keep the current seamless music scheduling until measurements justify changing it.

## Repeat the measurements

After [installing test dependencies](testing.md), run `node scripts/profile.mjs` from the repository root. The script runs a local Vite server and samples the actual renderer in WebKit. It warms each view for 10 frames, then collects 60 frames with a fixed 1/60 s input. It sums all rendering passes per frame. The final view places the player 12 m from the middle pig for the isolated hit test.

| Scenario | Mean draw calls | Peak calls | Mean triangles | p95 submission time |
| --- | ---: | ---: | ---: | ---: |
| Car | 9 | 9 | 202,014 | 3 ms |
| Sleeping pigs | 88 | 88 | 351,342 | 4 ms |
| Barn | 31 | 31 | 244,814 | 3 ms |
| Classic facing away | 18 | 18 | 204,780 | 3 ms |
| Classic combat | 126 | 126 | 313,314 | 4 ms |
| Roll | 290 | 296 | 319,726 | 6 ms |
| Ground wave | 152 | 215 | 318,902 | 7 ms |
| Winter combat | 164 | 164 | 396,580 | 4 ms |
| Classic close range | 98 | 98 | 394,396 | 4 ms |

Submission time covers the HUD, smoke and draw calls. It excludes the game loop, physics, audio, browser composition and GPU completion. Repeat runs on the same machine and compare distributions. Particle counts and timing can vary. The table records a single run. Avoid using it as a CI threshold or a prediction of phone FPS.

The cold-start, network, pixel comparisons and vertex reuse experiments above were separate probes. For a release check, record a fresh hosted game in Safari on a physical iPhone, then repeat after ten minutes of play. Cover immediate Skip, the barn reveal, sustained hits, a roll, a ground wave, a Winter restart and the exit. Compare matching camera poses, drawing-buffer sizes, HUD and screenshots. Keep resolution, models, textures, effects, simulation rate and audio quality fixed.

## Classic comparison

The initial optimization pass, before adaptive graphics, starts at `2851031` with the fitted Winter outfits. At full detail it keeps the original character models, maps, shader sampling, camera, timing, resolution policy and lighting. The [Classic image catalog](../src/assets/README.md#classic-autumn-fair) records the source and sampling contracts.

- The yard requests its six images together before mesh construction. The sky and windows share an image with separate sampler profiles. This removes one embedded panorama from the offline build. All seven Classic image files, including the cockpit, retain their Git blob IDs.
- The [visibility code](../src/farm/world/yard-visibility.ts) packs static props directly into final attribute buffers. The floor uses its own Classic index over the live wave attributes. It checks 6 × 6 grid sections, including the maximum wave height. Adjacent spans stay in source order. The GPU gets one draw per batch and receives index updates only when visibility changes. Plant cells are three metres across and retain wind margins and paired leaf order.
- A stationary camera reuses its visibility decisions. The reaction portraits share the immutable face shape and morphs. Damage colours and detail indices stay independent.

### Reproduce

Install dependencies in both checkouts. Run the script from the candidate checkout. Temporarily exposing the renderer in the benchmark builds leaves the release bundle free of test hooks.

```sh
git worktree add --detach ../classic-before 2851031
(cd ../classic-before && npm ci)
npm ci
npx playwright install webkit
# The older Winter build capped the raster at 960 × 414. Only compare matching sizes.
scenes=car,yard,barn,window,away,classic,turn,roll,wave,near,dusk,night,reaction,return
SCENES=$scenes FRAMES=2 WARM=2 node scripts/bench-classic.mjs ../classic-before .
SCENES=$scenes DESKTOP=1 FRAMES=2 WARM=2 node scripts/bench-classic.mjs ../classic-before .
SCENES=classic,winter,return FRAMES=2 WARM=2 node scripts/bench-classic.mjs .
SCENES=car,yard,barn,classic,turn,roll,wave FRAMES=20 WARM=4 RUNS=6 \
  node scripts/bench-classic.mjs ../classic-before . > /tmp/paired.jsonl
```

The runner starts local production previews and alternates the order of the two checkouts each run. Each sample opens a fresh browser context. Output is JSON Lines, with `index` 0 for the first checkout and 1 for the second. Set `CAPTURE` to an external directory to save each reference frame. The runner compares SHA-256 digests of the full WebGL RGBA buffer before and after each timed sequence. It exits with an error on any mismatch. The DOM overlay is outside the canvas comparison.

The clock for `menu` starts at navigation. The three cumulative Classic timings start at edition selection. `setup` includes scene and game creation, `decoded` waits for the yard textures, and `classic` includes the first fully textured car draw and a WebGL readback. This is a local graphics test without audio or public network latency. FPS uses wall time across animation frames, with a final readback to include pending GPU work. A fixed animation step keeps the body poses, effects and quality settings consistent. The script does not use a fixed clock for timing.

### Measurements on the Linux runner

WebKit 26.0 used software graphics, with a touch viewport of 844 × 390 and a 1280 × 591 drawing buffer. The numbers below are medians of six runs per build. Other browser checks shared the host during this sample. Compare the direction and spread across runs before attributing small changes to the renderer. These are not measurements on a phone.

| Scene | FPS before | FPS after | Triangles before | Triangles after |
| --- | ---: | ---: | ---: | ---: |
| Drive | 13.38 | 13.51 | 38,794 | 24,530 |
| Feeding | 8.07 | 8.80 | 356,646 | 343,115 |
| Barn entrance | 9.57 | 9.75 | 120,944 | 95,182 |
| Three bosses | 8.27 | 8.64 | 318,926 | 303,977 |
| Camera turn | 8.40 | 9.55 | 315,222 | 299,466 |
| Roll | 8.13 | 8.90 | 325,606 | 310,657 |
| Shockwave | 9.10 | 8.86 | 324,918 | 309,969 |

For each run, divide 140 rendered frames by the sum of the seven timed intervals in seconds. The median of those rates rose from 8.71 to 9.41 FPS. The wave sample was slower despite submitting fewer triangles. Its individual results overlapped, ranging from 7.94 to 10.12 FPS before and 7.45 to 10.79 after.

| Time from Classic selection | Before | After |
| --- | ---: | ---: |
| Scene setup | 216.5 ms | 153.0 ms |
| Including texture decode | 541.5 ms | 416.5 ms |
| Including the first car frame | 919.0 ms | 766.5 ms |

The six yard files still total 2,717,282 bytes. The standalone HTML changed from 31,547,537 to 31,353,873 bytes. All 60 paired WebGL checks matched across 15 scenarios with two samples each at 1280 × 591 and 960 × 540. The scenarios include the barn windows, lighting changes, wave deformation, reaction close-up, Winter control and return to Classic.

## Winter comparison

Baseline [1b2f248](https://github.com/StanislavMyakishev/hryapa/commit/1b2f24804cc7b23c1cfa52652a4756ec8173d5fe) includes the shared adaptive graphics settings. Both builds use the same drawing buffer, detail level, lighting, snowfall and character animation for each comparison. The [Blender library](../art/README.md) is for editing and stays out of both builds.

- The yard keeps a complete terrain grid for wave simulation. Both editions draw the visible 6 × 6 tiles using those same vertex attributes. Trees, snow caps, stones and fences are packed directly into the final buffers. Only the visible index ranges are uploaded when the view changes. The Classic material groups retain a separate, unchanged index.
- Matching decoration meshes now share geometry. Each prop still moves and breaks independently. The ice patches keep their two radii. Santa shares the side heads' static attributes and morph targets with the trio, with independent injury colours and detail selection.
- All three costume requests start before the yard is built. Position decoding writes directly into a typed array. Shoulder support and skin weights are calculated together. The [three Winter images](../src/assets/textures/winter/) retain their Git blob IDs. Each of the images and each of the three costume binaries occurs once in each build. The standalone HTML changed from 31,355,876 to 31,356,147 bytes.

### Visual checks

The benchmark compared SHA-256 digests of the full WebGL colour buffer at frames 0 and 2. All 84 Winter comparisons matched across 21 scenarios at 1280 × 591 (touch) and 960 × 540 (desktop). The scenarios include the menu, all six weapons, a fallen tree, attacks, Santa, the barn, the sleigh exit and switching editions. All 60 comparisons in the Classic suite matched too. These checks cover sampled WebGL frames. CSS and separate 2D layers such as the sleigh instrument panel are outside that buffer.

The benchmark seeds procedural variation. Only the two temporary test builds give Three.js UUID generation its own random stream. This keeps changes in the number of temporary meshes from shifting unrelated visual noise. Production randomness is unchanged.

### Reproduce Winter checks

Install dependencies in each checkout. Run both builds through the candidate benchmark, which injects the same [Winter states](../scripts/bench-winter.mjs) into each. The command fails on a pixel mismatch or browser error.

```sh
git worktree add --detach ../winter-before 1b2f248
(cd ../winter-before && npm ci)
for profile in "" 1; do
  DESKTOP=$profile WINTER=1 FRAMES=2 WARM=1 node scripts/bench-classic.mjs ../winter-before .
  DESKTOP=$profile FRAMES=2 WARM=1 node scripts/bench-classic.mjs ../winter-before .
done
WINTER=1 DESKTOP=1 RUNS=4 WARM=3 FRAMES=12 SCENES=winter,near,turn,santa,barn,road \
  node scripts/bench-classic.mjs ../winter-before . > /tmp/winter-paired.jsonl
```

### Winter measurements on the Linux runner

Playwright WebKit used software rendering at 960 × 540. The two checkouts alternated order over four pairs of fresh browser contexts. Values below are medians. Each scene timed 12 animation frames after warm-up, including the final GPU readback. The renderer received a fixed 1/60 s interval to prevent adaptive resolution from changing the workload.

| View | FPS before | FPS after | Triangles before | Triangles after |
| --- | ---: | ---: | ---: | ---: |
| Three pigs | 2.85 | 3.34 | 695,507 | 616,655 |
| Close combat | 3.14 | 3.23 | 681,673 | 579,525 |
| Camera turn | 3.14 | 3.71 | 713,983 | 605,299 |
| Santa | 3.41 | 3.92 | 570,049 | 467,901 |
| Barn | 5.39 | 6.14 | 246,162 | 110,014 |
| Sleigh exit | 7.19 | 8.33 | 215,206 | 46,966 |

For each run, divide 72 frames by the sum of the six timed intervals in seconds. The median rose from 3.72 to 4.24 FPS. The four results were 4.49, 3.81, 3.63 and 3.38 before, and 4.33, 4.59, 4.15 and 3.07 after. Other work shared the runner. The ranges overlap and the candidate was slower in two pairs. Actual throughput on a phone or a hardware-accelerated desktop remains unmeasured.

| Local preview startup | Before | After |
| --- | ---: | ---: |
| Navigation to menu frame | 2,883 ms | 2,332.5 ms |
| Additional time to first fight frame | 750.5 ms | 831 ms |
| Navigation through first fight frame | 3,710 ms | 3,163.5 ms |

The menu measurement includes local network requests, asset decoding, scene setup and the first rendered menu frame. The fight measurement draws the same Winter state in play mode immediately afterward. Both wait for a pixel readback. Calculate the total for each context before taking its median. The isolated fight transition was slower in this sample.
