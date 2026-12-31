import * as T from "three";
import { bake, box, cyl, group, shape } from "../../render/shapes";
import { photoSpot } from "../yard";

// A brass reading lamp stays on the cabinet after the photo has been taken.
function readingLamp(root: T.Group) {
  const lamp = group(root, photoSpot.x - 0.744, photoSpot.y, -4.771);
  lamp.rotation.y = Math.PI;
  lamp.scale.setScalar(0.885);
  const brass = 0xc89243,
    enamel = 0x226051;
  cyl(lamp, 0x352421, 0, 0.033, 0, 0.224, 0.066);
  cyl(lamp, brass, 0, 0.078, 0, 0.165, 0.05);
  cyl(lamp, brass, 0, 0.72, 0, 0.04, 1.26);
  cyl(lamp, brass, -0.216, 1.35, 0, 0.036, 0.52).rotation.z = Math.PI / 2;
  const shade = group(lamp, -0.439, 1.31, 0);
  shade.rotation.z = -0.42;
  cyl(shade, brass, 0, 0, 0, 0.086, 0.17);
  shape(
    shade,
    new T.CylinderGeometry(0.1, 0.29, 0.24, 12),
    enamel,
    0,
    -0.16,
    0,
    1,
    1,
    1,
  );
  cyl(shade, brass, 0, -0.28, 0, 0.293, 0.032);
  const bulb = new T.Mesh(
    new T.SphereGeometry(0.107, 12, 8),
    new T.MeshBasicMaterial({ color: 0xfff0ac }),
  );
  bulb.position.set(-0.56, 1.02, 0);
  bake(lamp);
  lamp.add(bulb);
  const glow = new T.PointLight(0xffcf78, 3.2, 3.4, 2);
  glow.position.set(-0.57, 0.964, -0.14);
  lamp.add(glow);
}

export function photoTexture(snapshot: HTMLImageElement) {
  const map = new T.Texture(snapshot);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.NearestFilter;
  return map;
}

// Start on game entry so the print can load during the drive or fight.
// An image without a source reports complete even before its first request.
export function preparePhoto(map: T.Texture) {
  const image = map.image as HTMLImageElement;
  if (image.hasAttribute("src")) return;
  image.addEventListener("load", () => (map.needsUpdate = true), {
    once: true,
  });
  image.src = new URL(
    "../../assets/textures/piglets.png",
    import.meta.url,
  ).href;
}

export function familyPhoto(root: T.Group, map: T.Texture) {
  readingLamp(root);
  const frame = group(root, photoSpot.x, photoSpot.y + 0.011, photoSpot.z);
  frame.rotation.y = 0.156;
  frame.scale.setScalar(0.855);
  frame.name = "Framed photo";
  frame.rotation.x = -0.15;
  box(frame, 0x522d20, 0, 0.515, 0, 1.44, 1.03, 0.086);
  box(frame, 0xe9a954, 0, 0.515, 0.048, 1.39, 0.98, 0.04);
  box(frame, 0xffefc9, 0, 0.515, 0.075, 1.32, 0.91, 0.026);
  box(frame, 0x542a1a, 0, 0.28, -0.22, 0.33, 0.69, 0.052).rotation.x = 0.55;
  bake(frame);
  const print = new T.Mesh(
    new T.PlaneGeometry(1.23, 0.82),
    new T.MeshBasicMaterial({ map }),
  );
  print.position.set(0, 0.515, 0.09);
  frame.add(print);

  const glint = group(frame, -0.64, 0.963, 0.105);
  box(glint, 0xffefb5, 0, 0, 0, 0.28, 0.034, 0.01);
  box(glint, 0xffefb5, 0, 0, 0, 0.038, 0.37, 0.01);
  box(glint, 0xffffff, 0, 0, 0, 0.087, 0.093, 0.02);
  bake(glint, new T.MeshBasicMaterial({ vertexColors: true }));
  return (taken: boolean, t: number) => {
    frame.visible = !taken;
    glint.scale.setScalar(Math.max(0, Math.cos(2.6 * t)) ** 4);
  };
}
