# Classic art library

Open [Classic.blend](blender/Classic.blend) in Blender 4.3.2 with the repository checked out. It assembles the yard, characters, cabinet and parked bike by reference. Change placement here. To edit a mesh, open the file that owns it, save it and reload the linked library in Classic. Keep the directory structure intact so Blender can find the shared textures.

## Where to edit

- [Characters.blend](blender/Characters.blend) opens on Classic. Agrel, Stas and Dilyara each have a body, a rig, a face and separate details. Select the face to edit the Blink, Jaw and Puff shape keys. Switch the armature to Pose Position and play the timeline to inspect the walk. The second scene shows the fitted Winter costumes on the shared rigs. Edits to the bodies affect both scenes.
- [Farm.blend](blender/Farm.blend) contains the yard, gate, road, barn exterior and workshop, pigsty and fair props. The placement meshes in Planting and Pigsty feed Geometry Nodes. Move points in Edit Mode or edit a single master in the hidden Plant and straw sources collection. Rotation, Scale and Tint are point attributes. Terrain has Growth and Contact masks.
- [Vehicles.blend](blender/Vehicles.blend) contains the motorcycle, the car interior seen during arrival and the first-person handlebars in three scenes. The wheels have axle pivots. The car has only the parts visible from the back seat.
- [Equipment.blend](blender/Equipment.blend) contains the revolver, bottle, basket, cigarette, lighter, hands, keepsake sequence and effect samples. Choose an item or its full pose with the hand. Injury controls the skin shape. Skeleton and tendon layers start hidden.
- [Arcade.blend](blender/Arcade.blend) contains HOG SPIN, including the lever, reels, push button and token. The display images show one game state.

In Blender preferences, add the [blender directory](blender/) under File Paths → Asset Libraries. In the Asset Browser, pick the library and drag a collection into a scene. Use Link for shared edits or Append for an independent variant. Commit catalog changes alongside the affected file. Review binary edits one file at a time and leave Blender backups and local exports out of Git.

## Check and reuse

From the repository root, use Blender's bundled Python. The first command checks the scene links, catalogs, meshes and rigs and lists available collection names. The second exports one collection with its pivot at the origin.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- check
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Vehicles Motorcycle
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Characters Stas
blender -b --factory-startup --disable-autoexec --python-exit-code 1 --python scripts/blender.py -- export Farm "Farm gate"
```

The [exporter](../scripts/blender.py) writes to `art/exports/<library>/<collection>.glb`. It changes only the in-memory scene. The files are for interchange with other Blender and Three.js projects. Hidden damage layers, the costume rig bindings, procedural shader code, camera effects and gameplay logic stay in their respective source files. A GLB material can only approximate layered Blender shaders.

## Runtime boundary

The browser builds continue to use [runtime assets](../src/assets/README.md) and the existing procedural meshes. Blender is optional for building and playing. Saving a scene or exporting a GLB does not update the game automatically.

The meshes were captured from the Classic constructors before visibility culling. The characters use the original hog rig, current face shapes, hair batches and the fitted costume scene. Duplicate polygons reported by Blender were removed from the authoring meshes with vertex positions preserved. The [Classic images](../src/assets/textures/classic/) and the [family photo](../src/assets/textures/piglets.png) are referenced by relative path. The body map and generated material samples are packed in the libraries. Blender previews use studio lighting. Wind, sky, surface shading, hand damage, combat poses and particles are animated by the game.

When publishing an edit, check the object's `module` property or the [source map](../README.md) for the corresponding constructor. Update the matching runtime data or add an asset loader there. Record new shipped files in the asset guide. The full character export has a different hierarchy from the body-only [hog.glb](../src/assets/models/hog.glb). Preserve the shared skeleton and check both editions when changing its data. Run the [game checks](../docs/testing.md) and compare the affected views before merging.
