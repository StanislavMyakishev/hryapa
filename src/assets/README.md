# Runtime assets

Vite resolves these assets at build time. The hosted build emits hashed filenames and the offline build embeds its dependencies. A fresh checkout contains all runtime inputs. See the [Blender library](../../art/README.md) for editable models, shared image paths and GLB export.

| File | Purpose and origin |
| --- | --- |
| [loading-farm.svg](loading-farm.svg) | Original pixel landscape drawn in SVG for the loading screen. The pig sprite in index.html and the scene are embedded so the loader needs no additional requests. |
| [models/road-rider.glb](models/road-rider.glb) | Original, vertex-painted free-ride rider. Editable [Blender source](../../art/ride/rider.blend). Export as glTF Binary with vertex colours, object names and pivot origins preserved. |
| [models/hog.glb](models/hog.glb) | Shared body and skeleton, derived from [Grab3D Pig](https://grab3d.com/models/animals/pig/) under CC0. The game adds the separate human face, hair and accessories. |
| [winter-angel.bin](models/winter-angel.bin), [winter-santa.bin](models/winter-santa.bin), [winter-reindeer.bin](models/winter-reindeer.bin) | Original Blender costume meshes fitted to the shared pig rig. Each file stores the head accessories and cape with baked vertex colours, occlusion and material properties. The game binds the cape to the existing skeleton at load time. |
| [textures/skin.ts](textures/skin.ts) | Face colors baked from the supplied 1672 × 941 hybrid concept, ordered Nastya, Stas, Dilyara. The source reference is described in the [brief](../../docs/concept.md). |
| [textures/fair-vista.webp](textures/classic/fair-vista.webp) and [textures/fair-corn.webp](textures/classic/fair-corn.webp) | Classic hill panorama and maize silhouette strip. Original OpenAI image generation for the autumn fair concept, encoded as WebP. |
| [textures/fair-barnskin.webp](textures/classic/fair-barnskin.webp) and [textures/fair-soil.webp](textures/classic/fair-soil.webp) | Classic four-quadrant material atlas and repeating dirt. Original OpenAI image generation for this project, encoded as WebP. |
| [textures/fair-grass.webp](textures/classic/fair-grass.webp) | Classic farm turf with clover and cut grass. Original OpenAI image generation for this project, encoded as WebP. |
| [textures/fair-foliage.webp](textures/classic/fair-foliage.webp) | Classic tree crowns and shrubs. A single transparent autumn bough generated with OpenAI ImageGen for this project and encoded as WebP. Colour, placement and motion are set in the grove shader. |
| [textures/winter/mud.jpg](textures/winter/mud.jpg) | Winter ground surface from [Poly Haven Brown Mud 02](https://polyhaven.com/a/brown_mud_02), CC0. |
| [textures/winter/planks.jpg](textures/winter/planks.jpg) | Winter barn siding from [Poly Haven Weathered Planks](https://polyhaven.com/a/weathered_planks), CC0. |
| [textures/classic/handlebars.png](textures/classic/handlebars.png) and [textures/winter/sleigh.png](textures/winter/sleigh.png) | Two 720 × 216 views per vehicle, lit inside the barn and outdoors. The [cockpit](../farm/barn/cockpit.ts) blends them during the ride. |
| [audio/hryap-it.mp3](audio/hryap-it.mp3) | Hog Cup edit of the first song (“Pump It”) in the user-supplied compilation. The mix uses the supplied recording and edited calls from hog.mp3 and outrage.wav. The original recording and composition remain subject to third-party rights. Confirm clearance before distributing the game. |
| [audio/hog.mp3](audio/hog.mp3) | Pig vocalizations sampled at different offsets and pitches for attacks, hits and the letters on the results screen. |
| [audio/hog-disco.mp3](audio/hog-disco.mp3) | Original eight-second instrumental disco-funk recording made with OpenAI Sound for the Classic three-pig prize. |
| [audio/last-draw.mp3](audio/last-draw.mp3) | Original 32-second Western instrumental made with OpenAI Sound for the Classic revolver duel. The guitar and harmonica fall quiet before the barn clock strikes noon. Brass and strings enter on the draw. The game loops 13.71–27.04 seconds with a 180 ms crossfade. |
| [audio/feeding.mp3](audio/feeding.mp3) and [audio/snore.mp3](audio/snore.mp3) | Original OpenAI Sound recordings for the Classic morning scene. The 32-second acoustic loop and the pigs’ snores fade out when the pigs wake up. |
| [audio/arrival.mp3](audio/arrival.mp3) | Original OpenAI Sound car interior, engine and door recording. The Classic exchange appears in English subtitles only. |
| [audio/howl.mp3](audio/howl.mp3) | Death cry edited from squeals and additional boar calls. |
| [audio/outrage.wav](audio/outrage.wav) | Two consecutive 1.5-second pig reactions from an original OpenAI Sound take. Edited to the eye pop and two angry jaw accents. Classic only. |
| [snout.svg](../../public/snout.svg) | Supplied Hryapa-2 icon. The PNG exports in `public/` cover Apple touch icons and Android home screen sizes. |
| [audio/runner.wav](audio/runner.wav) | Four exertion breaths from an original OpenAI Sound effects take. Trimmed, levelled and faded as separate 0.78 s samples in one 24 kHz mono file. |
| [audio/revolver.mp3](audio/revolver.mp3) | Trimmed revolver report with outdoor reflections. |
| [audio/violent-night.mp3](audio/violent-night.mp3) | Original OpenAI Sound effects and Santa performance. The game uses the PA greeting at 3 s, cough at 6.39 s, bells at 8 s and snow at 10.24 s. The Winter master includes the opening laugh and the answering pig sample. |
| [audio/pig-bells.mp3](audio/pig-bells.mp3) | Winter rock arrangement of the [public-domain Jingle Bells chorus](https://www.loc.gov/item/2023838067/). The original pig calls and Santa performance are mixed with bells, guitar, drums, bass, strings, brass, organ and choir parts made with OpenAI Sound. |
| [audio/stampede.mp3](audio/stampede.mp3) | Previous 30-second metal loop with rhythmic pig calls, crossfaded at the seam. |
| `audio/battle-{jungle,dub,rave}.mp3` | Opening stereo mixes of the Hryapa-2 Classic remixes at 174, 168 and 176 BPM, respectively. |
| `audio/chase-{jungle,dub,rave}.mp3` | Full stereo mixes for two pigs remaining, with heavier percussion and bass. |
| `audio/finale-{jungle,dub,rave}.mp3` | Full stereo mixes for the last pig, with brass, strings and synth leads. |

The Winter master runs at 120 BPM. [BattleMusic](../audio/music.ts) loops 16 seconds from each of 0, 16, 32 and 52.2 seconds. Keep the first three arrangements on the same beat grid. The blackout (48–52.2 seconds, including the laugh and honk) and victory (68.2–70.2 seconds) play once.

Each Classic remix combines the supplied Hryapa-2 music and rhythmic hog samples with new instrumental parts generated with OpenAI Sound. All three mixes of a song start on the same downbeat and run for 128 beats. Keep them sample-aligned when exporting replacements. [BattleMusic](../audio/music.ts) crossfades between them and preloads the finale on the first kill.

The original Triple Trouble recordings and music use OpenAI Sound. [Web Audio](../audio/audio.ts) adds the mechanical, impact and movement layers. [Third-party notices](../../public/NOTICE.txt) ship with both builds. The typography uses Jersey 10. License terms for individual dependencies and media are separate.

## Classic autumn fair

The [Classic folder](textures/classic/) owns the six yard images and the motorcycle dashboard. [Source IDs](textures/classic/index.ts) resolve to the original files. The [sampler profiles](../farm/world/classic-textures.ts) own wrapping, filtering and colour interpretation. Keep one image per source, even when two consumers need different samplers. The Classic menu decodes five yard images alongside the shared pig model. The field uses geometry in place of the old corn billboard. The dashboard stays lazy. Shared faces, the body and the family photograph stay in their shared locations.

| File | Dimensions | Contract |
| --- | --- | --- |
| [fair-soil.webp](textures/classic/fair-soil.webp) | 1254 × 1254 | Tile both axes, raw shader samples |
| [fair-grass.webp](textures/classic/fair-grass.webp) | 1254 × 1254 | Mirror both axes, raw shader samples |
| [fair-barnskin.webp](textures/classic/fair-barnskin.webp) | 1254 × 1254 | sRGB atlas. Top row siding and doors, bottom row trim and hay. Preserve the 0.012 UV margin inside each quadrant. |
| [fair-corn.webp](textures/classic/fair-corn.webp) | 1774 × 887 | Field cutout. The red channel drives coverage at 0.29. |
| [fair-foliage.webp](textures/classic/fair-foliage.webp) | 768 × 651 | Keep transparency and space around the branch. |
| [fair-vista.webp](textures/classic/fair-vista.webp) | 2172 × 724 | Keep the horizon and green-channel tree line. Raw mirrored sky and clamped sRGB window share one image. |
| [handlebars.png](textures/classic/handlebars.png) | 720 × 432 | Two stacked 216-pixel views. Rebuild with [ride-sprites](../../scripts/ride-sprites.mjs). |

To reuse an existing texture, bind a profile such as `classicTexture("turf")` as a material map or shader uniform. Treat the returned texture as shared and read-only. Add a profile referencing the same source if sampling differs. Use `handlebars().href` for the 2D dashboard.

For an art revision, export once from the highest-quality available source. Keep the file name, layout, alpha and profile unless the corresponding shader also changes. The current WebPs are the available masters. Avoid repeated lossy conversion. For new yard art, register one literal URL, add its sampler, document provenance here and update the asset contract test. Keep generated builds and benchmark captures out of Git. Run `npm test`, `npm run build` and the [Classic comparison](../../docs/performance.md#classic-comparison) before publishing.

[The yard](../farm/world/classic-yard.ts) blends the WebP soil and grass textures on the wave mesh. [The meadow](../farm/world/meadow.ts) uses the same coverage for the ground and the clumps of grass, keeping the route out of the barn clear. [The grove](../farm/world/classic-grove.ts) groups the trees and shrubs beyond the rails. Only the interior lamp illuminates the inside of the barn. The panorama supplies the tree line that clips the sun and moon. The sky, ground and vegetation share three lighting weights for sunshine, overcast fog and moonlight. The storm layer uses the existing seeded weather texture projected onto the sky dome. All textures ship with the game and work offline.

## Winter farm

[Winter images](textures/winter/) have a single [source list](textures/winter/index.ts). The three costume files start downloading after the first menu frame and attach together when ready. The ground and barn sample their original sRGB JPEGs for colour and bump detail at 28 × 28 and 3 × 1 repeats. The sleigh uses the same strip layout as the motorcycle. Run `node scripts/ride-sprites.mjs` to regenerate both strips from the game models. Keep their two paths separate. The Blender farm links the two JPEGs directly and the [art library](../../art/README.md) contains the editable models.

## Family photo

The [photograph](textures/piglets.png) on the green cabinet, the pickup and the keepsake on the results screen share one image. Built-in ImageGen used the [original title screen](../../previews/title.png) as a reference for the trio. The final prompt follows.

> Create a new vintage family photo asset for this game, landscape 3:2, full bleed. Use the supplied game's title screen as the exact reference for the THREE fictional low-poly creature faces, left to right. Preserve these specific odd lumpy broad human-pig faces with the same actual digitized facial textures, asymmetry, tiny realistic human eyes, human noses, wide low jowls, triangular pig ears and four little trotter legs. Keep the left one's short dark hair and tiny silver septum ring, the bald center one's large black round eyeglasses and the right one's messy long copper ringlets. They are the baby versions of the EXACT SAME three hybrid pig creatures, slightly smaller bodies, chubbier heads, clumsy sweet little hooves. Each wears a separate old-fashioned off-white ruffled cloth baby bonnet tied under their chin with a bow and a large plastic ring pacifier clearly in each mouth (faded cherry red, dusty blue, faded mustard). No open mouths. Unexpectedly tender and slightly uncanny, huddled together looking right into the camera on a plaid blanket on straw inside a dark timber barn. The one in the center is just a little higher behind the others, heads almost touching, lovable awkward poses. Tight candid composition with all three faces clearly visible. A point-and-shoot camera flash and murky shadowy wood wall behind with a single dusty window. It must look like an actual circa 1999 low polygon PC game engine screenshot used as a faded photograph in an old foggy survival horror game. Angular chunky geometry, jagged unfiltered edges, low-resolution photo textures stretched over the faces, dithered vertex lighting, faded brown and grey-green palette, subdued film grain and print wear. Strong resemblance to the supplied game models is essential. No actual pig snouts, no normal piglet faces, no modern rendered gloss, NO cartoon, NO kawaii or anime, no storybook illustration or stylized pixel art. No text, logo, border, UI, photo frame, lettering, blood or weapons.

## First-person hands and weapons

Classic and Winter share [vertex-painted hands](models/classic-hands.glb) with plaid sleeves. Both hands use Dan Ulrich’s “Hand - Realistic” from Blender Studio’s [Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/) ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). The mesh was mirrored for the left hand, posed separately for each prop and painted in Blender. The plaid sleeves and matching shirt with its open breast pocket were modeled for Classic. The shirt is stored as a separate `ClassicShirt` mesh in the same file.

The [farm hands](models/farm-hands.glb) were exported separately in Blender from the same CC0 base mesh for Day 1. `BenchOpen` is the neutral right hand with the palm facing the table. `BenchDrive` fits the transverse ratchet handle and `BenchHold` supports loose parts. Each is a static mesh with its own nail surfaces. `BenchFlannel` is a separate plaid sleeve. The left hand, `AppleReach`, reaches straight toward the basket. The `Cup` shape key closes the fingers and nails around the fruit. Keep the index fingertips and tool pivots fixed when replacing these meshes.

The [loader](../player/classic-hands.ts) uses the Meshopt decoder bundled with Three.js. The GLB shares sleeve geometry and stores matching shape keys on the skin, nail beds and internal meshes of each pose. Preserve these names, vertex colors, damage UVs and prop pivots when exporting.

| Root | Shape key | Motion |
| --- | --- | --- |
| `WristR` | `Trigger` | Pull the trigger and return the index finger. |
| `WristL` | `Spread` | Part the fingers to take or flick the cigarette. The pivot sits at the paper and filter seam with +Z toward the mouthpiece. |
| `LighterGrip` | `Strike`, `WheelArc` | Pose the open left hand directly in lighter space, with the little finger supporting the base. Keep the left sleeve and the wick pivot. The thumb rolls over the wheel using both keys. |
| `BasketGrip` | `Open` | Close the right hand around the center of the crossbar and release it during feeding. |
| `BottleGrip` | `Squeeze` | Wrap the open left hand around the tonic bottle, pivoting at the lip. Tighten the fingers on each sip. |
| `PhotoGrip` | `Release` | Pinch the left edge, then draw the thumb clear while the index and middle fingers guide the back of the print. |
| `TearGrip` | `Brush` | Brush the lower eyelid with the open right hand. |

The revolver reload in both editions uses an independent copy of `WristL` curled around the cartridge rim at every health level. Below 80 HP, both editions apply the [damage masks](../player/hand-texture.ts) to the same posed mesh. The skeletal layer appears below 60 HP. Below 20 HP only the bones and sleeve remain. The basket is used before combat at full health. All six Winter weapons use the same right hand. Both editions share the lighter, cigarette, bottle and photo poses.

Classic and Winter share a [revolver](../player/weapon/revolver.ts) with a curved walnut grip, a blued steel backstrap and brass trim. A small procedural texture and vertex colors give it a worn finish. The trigger and index finger follow the same shot timer. The brass cartridge heads and their powered inlays follow the same firing order as the cylinder rotates. Winter also has [five extra weapons](../farm/winter/holiday.ts).

## Optional asset rebuilds

Run these commands from the repository root only if changing those assets. They overwrite their respective generated files.

- After `npm ci` and `npx playwright install chromium`, run `node scripts/ride-sprites.mjs` to render both dashboard sprites from the Three.js models in [ride-studio.ts](../../scripts/ride-studio.ts).

- Install NumPy and supply the light GLB from the Grab3D listing to `python3 scripts/rig.py path/to/pig-light.glb`. This exporter expects that specific mesh and buffer layout.
- After `npm ci`, supply the original concept to `node scripts/skin.cjs path/to/concept.png`. The crop coordinates depend on the layout and dimensions of that image. The raw clipboard image and personal desktop screenshots are excluded from the public source tree. Use the checked-in color data for ordinary builds.

The [farm](../farm/art.ts), [revolver](../player/weapon/revolver.ts), [face geometry and palette](../render/retro.ts), [terrain deformation](../farm/view.ts) and [debris mesh](../farm/combat/remains.ts) are generated in code. The [previews](../../previews/) directory contains gameplay captures and a QR code for the public deployment.

- `pie-shift.wav` is a Level 5 edit of the user-provided recording “Болоньезе для сеньора кабаньезе” by Так себе чел and Шизазавр, with two choruses and the intervening verse. The vocal was isolated with Demucs. The backing revoices the supplied keyboard, bass and drum stems and layers pitched pig sounds generated with Sound.

- `counter-music.wav` is an original 24-second instrumental loop generated with Sound for the cream counter.

- `pie-prize.jpg` is the user-supplied pie photograph for the Level 5 prize.

- `pour.wav` is a trimmed, looped comedic sound effect generated with Sound for short and sustained pours.

- `counter-fx.wav` combines Sound glass, drinking, footstep and pig effects with a filtered slide and pitched glass accents. Each cue has a one-second slot.
