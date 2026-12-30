import * as T from "three";
import { gunzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { grade } from "../../render/retro";
import type { pig } from "../art";

const files = [
  new URL("../../assets/models/winter-angel.bin", import.meta.url),
  new URL("../../assets/models/winter-santa.bin", import.meta.url),
  new URL("../../assets/models/winter-reindeer.bin", import.meta.url),
];

function cloth() {
  const mat = grade(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.82,
    }),
  );
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 textile; varying vec4 fiber; varying vec3 rest;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nfiber=textile;rest=position;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec4 fiber; varying vec3 rest;",
      )
      .replace(
        "#include <color_fragment>",
        `
      vec3 grainCell=floor(rest*63.);
      vec3 h=fract(grainCell*.1031);h+=dot(h,h.yzx+33.33);
      float weave=fract((h.x+h.y)*h.z)-.5;
      diffuseColor.rgb*=pow(vColor.rgb,vec3(2.2))*fiber.x*(1.+weave*fiber.w*.64);
    `,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "float roughnessFactor=clamp(fiber.y+.084,.33,1.);",
      )
      .replace(
        "#include <metalnessmap_fragment>",
        "float metalnessFactor=fiber.z*.47;",
      );
  };
  mat.customProgramCacheKey = () => "winter-weave-1";
  return mat;
}
// Each COAT file contains a JSON draw list and one gzipped buffer.
// Attributes are four-byte aligned. Positions are stored in 1/3000 units.
type Part = { g: string; nv: number; nt: number };
async function loadParts(url: URL) {
  const res = await fetch(url, { priority: "low" });
  if (!res.ok) throw Error("Could not load winter costume");
  const file = await res.arrayBuffer(),
    header = new DataView(file),
    headerLength = header.getUint32(4, true);
  if (header.getUint32(0) !== 0x434f4154) throw Error("Bad costume");
  const info: { pieces: Part[] } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(file, 12, headerLength)),
  );
  // Let the browser decompress the mesh while the menu keeps drawing.
  const compressed = new Uint8Array(file, 12 + headerLength);
  const bytes =
    typeof DecompressionStream === "undefined"
      ? gunzipSync(compressed)
      : new Uint8Array(
          await new Response(
            new Blob([compressed])
              .stream()
              .pipeThrough(new DecompressionStream("gzip")),
          ).arrayBuffer(),
        );
  let offset = 0;
  function take<T>(
    Type: {
      new (b: ArrayBufferLike, start: number, len: number): T;
      BYTES_PER_ELEMENT: number;
    },
    len: number,
  ) {
    const value = new Type(bytes.buffer, bytes.byteOffset + offset, len);
    offset = (offset + len * Type.BYTES_PER_ELEMENT + 3) & ~3;
    return value;
  }
  const pieces = [];
  for (const { g, nv, nt } of info.pieces) {
    const geo = new T.BufferGeometry();
    const pos = take(Int16Array, nv * 3);
    const positions = new Float32Array(pos.length);
    for (let i = 0; i < pos.length; i++) positions[i] = pos[i] / 3000;
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    geo.setAttribute(
      "normal",
      new T.BufferAttribute(take(Int8Array, nv * 3), 3, true),
    );
    geo.setAttribute(
      "color",
      new T.BufferAttribute(take(Uint8Array, nv * 3), 3, true),
    );
    geo.setAttribute(
      "textile",
      new T.BufferAttribute(take(Uint8Array, nv * 4), 4, true),
    );
    geo.setIndex(new T.BufferAttribute(take(Uint16Array, nt * 3), 1));
    pieces.push({ name: g, geo });
  }
  if (offset !== bytes.byteLength) throw Error("Truncated costume");
  return pieces;
}

function mantleMesh(
  geo: T.BufferGeometry,
  material: T.Material,
  hog: T.SkinnedMesh,
) {
  const pos = geo.getAttribute("position");
  const nv = pos.count;
  // Use the hog's bind space and the same three axial bones as its back.
  // Keep the draped hem clear of the separate leg joints.
  const joints = new Uint8Array(4 * nv),
    weights = new Float32Array(4 * nv);
  const bones = ["pelvis", "spine", "neck"].map((name) =>
    hog.skeleton.bones.findIndex((b) => b.name === name),
  );
  if (bones.includes(-1)) throw Error("Missing torso bone");
  const support = new Float32Array(3 * nv);
  for (let v = 0; v < nv; v++) {
    const z = pos.getZ(v);
    const rear = T.MathUtils.clamp((0.59 - z) / 3.2, 0, 1);
    const neck = T.MathUtils.clamp((z - 1.6) / 1.5, 0, 1);
    joints.set(bones, 4 * v);
    weights[4 * v] = rear;
    weights[4 * v + 1] = 1 - rear - neck;
    weights[4 * v + 2] = neck;
    // Lift the fabric where the rigid face meets the compressed torso.
    const y = pos.getY(v);
    support[3 * v + 1] =
      0.423 *
      T.MathUtils.smoothstep(y, 2.4, 5.1) *
      T.MathUtils.smoothstep(z, -0.74, 1.05);
  }
  geo.setAttribute("skinIndex", new T.BufferAttribute(joints, 4));
  geo.setAttribute("skinWeight", new T.BufferAttribute(weights, 4));
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [new T.BufferAttribute(support, 3)];
  const obj = new T.SkinnedMesh(geo, material);
  obj.bind(hog.skeleton, hog.bindMatrix);
  obj.boundingSphere = new T.Sphere(new T.Vector3(0, 3.55, -0.5), 7);
  return obj;
}

export function loadWinterOutfits() {
  return Promise.all(files.map(loadParts));
}

export function winterOutfit(
  p: ReturnType<typeof pig>,
  pieces: Awaited<ReturnType<typeof loadParts>>,
  sideHead?: T.Group,
) {
  const onHead = new T.Group(),
    onBody = new T.Group();
  onHead.name = "Winter accessories";
  onBody.name = "Winter mantle";
  // The costume uses the body's bind space. Undo the smaller head scale
  // without changing the original face, hair or animated parent.
  onHead.scale.set(1, 1, 1).divide(p.head.scale);
  onBody.position.y = -3.37;
  p.head.add(onHead);
  p.pivot.add(onBody);
  const mantle: T.SkinnedMesh[] = [];
  const hog = p.pivot.getObjectByName("hog") as T.SkinnedMesh;
  const material = cloth();
  for (const { name, geo } of pieces) {
    if (name.startsWith("head")) {
      const obj = new T.Mesh(geo, material);
      obj.name = "Winter headwear";
      obj.userData.winterOutfit = true;
      obj.position.set(0, -3.37, -2.25);
      onHead.add(obj);
    } else {
      const obj = mantleMesh(geo, material, hog);
      obj.name = "Winter cape";
      obj.userData.winterOutfit = true;
      onBody.add(obj);
      mantle.push(obj);
    }
  }
  // Santa's side heads share the accessory geometry and materials.
  // Their parent already follows the final boss's visibility.
  if (sideHead) {
    const copy = onHead.clone();
    copy.visible = true;
    sideHead.add(copy);
  }
  function setWinter(enabled: boolean) {
    onHead.visible = onBody.visible = enabled;
  }
  function pose(bend: number, brace: number, impact: number) {
    const amount = bend + 0.6 * brace + 0.32 * impact;
    for (const mesh of mantle) mesh.morphTargetInfluences![0] = amount;
  }
  return { setWinter, pose };
}
