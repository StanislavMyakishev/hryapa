"""Inspect the Blender library or export one marked collection. See art/README.md."""

import argparse
from pathlib import Path
import sys

import bpy

ROOT = Path(__file__).resolve().parents[1]
LIBRARY = ROOT / "art" / "blender"
BOOKS = ("Characters", "Farm", "Vehicles", "Equipment", "Arcade")


def open_book(book):
    bpy.ops.wm.open_mainfile(
        filepath=str(LIBRARY / f"{book}.blend"), load_ui=False, use_scripts=False
    )
    for item in [*bpy.data.libraries, *bpy.data.images]:
        if isinstance(item, bpy.types.Image):
            if item.packed_file or item.source != "FILE":
                continue
        path = Path(bpy.path.abspath(item.filepath, library=item.library)).resolve()
        if not (
            item.filepath.startswith("//")
            and path.is_relative_to(ROOT)
            and path.is_file()
        ):
            raise ValueError(f"{book} has a missing or non-portable link: {item.filepath}")
    for item in [*bpy.data.collections, *bpy.data.objects]:
        if item.is_missing:
            raise ValueError(f"{book} has an unresolved link to {item.name}")
    return {c.name: c for c in bpy.data.collections if c.asset_data and not c.library}


def check():
    catalogs = {
        row.split(":")[0]
        for row in (LIBRARY / "blender_assets.cats.txt").read_text().splitlines()
        if row.count(":") >= 2
    }
    open_book("Classic")
    links = {Path(lib.filepath).stem for lib in bpy.data.libraries}
    if not {"Characters", "Farm", "Vehicles", "Arcade"} <= links:
        raise ValueError(f"Unexpected Classic scene links: {links}")
    for book in BOOKS:
        assets = open_book(book)
        if not assets:
            raise ValueError(f"No assets in {book}")
        for name, collection in assets.items():
            if (
                collection.asset_data.catalog_id not in catalogs
                or not collection.all_objects
            ):
                raise ValueError(f"Uncatalogued or empty asset: {book} / {name}")
        for mesh in bpy.data.meshes:
            if mesh.validate(clean_customdata=False):
                raise ValueError(f"Invalid mesh: {book} / {mesh.name}")
        if book == "Characters":
            for name in ("Agrel", "Stas", "Dilyara"):
                objects = assets[name].all_objects
                rig = next(o for o in objects if o.type == "ARMATURE")
                face = next(o for o in objects if o.name.endswith(" · Face"))
                keys = set(face.data.shape_keys.key_blocks.keys())
                if (
                    not rig.animation_data
                    or not rig.animation_data.action
                    or not {"Blink", "Jaw", "Puff"} <= keys
                ):
                    raise ValueError(f"Incomplete character: {name}")
        print(f"{book} ({len(assets)}) — {', '.join(assets)}")


def export(book, name):
    assets = open_book(book)
    if name not in assets or Path(name).name != name:
        raise ValueError(f"Choose one of {', '.join(assets)}")
    asset = assets[name]
    if "Winter" in asset.asset_data.tags:
        raise ValueError("Costumes depend on the matching character rig. Use the Winter scene.")
    # Work in the owning scene. Several assets live outside the opening scene.
    scene = next(s for s in bpy.data.scenes if asset in s.collection.children_recursive)
    bpy.context.window.scene = scene
    objects = set(asset.all_objects)
    if book == "Characters":
        # The glTF exporter follows child relationships even into the costume scene.
        for obj in list(bpy.data.objects):
            if obj not in objects:
                bpy.data.objects.remove(obj, do_unlink=True)
    # Work in memory. Move the reusable collection origin to the GLB origin.
    for obj in objects:
        if obj.parent not in objects:
            obj.location -= asset.instance_offset
        # A GLB has no Geometry Nodes. Bake the straw points for the pigsty.
        for mod in obj.modifiers:
            if mod.type == "NODES":
                graph = mod.node_group
                output = next(n for n in graph.nodes if n.type == "GROUP_OUTPUT")
                socket = output.inputs[0]
                realize = graph.nodes.new("GeometryNodeRealizeInstances")
                graph.links.new(socket.links[0].from_socket, realize.inputs[0])
                graph.links.new(realize.outputs[0], socket)
        if obj.type == "ARMATURE":
            obj.data.pose_position = "POSE"
            obj.hide_render = False
            obj.hide_set(False)
    bpy.context.view_layer.update()
    dest = ROOT / "art" / "exports" / book / f"{name}.glb"
    dest.parent.mkdir(parents=True, exist_ok=True)
    status = bpy.ops.export_scene.gltf(
        filepath=str(dest),
        export_format="GLB",
        collection=name,
        export_apply=book == "Farm",
        use_active_scene=True,
        use_renderable=True,
        export_vertex_color="ACTIVE",
        export_animation_mode="SCENE",
        export_animations=book == "Characters",
        export_morph_animation=False,
        export_cameras=False,
        export_lights=False,
    )
    if "FINISHED" not in status or not dest.is_file() or not dest.stat().st_size:
        raise RuntimeError(f"Export failed for {name}")
    print(f"Wrote {dest.relative_to(ROOT)}")


parser = argparse.ArgumentParser(description=__doc__)
commands = parser.add_subparsers(dest="command", required=True)
commands.add_parser("check")
command = commands.add_parser("export")
command.add_argument("book", choices=BOOKS)
command.add_argument("name")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
if args.command == "check":
    check()
else:
    export(args.book, args.name)
