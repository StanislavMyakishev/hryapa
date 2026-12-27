import * as T from "three";
import { grade, surface } from "./retro";
import { bake, box, cyl, group, shape } from "./shapes";

// One linear tile for all the carpentry. R carries plank edges and nail heads,
// G the long fibres without joints, B the chipped finish and damp patches.
function cutTimber() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 903;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const values = Array.from({ length: size * size }, rand);
  const noise = (x: number, y: number, w: number, h: number) =>
    values[Math.floor(y / h) * size + Math.floor(x / w)];
  for (let x = 0; x < size; x++) {
    const u = x % 16;
    const board = rand() * 0.05 + 0.73 + 0.22 * noise(x, 0, 16, size);
    for (let y = 0; y < size; y++) {
      const streak =
        noise(x, y, 2, 16) * 0.28 +
        noise(x, y, 1, 7) * 0.23 +
        noise(x, y, 4, 36) * 0.24 +
        noise(x, y, 1, 2) * 0.12;
      const patch =
        0.39 * noise(x, y, 4, 6) + 0.37 * noise(x, y, 2, 3) + 0.24 * rand();
      const raw = 0.18 + streak;
      let plank = raw * board;
      if (u === 0) plank *= 0.27;
      if (u === 1) plank *= 1.33;
      if (u === 15) plank *= 0.67;
      if ((u === 3 || u === 12) && y % 112 === 26) plank = 0.12;
      if ((u === 3 || u === 12) && y % 112 === 27) plank = 0.97;
      const offset = (x + y * size) * 4;
      pixels[offset] = Math.min(255, plank * 255);
      pixels[offset + 1] = Math.min(255, raw * 255);
      pixels[offset + 2] = patch * 255;
      pixels[offset + 3] = 255;
    }
  }
  const map = surface(new T.DataTexture(pixels, size, size));
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const finishes = {
  siding: `
    diffuseColor.rgb=vec3(.118,.081,.060)*timber.r;
    diffuseColor.rgb*=1.-.55*smoothstep(4.6,6.1,localPos.y);
  `,
  frame: `
    diffuseColor.rgb*=.57+.56*timber.g;
    if(localPos.y>=5.82 && abs(localPos.z)>4.47 && abs(localPos.z)<4.51)
      diffuseColor.rgb=vec3(.12,.078,.056)*timber.r*.76;
    if(vColor.r>.7) diffuseColor.rgb*=.84-.5*step(.74,timber.b);
  `,
  doors: `
    if(vColor.r>.7){
      diffuseColor.rgb*=.66+timber.g*.26-.55*step(.70,timber.b);
    }else if(vColor.r>.17){
      diffuseColor.rgb*=vec3(1.05,.74,.85)*timber.g;
      diffuseColor.rgb+=step(.80,timber.b)*vec3(.078,.039,.023);
    }
  `,
  room: `
    if(localPos.y<.03){
      float path=1.-smoothstep(.0,3.8,abs(localPos.x));
      diffuseColor.rgb=vec3(.19,.118,.074)*timber.g*(.66+.48*path)*(.74+.52*timber.b);
      float joint=abs(fract((localPos.z+5.44)/.474+.5)-.5);
      diffuseColor.rgb*=1.-.63*smoothstep(.43,.492,joint);
      vec2 drip=(localPos.xz-vec2(1.36,1.25))*vec2(1.9,3.9);
      diffuseColor.rgb*=1.-.65*step(length(drip),.4+timber.b);
    } else {
      diffuseColor.rgb=vec3(.16,.103,.071)*timber.r;
      diffuseColor.rgb*=.62+.38*smoothstep(0.,1.4,localPos.y);
    }
  `,
  rails: `
    diffuseColor.rgb*=.57+.74*timber.g;
    diffuseColor.rgb*=.55+.45*smoothstep(.03,.54,localPos.y-.19*timber.b);
    diffuseColor.rgb+=step(.79,timber.b)*vec3(.052,.031,.011);
  `,
  props: `
    diffuseColor.rgb*=.20+.68*timber.g+.43*timber.b;
    diffuseColor.rgb+=vec3(.088,.063,.042)*step(.79,timber.b);
  `,
};
type Part = keyof typeof finishes;
let tile: T.Texture | undefined;
const palette = new Map<Part, T.MeshStandardMaterial>();

