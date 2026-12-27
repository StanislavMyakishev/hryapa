import * as T from "three";
import { grade } from "./retro";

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
  const map = new T.DataTexture(pixels, size, size);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

const finishes = {
  siding: `
    diffuseColor.rgb=tileAt(vec2(0.,.5)).rgb*1.35;
    diffuseColor.rgb*=1.-.55*smoothstep(4.6,6.1,localPos.y);
  `,
  frame: `
    diffuseColor.rgb*=.57+.56*timber.g;
    if(localPos.y>=5.82 && abs(localPos.z)>4.47 && abs(localPos.z)<4.51)
      diffuseColor.rgb=tileAt(vec2(0.,.5)).rgb;
    else if(localPos.y>=5.96 && vColor.r<.084 && abs(localPos.z)<5.01 && (abs(localPos.x)>.84 || localPos.y>7.12))
      diffuseColor.rgb=tileAt(vec2(0.)).rgb*(.95+.42*timber.g);
    if(vColor.r>.7) diffuseColor.rgb*=1.08-.27*smoothstep(.64,.83,timber.b);
  `,
  doors: `
    if(vColor.r>.7){
      diffuseColor.rgb*=.91+timber.g*.34-.26*smoothstep(.60,.83,timber.b);
    }else if(vColor.r>.17){
      diffuseColor.rgb=tileAt(vec2(.5)).rgb*1.48;
      diffuseColor.rgb+=smoothstep(.72,.89,timber.b)*vec3(.051,.032,.019);
    }
  `,
  room: `
    if(localPos.y<.03){
      float path=1.-smoothstep(.0,3.8,abs(localPos.x));
      diffuseColor.rgb=vec3(.19,.118,.074)*timber.g*(.66+.48*path)*(.74+.52*timber.b);
      float joint=abs(fract((localPos.z+5.44)/.474+.5)-.5);
      diffuseColor.rgb*=1.-.49*(1.-distant)*smoothstep(.43,.492,joint);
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
    diffuseColor.rgb+=smoothstep(.72,.89,timber.b)*vec3(.052,.031,.011);
  `,
  hay: `
    diffuseColor.rgb=tileAt(vec2(.5,0.)).rgb*(.22+1.12*vColor.r);
  `,
  props: `
    diffuseColor.rgb*=.20+.68*timber.g+.43*timber.b;
    diffuseColor.rgb+=vec3(.088,.063,.042)*smoothstep(.72,.89,timber.b);
  `,
};
type Part = keyof typeof finishes;
let tile: T.Texture | undefined;
let atlas: T.Texture | undefined;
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
  const painted = outside || part === "hay";
  if (painted && !atlas) {
    atlas = new T.TextureLoader().load(
      new URL("./assets/textures/fair-barnskin.webp", import.meta.url).href,
    );
    atlas.colorSpace = T.SRGBColorSpace;
    atlas.anisotropy = 4;
  }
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
    if (painted) shader.uniforms.fairTile = { value: atlas };
    shader.fragmentShader =
      varyings +
      (painted
        ? `
        uniform sampler2D fairTile;
        // Derivatives must be continuous where the atlas tile repeats.
        #define tileAt(offset) textureGrad(fairTile,tileUV+offset,tileDx,tileDy)
      `
        : "") +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
          float distant=smoothstep(4.,20.,vViewPosition.z);
          vec3 timber=texture2D(map,grainUV).rgb;
          timber=mix(timber,vec3(.5,.60,.5),.30*distant);
          ${
            painted
              ? `
          vec2 uvTile=grainUV*${part === "hay" ? "3.7" : "1."};
          vec2 tileDx=.476*dFdx(uvTile),tileDy=.476*dFdy(uvTile);
          vec2 tileUV=.012+.476*fract(uvTile);
          `
              : ""
          }
          `,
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

// One continuous landscape across all four panes on either side.
function harvestGlass() {
  const map = new T.TextureLoader().load(
    new URL("./assets/textures/fair-vista.webp", import.meta.url).href,
  );
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshBasicMaterial({ map });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vMapUv=vec2(.5+position.z/12.,.167+(position.y-5.04)*.18);
    `,
    );
  };
  return mat;
}

export function workshopGlass(mesh: T.Mesh) {
  const winter = mesh.material;
  let glass: T.MeshBasicMaterial | undefined;
  return (classic: boolean, morning = true) => {
    mesh.material = classic ? (glass ??= harvestGlass()) : winter;
    if (classic && glass) glass.color.setHex(morning ? 0xeedebc : 0x244979);
  };
}
