# Classic and Winter art library

Check out the repository and keep the directory structure intact. Open an assembly in Blender 4.3.2 to change placement. To edit a mesh, open its source file, save it and reload the linked library in the assembly.

- [Classic.blend](blender/Classic.blend) assembles the yard, characters, cabinet and parked bike.
- [Winter.blend](blender/Winter.blend) opens on the winter trio. Choose **02 Final boss** in the scene selector for Santa. Both scenes share the snow-covered yard, 23 interactive props, the cabinet and the sleigh. The hidden token guides show possible spawn points. The gate, workbench stock, photo frame and lamps link back to Farm.

## Winter sources

- [WinterCast.blend](blender/WinterCast.blend) links each body, face, rig and fitted costume from Characters. The second scene adds Santa's rib cage, boots and two neck pivots. The side heads share mesh data with Agrel and Dilyara. Edit a pivot here to reposition a head, or edit the source face in Characters to update both versions.
- [WinterFarm.blend](blender/WinterFarm.blend) contains the snow, road, fences, trees, barn, windmill and silo. The yard mesh stores Snow coverage, Road and Track wear. The ground and barn reference the [Winter images](../src/assets/textures/winter/) by relative path. The snow mask previews the game's procedural frost.
- [WinterProps.blend](blender/WinterProps.blend) holds one master per fixture, including both ice sizes. The tree has separate branches, trunk, ornaments, star and lights. Scene 02 contains the five extra weapons. The revolver and hands live in Equipment.
- [Sleigh.blend](blender/Sleigh.blend) separates the vehicle into runners, coach, seat, lanterns and cargo. Scene 02 holds the first-person panel. The shipped strip is rendered from [the dashboard constructor](../scripts/ride-sleigh.ts) by [ride-sprites.mjs](../scripts/ride-sprites.mjs).

## Classic and shared sources

- [Characters.blend](blender/Characters.blend) opens on Classic. Agrel, Stas and Dilyara each have a body, a rig, a face and separate details. Select the face to edit the Blink, Jaw and Puff shape keys. Switch the armature to Pose Position and play the timeline to inspect the walk. The second scene shows the fitted Winter costumes on the shared rigs. Edits to the bodies affect both scenes.
- [Farm.blend](blender/Farm.blend) contains the yard, gate, road, barn exterior and workshop, pigsty and fair props. The placement meshes in Planting and Pigsty feed Geometry Nodes. Move points in Edit Mode or edit a single master in the hidden Plant and straw sources collection. Rotation, Scale and Tint are point attributes. Terrain has Growth and Contact masks.
- [Vehicles.blend](blender/Vehicles.blend) contains the motorcycle, the car interior seen during arrival and the first-person handlebars in three scenes. The wheels have axle pivots. The car has only the parts visible from the back seat.
- [Equipment.blend](blender/Equipment.blend) contains the revolver, bottle, basket, cigarette, lighter, seven [hand poses](#editing-hands), keepsake sequence and effect samples.
- [Arcade.blend](blender/Arcade.blend) contains HOG SPIN, including the lever, reels, push button and token. The display images show one game state.

In Blender preferences, add the [blender directory](blender/) under File Paths → Asset Libraries. In the Asset Browser, pick the library and drag a collection into a scene. Use Link for shared edits or Append for an independent variant. Commit catalog changes alongside the affected file. Review binary edits one file at a time and leave Blender backups and local exports out of Git.

## Editing hands

The seven poses in Equipment use the geometry, vertex colors and shape keys from [the in-game hands](../src/assets/models/classic-hands.glb). Choose a hand or its full pose in the Asset Browser. In the Keepsake scene, expand **Photograph** to select **Photo hand**. **Player outfit** preserves the original jacket, trousers and boots as a separate reference. The game uses the plaid shirt from the hand asset.

Select the skin mesh (for example, `HandR`) and adjust its shape keys in Object Data Properties. The nails and any hidden skeleton and tendon layers follow the skin. Use the finger vertex groups to select individual fingers in Edit Mode.

## Check and reuse

From the repository root, use Blender's bundled Python. The first command checks the scene links, catalogs, meshes and rigs and lists available collection names. The second exports one collection with its pivot at the origin.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- check
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Vehicles Motorcycle
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Characters Stas
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Farm "Farm gate"
```

For a dressed character, export the complete rig from WinterCast. For example, use the commands below for the boss, a prop and the vehicle.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export WinterCast "Santa Hryapa"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export WinterProps "Christmas tree"
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Sleigh Sleigh
```

The [exporter](../scripts/blender.py) writes to `art/exports/<library>/<collection>.glb`. It changes only the in-memory scene. The files are for interchange with other Blender and Three.js projects. WinterCast includes the costume bindings, walk cycle and Landing shape keys. Hidden damage layers, procedural shader code, camera effects and gameplay logic stay in their respective source files. A GLB material can only approximate layered Blender shaders.

## Runtime boundary

The browser builds continue to use [runtime assets](../src/assets/README.md) and the existing procedural meshes. Blender is optional for building and playing. Saving a scene or exporting a GLB does not update the game automatically.

The meshes were captured from the Classic and Winter constructors before visibility culling. The characters use the original hog rig, current face shapes, hair batches and the fitted costume scene. Duplicate polygons reported by Blender were removed from the authoring meshes with vertex positions preserved. The [Classic images](../src/assets/textures/classic/) and the [family photo](../src/assets/textures/piglets.png) are referenced by relative path. The body map and generated material samples are packed in the libraries. Blender previews use studio lighting. Wind, snowfall, sky, surface shading, hand damage, combat poses and particles are animated by the game. Compare the browser builds at fixed camera positions using the [rendering checks](../docs/performance.md).

When publishing an edit, check the object's `module` property or the [source map](../README.md) for the corresponding constructor. Update the matching runtime data or add an asset loader there. Record new shipped files in the asset guide. The full character export has a different hierarchy from the body-only [hog.glb](../src/assets/models/hog.glb). Preserve the shared skeleton and check both editions when changing its data. Run the [game checks](../docs/testing.md) and compare the affected views before merging.
