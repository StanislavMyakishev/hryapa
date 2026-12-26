# Triple Trouble performance baseline

Measured at `ca10e67` on an Apple M4 Pro with Node 26.13.1 and Playwright WebKit 26.0. The game used its existing mobile detail settings, a landscape 844 × 390 CSS viewport, DPR 3 and an 896 × 414 drawing buffer. These are Mac measurements under touch emulation. Physical iPhone frame pacing, sustained GPU time, thermal throttling and memory pressure remain unmeasured.

## Priorities

### 1. Reuse posed vertices within one hit

[The hit handler](../src/main.ts) calls [mark](../src/view.ts) to place a wound. It recomputes a bounding sphere and casts a ray against the posed body and face. The full-detail body has 15,145 vertices and 72,264 triangle indices. The head has 18,721 vertices and 110,592 indices. Adjacent triangles repeatedly ask Three.js to pose the same vertices. A single [Winter attack](../src/night.ts) can trigger several hits.

The baseline median for one close-range `mark` was **15 ms** across 50 warm calls. At 60 Hz a whole frame has 16.67 ms. The combat simulation, audio and rendering still have to run.

A separate in-memory WebKit experiment alternated 64 calls per variant. Reusing the computed vertex coordinates for the duration of a single hit changed the median from **16 to 6 ms** and p95 from **17 to 7 ms**. Across 72 paired rays in Classic and Winter, the ordered intersections, triangle IDs, distances and impact points matched exactly, including 12 fallback cases with no mesh intersection. This experiment measured the wound calculation alone.

Use reusable double-precision scratch storage scoped to each mesh and query. Keep the current index buffer, morph weights, skeleton, side tests and hit order. Invalidate between shots and before animating wounds. Test multiple hits per attack, moving limbs, blinking, rolls, Santa, the detail threshold and [wound attachment](../tests/wounds.mjs).

### 2. Smooth first use of the barn and weapons

On a fresh local production build the first menu frame callback took 192 ms in both sampled sessions. The first Winter fight callback took 190 ms. In Classic the largest callback during the drive took **75 ms at 8.23 s**. [The renderer](../src/view.ts) starts drawing the workshop at 65% of the 12.5 s drive, or 8.125 s. [The barn constructor](../src/barn.ts) builds both vehicles synchronously along with the props and lamps.

An isolated Node experiment measured median warm barn construction at 41.9 ms for both vehicles, 26.3 ms for Classic alone and 28.5 ms for Winter alone. Visible geometry and transforms matched. This excludes shader compilation and GPU uploads. Prepare the required model and materials incrementally during the trip, with an immediate fallback on Skip. Check the first rendered frame, vehicle shadows, edition switches, photo and departure. Profile the first Winter frame separately before choosing a shader warmup strategy.

### 3. Cull offscreen bodies conservatively

[The animated bodies](../src/rig.ts) have frustum culling disabled. They submit 72,264 triangles in total even when the camera faces away. In a separate WebKit experiment, hiding only those bodies in four views produced byte-identical RGBA buffers. A front-facing control produced a different image, as expected.

| View | Original triangles | With offscreen bodies hidden | Reduction |
| --- | ---: | ---: | ---: |
| Car facing trees | 202,014 | 129,750 | 35.8% |
| Inside the barn | 244,814 | 172,550 | 29.5% |
| Classic facing away | 204,780 | 132,516 | 35.3% |
| Winter facing away | 216,960 | 144,696 | 33.3% |

These are submitted triangle counts. The experiment used known camera positions. A production fix needs conservative animated bounds and tests along the edge of the viewport. Keep animations running while culled so a turn immediately restores the correct pose.

Two other costs merit targeted measurements. [Roll effects](../src/view.ts) raise average draw calls from 126 to 290. Batching transparent pieces must preserve their blend order. Ground waves scan 21,307 mobile terrain vertices and dirty the full position and normal arrays, about 511 KB per active frame. Measure coalesced update ranges for both the previous and current rings. Verify the terrain returns to its original shape.

### 4. Defer assets that the menu never displays

The hosted build served locally without HTTP compression requested 5,951,584 bytes before edition selection, excluding internal blob URLs. Three images account for **2,669,115 bytes (44.8%)**. The [family photo](../index.html) is 2,281,880 bytes and the [two dashboard strips](../src/cockpit.ts) total 387,235 bytes. Moving those requests later reduces menu traffic. Compression and cache state will change actual network transfer.

Prepare the photo for the first barn view, including an immediate skip. Check [the texture loader](../src/photo.ts) for an image with no source yet. Load the selected dashboard before departure. The standalone HTML embeds all assets, so deferral there can save decode work but leaves the file size unchanged.

WebKit decoded about 24.2 MiB of audio samples on entry into Classic and 8.9 MiB in Winter at 44.1 kHz. This measures the volume decoded. Actual heap use may differ. [The shared audio initialization](../src/audio.ts) fetches 140,444 bytes of Winter cues even in Classic. Load them on first Winter use. Release the [car audio reference](../src/feeding-audio.ts) after natural completion as well as on skip. Keep the current seamless music scheduling until measurements justify changing it.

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
