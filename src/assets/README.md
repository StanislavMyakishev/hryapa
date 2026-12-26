# Runtime assets

Vite resolves these assets at build time. The hosted build emits hashed filenames and the offline build embeds its dependencies. A fresh checkout contains all runtime inputs.

| File | Purpose and origin |
| --- | --- |
| [models/hog.glb](models/hog.glb) | Shared body and skeleton, derived from [Grab3D Pig](https://grab3d.com/models/animals/pig/) under CC0. The game adds the separate human face, hair and accessories. |
| [textures/skin.ts](textures/skin.ts) | Face colors baked from the supplied 1672 × 941 hybrid concept, ordered Nastya, Stas, Dilyara. The source reference is described in the [brief](../../docs/concept.md). |
| [textures/mud.jpg](textures/mud.jpg) | Ground surface from [Poly Haven Brown Mud 02](https://polyhaven.com/a/brown_mud_02), CC0. |
| [textures/planks.jpg](textures/planks.jpg) | Barn siding from [Poly Haven Weathered Planks](https://polyhaven.com/a/weathered_planks), CC0. |
| [audio/hog.mp3](audio/hog.mp3) | Pig vocalizations sampled at different offsets and pitches for attacks and hits. |
| [audio/howl.mp3](audio/howl.mp3) | Death cry edited from squeals and additional boar calls. |
| [audio/hryapa-cry.mp3](audio/hryapa-cry.mp3) | Spoken line from the supplied Hryapa-2 build, played on boss death in Classic only. |
| [snout.svg](../../public/snout.svg) | Supplied Hryapa-2 icon. The PNG exports in `public/` cover Apple touch icons and Android home screen sizes. |
| [audio/revolver.mp3](audio/revolver.mp3) | Trimmed revolver report with outdoor reflections. |
| [audio/violent-night.mp3](audio/violent-night.mp3) | Original OpenAI Sound effects and Santa performance. Cues start at 0 s for the laugh, 3 s for the PA greeting, 6.39 s for the cough, 8 s for bells and 10.24 s for snow. The existing pig sample supplies the final honk. |
| [audio/pig-bells.mp3](audio/pig-bells.mp3) | Christmas battle loop. The [public-domain chorus](https://www.loc.gov/item/2023838067/) is played by pitched pig honks, doubled an octave higher on the second pass. |
| [audio/stampede.mp3](audio/stampede.mp3) | Previous 30-second metal loop with rhythmic pig calls, crossfaded at the seam. |
| `audio/battle-{jungle,dub,rave}.mp3` | Three supplied Hryapa-2 tracks for Classic at 174, 168 and 176 BPM, respectively. |
| `audio/chase-{jungle,dub,rave}.mp3` | Matching Hryapa-2 accompaniment. Each channel is a separate mono layer aligned to its main track. |

The original Triple Trouble recordings and music use OpenAI Sound. [Web Audio](../audio.ts) adds the mechanical, impact and movement layers. [Third-party notices](../../public/NOTICE.txt) ship with both builds. The typography uses Jersey 10. License terms for individual dependencies and media are separate.

## Optional asset rebuilds

Run these commands from the repository root only if changing those assets. They overwrite their respective generated files.

- Install NumPy and supply the light GLB from the Grab3D listing to `python3 scripts/rig.py path/to/pig-light.glb`. This exporter expects that specific mesh and buffer layout.
- After `npm ci`, supply the original concept to `node scripts/skin.cjs path/to/concept.png`. The crop coordinates depend on the layout and dimensions of that image. The raw clipboard image and personal desktop screenshots are excluded from the public source tree. Use the checked-in color data for ordinary builds.

The [farm](../art.ts), [revolver](../weapon.ts), [face geometry and palette](../retro.ts), [terrain deformation](../view.ts) and [debris mesh](../remains.ts) are generated in code. The [previews](../../previews/) directory contains gameplay captures and a QR code for the public deployment.
