import * as T from "three";
import { sources, type ClassicSource } from "./assets/textures/classic";

type Sampler = {
  source: ClassicSource;
  wrapS?: T.Wrapping;
  wrapT?: T.Wrapping;
  anisotropy?: number;
  colorSpace?: T.ColorSpace;
};
const mirror = T.MirroredRepeatWrapping;
const repeat = T.RepeatWrapping;

// Painted shaders use raw samples. Three's standard and basic materials
// expect sRGB colour maps. Keep the two panorama samplers independent.
export const profiles = {
  soil: { source: "soil", wrapS: repeat, wrapT: repeat, anisotropy: 4 },
  turf: { source: "grass", wrapS: mirror, wrapT: mirror, anisotropy: 4 },
  barn: { source: "barn", colorSpace: T.SRGBColorSpace, anisotropy: 4 },
  corn: { source: "corn" },
  foliage: { source: "foliage" },
  sky: { source: "vista", wrapS: mirror },
  window: { source: "vista", colorSpace: T.SRGBColorSpace },
} as const satisfies Record<string, Sampler>;
type Profile = keyof typeof profiles;

const images = new Map<ClassicSource, Promise<HTMLImageElement>>();
const maps = new Map<Profile, T.Texture>();
function image(id: ClassicSource) {
  let pending = images.get(id);
  if (!pending) {
    pending = new T.ImageLoader().loadAsync(sources[id]().href);
    images.set(id, pending);
  }
  return pending;
}

// Request all yard images before assembling the meshes. No work on Winter.
export function warmClassicTextures() {
  for (const id of Object.keys(sources) as ClassicSource[])
    if (id !== "corn") void image(id);
}

// Borrowed for the lifetime of the yard. Do not mutate or dispose at call sites.
export function classicTexture(name: Profile) {
  const cached = maps.get(name);
  if (cached) return cached;
  const { source, ...sampler } = profiles[name];
  const texture = new T.Texture();
  texture.name = "classic/" + name;
  Object.assign(texture, sampler);
  maps.set(name, texture);
  image(source).then(
    (img) => {
      texture.image = img;
      texture.needsUpdate = true;
    },
    () => console.error("Could not load Classic texture", source),
  );
  return texture;
}