// Project in the baked mesh's coordinates, independent of box dimensions.
// This also keeps scratches fixed to each door as it slides open.
export function classicFinish(part: Part) {
  const cached = palette.get(part);
  if (cached) return cached;
  const material = grade(
    new T.MeshStandardMaterial({
      map: (tile ??= cutTimber()),
      vertexColors: true,
      roughness: 0.89,
      flatShading: true,
      side: T.DoubleSide,
    }),
  );
  const base = material.onBeforeCompile;
  const outside = part === "doors" || part === "frame" || part === "siding";
  material.customProgramCacheKey = () => "classic-" + part;
  material.onBeforeCompile = (shader, renderer) => {
    base.call(material, shader, renderer);
    const varyings = "varying vec3 localPos; varying vec2 grainUV;\n";
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      localPos=position;
      grainUV=abs(normal.x)>.7?position.zy:position.xy;
      if(abs(normal.y)>.7) grainUV=position.zx;
      ${part === "rails" ? "if(color.r>.16 && abs(normal.y)<.7) grainUV=grainUV.yx;" : ""}
      grainUV*= ${outside ? ".164" : ".125"};
    `,
      );
    shader.fragmentShader =
      varyings +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          "vec3 timber=texture2D(map,grainUV).rgb;",
        )
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        ${finishes[part]}
        ${
          outside
            ? `
        float soak=1.-smoothstep(.05,.81,localPos.y-.46*timber.b);
        diffuseColor.rgb*=1.-soak*.46;
        `
            : ""
        }
      `,
        );
    if (outside)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
      #include <emissivemap_fragment>
      vec3 bulb=localPos-vec3(0.,5.24,${part === "doors" ? ".18" : "4.77"});
      float pool=max(0.,1.-length(bulb*vec3(.60,.71,1.09)));
      totalEmissiveRadiance+=vec3(.30,.122,.025)*pool*pool*(.34+timber.g);
    `,
      );
  };
  palette.set(part, material);
  return material;
}

// Retain each original Winter material. Prepare Classic variants on first use.
export function barnFinishes() {
  const parts: {
    mesh: T.Mesh;
    part: Part;
    original: T.Material | T.Material[];
  }[] = [];
  let active = false;
  return {
    add(mesh: T.Mesh, part: Part) {
      parts.push({ mesh, part, original: mesh.material });
      if (active) mesh.material = classicFinish(part);
    },
    classic(enabled: boolean) {
      if (active === enabled) return;
      active = enabled;
      for (const { mesh, part, original } of parts)
        mesh.material = enabled ? classicFinish(part) : original;
    },
  };
}

export function porchLamp(barn: T.Group) {
  const lamp = group(barn, 0, 5.27, 4.91);
  box(lamp, 0x211c1b, 0, 0.24, -0.2, 0.12, 0.1, 0.58);
  cyl(lamp, 0x29272b, 0, 0.16, 0, 0.082, 0.19);
  shape(
    lamp,
    new T.CylinderGeometry(0.11, 0.35, 0.15, 12),
    0x6a3224,
    0,
    0.1,
    0,
    1,
    1,
    1,
  );
  cyl(lamp, 0x33231e, 0, 0.023, 0, 0.36, 0.044);
  const glass = group(barn, 0, 5.27, 4.91);
  cyl(glass, 0xffbb4a, 0, -0.015, 0, 0.292, 0.03);
  cyl(glass, 0xffefaa, 0, -0.125, 0, 0.111, 0.24);
  bake(lamp);
  bake(glass, new T.MeshBasicMaterial({ vertexColors: true }));
  // A local halo avoids adding a scene light that would relight the bosses.
  const disc = document.createElement("canvas");
  disc.width = disc.height = 64;
  const ctx = disc.getContext("2d")!;
  const halo = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  halo.addColorStop(0, "#ffcf6ebf");
  halo.addColorStop(0.24, "#ff9b334f");
  halo.addColorStop(1, "#e54b0000");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 64, 64);
  const glow = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(disc),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  glow.scale.set(2, 2, 1);
  glow.position.set(0, -0.091, 0.17);
  glass.add(glow);
  return (visible: boolean) => {
    glass.visible = lamp.visible = visible;
  };
}

// A continuous view across the four panes, with a second distant tree line.
function rainGlass() {
  const pane = document.createElement("canvas");
  pane.width = 384;
  pane.height = 64;
  const c = pane.getContext("2d")!;
  c.fillStyle = "#8b9ba2";
  c.fillRect(0, 0, 384, 64);
  let seed = 2179;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [band, color] of ["#708391", "#465961"].entries()) {
    c.fillStyle = color;
    for (let i = 0; i < 36; i++) {
      const x = Math.floor(rand() * 384),
        height = Math.floor(50 - 14 * band - 28 * rand());
      for (let j = 0; j < height; j++) {
        const w = Math.floor(j * (0.24 + 0.17 * rand()));
        c.fillRect(x - w, 64 - height + j, 2 * w + 1, 1);
      }
    }
  }
  for (let i = 0; i < 530; i++) {
    c.fillStyle = i % 3 ? "#c5deeb26" : "#233a4b30";
    c.fillRect(
      Math.floor(rand() * 384),
      Math.floor(rand() * 64),
      1,
      1 + Math.floor(rand() * 9),
    );
  }
  const map = surface(new T.CanvasTexture(pane));
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vMapUv=vec2(.5+position.z/10.2,.5+(position.y-5.04)/1.64);
    `,
    );
  };
  return mat;
}

export function workshopGlass(mesh: T.Mesh) {
  const winter = mesh.material;
  let glass: T.MeshBasicMaterial | undefined;
  return (classic: boolean) => {
    mesh.material = classic ? (glass ??= rainGlass()) : winter;
  };
}
