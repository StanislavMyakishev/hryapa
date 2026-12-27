# Runtime assets

Vite resolves these assets at build time. The hosted build emits hashed filenames and the offline build embeds its dependencies. A fresh checkout contains all runtime inputs.

| File | Purpose and origin |
| --- | --- |
| [models/hog.glb](models/hog.glb) | Shared body and skeleton, derived from [Grab3D Pig](https://grab3d.com/models/animals/pig/) under CC0. The game adds the separate human face, hair and accessories. |
| [winter-angel.bin](models/winter-angel.bin), [winter-santa.bin](models/winter-santa.bin), [winter-reindeer.bin](models/winter-reindeer.bin) | Original Blender costume meshes fitted to the shared pig rig. Each file stores the head accessories and cape with baked vertex colours, occlusion and material properties. The game binds the cape to the existing skeleton at load time. |
| [textures/skin.ts](textures/skin.ts) | Face colors baked from the supplied 1672 × 941 hybrid concept, ordered Nastya, Stas, Dilyara. The source reference is described in the [brief](../../docs/concept.md). |
| [textures/fair-vista.webp](textures/fair-vista.webp) and [textures/fair-corn.webp](textures/fair-corn.webp) | Classic hill panorama and maize silhouette strip. Original OpenAI image generation for the autumn fair concept, encoded as WebP. |
| [textures/fair-barnskin.webp](textures/fair-barnskin.webp) and [textures/fair-soil.webp](textures/fair-soil.webp) | Classic four-quadrant material atlas and repeating dirt. Original OpenAI image generation for this project, encoded as WebP. |
| [textures/fair-grass.webp](textures/fair-grass.webp) | Classic farm turf with clover and cut grass. Original OpenAI image generation for this project, encoded as WebP. |
| [textures/fair-foliage.webp](textures/fair-foliage.webp) | Classic tree crowns and shrubs. A single transparent autumn bough generated with OpenAI ImageGen for this project and encoded as WebP. Colour, placement and motion are set in the grove shader. |
| [textures/mud.jpg](textures/mud.jpg) | Winter ground surface from [Poly Haven Brown Mud 02](https://polyhaven.com/a/brown_mud_02), CC0. |
| [textures/planks.jpg](textures/planks.jpg) | Winter barn siding from [Poly Haven Weathered Planks](https://polyhaven.com/a/weathered_planks), CC0. |
| [textures/handlebars.png](textures/handlebars.png) and [textures/sleigh.png](textures/sleigh.png) | Two 720 × 216 views per vehicle, lit inside the barn and outdoors. The [cockpit](../cockpit.ts) blends them during the ride. |
| [audio/hog.mp3](audio/hog.mp3) | Pig vocalizations sampled at different offsets and pitches for attacks, hits and the letters on the results screen. |
| [audio/feeding.mp3](audio/feeding.mp3) and [audio/snore.mp3](audio/snore.mp3) | Original OpenAI Sound recordings for the Classic morning scene. The 32-second acoustic loop and the pigs’ snores fade out when the pigs wake up. |
| [audio/arrival.mp3](audio/arrival.mp3) | Original OpenAI Sound car interior, engine and door recording. The Classic exchange appears in English subtitles only. |
| [audio/howl.mp3](audio/howl.mp3) | Death cry edited from squeals and additional boar calls. |
| [audio/outrage.wav](audio/outrage.wav) | Two consecutive 1.5-second pig reactions from an original OpenAI Sound take. Edited to the eye pop and two angry jaw accents. Classic only. |
| [snout.svg](../../public/snout.svg) | Supplied Hryapa-2 icon. The PNG exports in `public/` cover Apple touch icons and Android home screen sizes. |
| [audio/revolver.mp3](audio/revolver.mp3) | Trimmed revolver report with outdoor reflections. |
| [audio/violent-night.mp3](audio/violent-night.mp3) | Original OpenAI Sound effects and Santa performance. The game uses the PA greeting at 3 s, cough at 6.39 s, bells at 8 s and snow at 10.24 s. The Winter master includes the opening laugh and the answering pig sample. |
| [audio/pig-bells.mp3](audio/pig-bells.mp3) | Winter rock arrangement of the [public-domain Jingle Bells chorus](https://www.loc.gov/item/2023838067/). The original pig calls and Santa performance are mixed with bells, guitar, drums, bass, strings, brass, organ and choir parts made with OpenAI Sound. |
| [audio/stampede.mp3](audio/stampede.mp3) | Previous 30-second metal loop with rhythmic pig calls, crossfaded at the seam. |
| `audio/battle-{jungle,dub,rave}.mp3` | Opening stereo mixes of the Hryapa-2 Classic remixes at 174, 168 and 176 BPM, respectively. |
| `audio/chase-{jungle,dub,rave}.mp3` | Full stereo mixes for two pigs remaining, with heavier percussion and bass. |
| `audio/finale-{jungle,dub,rave}.mp3` | Full stereo mixes for the last pig, with brass, strings and synth leads. |

The Winter master runs at 120 BPM. [BattleMusic](../music.ts) loops 16 seconds from each of 0, 16, 32 and 52.2 seconds. Keep the first three arrangements on the same beat grid. The blackout (48–52.2 seconds, including the laugh and honk) and victory (68.2–70.2 seconds) play once.

Each Classic remix combines the supplied Hryapa-2 music and rhythmic hog samples with new instrumental parts generated with OpenAI Sound. All three mixes of a song start on the same downbeat and run for 128 beats. Keep them sample-aligned when exporting replacements. [BattleMusic](../music.ts) crossfades between them and preloads the finale on the first kill.

The original Triple Trouble recordings and music use OpenAI Sound. [Web Audio](../audio.ts) adds the mechanical, impact and movement layers. [Third-party notices](../../public/NOTICE.txt) ship with both builds. The typography uses Jersey 10. License terms for individual dependencies and media are separate.

## Classic autumn fair

[The yard](../classic-yard.ts) blends the WebP soil and grass textures on the wave mesh. [The meadow](../meadow.ts) uses the same coverage for the ground and the clumps of grass, keeping the route out of the barn clear. [The grove](../classic-grove.ts) groups the trees and shrubs beyond the rails. Only the interior lamp illuminates the inside of the barn. The panorama supplies the tree line that clips the sun and moon. The sky, ground and vegetation share three lighting weights for sunshine, overcast fog and moonlight. The storm layer uses the existing seeded weather texture projected onto the sky dome. All textures ship with the game and work offline.

## Family photo

The [photograph](textures/piglets.png) on the workbench, the pickup and the keepsake on the results screen share one image. Built-in ImageGen used the [original title screen](../../previews/title.png) as a reference for the trio. The final prompt follows.

> Create a new vintage family photo asset for this game, landscape 3:2, full bleed. Use the supplied game's title screen as the exact reference for the THREE fictional low-poly creature faces, left to right. Preserve these specific odd lumpy broad human-pig faces with the same actual digitized facial textures, asymmetry, tiny realistic human eyes, human noses, wide low jowls, triangular pig ears and four little trotter legs. Keep the left one's short dark hair and tiny silver septum ring, the bald center one's large black round eyeglasses and the right one's messy long copper ringlets. They are the baby versions of the EXACT SAME three hybrid pig creatures, slightly smaller bodies, chubbier heads, clumsy sweet little hooves. Each wears a separate old-fashioned off-white ruffled cloth baby bonnet tied under their chin with a bow and a large plastic ring pacifier clearly in each mouth (faded cherry red, dusty blue, faded mustard). No open mouths. Unexpectedly tender and slightly uncanny, huddled together looking right into the camera on a plaid blanket on straw inside a dark timber barn. The one in the center is just a little higher behind the others, heads almost touching, lovable awkward poses. Tight candid composition with all three faces clearly visible. A point-and-shoot camera flash and murky shadowy wood wall behind with a single dusty window. It must look like an actual circa 1999 low polygon PC game engine screenshot used as a faded photograph in an old foggy survival horror game. Angular chunky geometry, jagged unfiltered edges, low-resolution photo textures stretched over the faces, dithered vertex lighting, faded brown and grey-green palette, subdued film grain and print wear. Strong resemblance to the supplied game models is essential. No actual pig snouts, no normal piglet faces, no modern rendered gloss, NO cartoon, NO kawaii or anime, no storybook illustration or stylized pixel art. No text, logo, border, UI, photo frame, lettering, blood or weapons.

## First-person hands and weapons

Both editions use the same [finger and bone geometry](../grip.ts), [skin textures](../hand-texture.ts) and [stitched leather cuff](../cuff.ts). The gun and bottle hands share four damage textures with the [lighter](../lighter.ts) and [cigarette](../smoking.ts) poses. Below 20 HP only the bones and sleeve remain.

Classic and Winter share a [revolver](../revolver.ts) with blued steel, brass and checkered walnut. A small procedural texture and vertex colors give it a worn finish. The brass cartridge heads and their powered inlays follow the same firing order as the cylinder rotates. Winter also has [five extra weapons](../holiday.ts).

## Optional asset rebuilds

Run these commands from the repository root only if changing those assets. They overwrite their respective generated files.

- After `npm ci` and `npx playwright install chromium`, run `node scripts/ride-sprites.mjs` to render both dashboard sprites from the Three.js models in [ride-studio.ts](../../scripts/ride-studio.ts).

- Install NumPy and supply the light GLB from the Grab3D listing to `python3 scripts/rig.py path/to/pig-light.glb`. This exporter expects that specific mesh and buffer layout.
- After `npm ci`, supply the original concept to `node scripts/skin.cjs path/to/concept.png`. The crop coordinates depend on the layout and dimensions of that image. The raw clipboard image and personal desktop screenshots are excluded from the public source tree. Use the checked-in color data for ordinary builds.

The [farm](../art.ts), [revolver](../revolver.ts), [face geometry and palette](../retro.ts), [terrain deformation](../view.ts) and [debris mesh](../remains.ts) are generated in code. The [previews](../../previews/) directory contains gameplay captures and a QR code for the public deployment.

## New Year

The sky, snow texture, face masks, bone arches, gate and staircase are generated at runtime by the original code in [new-year](../new-year/). The three heads use the existing face data and hog rig. Sound cues reuse the bundled Winter mix, pig recordings and procedural audio. No external runtime downloads are needed.
