import * as T from "three";
import { group } from "../src/render/shapes";
import { handlebars } from "./ride-bike";
import { glove } from "./ride-grip";
import { sleighPanel } from "./ride-sleigh";

// Logical dimensions are 360 x 104 with four extra rows for suspension travel.
// The double-size print matches the 414-line game raster on a 16:9 screen.
export function bakeSprites() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setSize(720, 216);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const cam = new T.OrthographicCamera(0, 360, 104, -4, 1, 500);
  cam.position.z = 200;

  function strip(winter: boolean) {
    const scene = new T.Scene();
    const root = group(scene);
    if (winter) sleighPanel(root);
    else handlebars(root);
    for (const side of [-1, 1]) {
      const hand = group(
        root,
        180 + (winter ? 104 : 135) * side,
        winter ? 37 : 40,
      );
      hand.rotation.z = -(winter ? 0.53 : 0.13) * side;
      hand.scale.x = -side;
      glove(hand, winter);
    }
    root.traverse((m) => {
      if (m instanceof T.Mesh && m.material.isMeshStandardMaterial)
        m.castShadow = m.receiveShadow = true;
    });
    const fill = new T.HemisphereLight();
    const sun = new T.DirectionalLight();
    sun.target.position.set(180, 39, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 512);
    sun.shadow.normalBias = 0.11;
    Object.assign(sun.shadow.camera, {
      left: -206,
      right: 206,
      top: 118,
      bottom: -118,
      far: 640,
    });
    sun.shadow.camera.updateProjectionMatrix();
    const rim = new T.DirectionalLight(0xffecc9, 1.5);
    rim.position.set(4, 7, -8);
    scene.add(fill, sun, sun.target, rim);

    const sheet = document.createElement("canvas");
    sheet.width = 720;
    sheet.height = 432;
    const ctx = sheet.getContext("2d")!;
    for (const indoors of [true, false]) {
      fill.color.setHex(indoors ? 0xffe6c6 : winter ? 0xc3d7ee : 0xe2e1d8);
      fill.groundColor.setHex(
        indoors ? 0x855045 : winter ? 0x9aafbe : 0x867261,
      );
      fill.intensity = indoors ? 0.68 : 1.44;
      sun.position.set(indoors ? 127 : 16, 280, indoors ? 70 : 164);
      sun.color.setHex(indoors ? 0xffd18c : winter ? 0xf3f6ff : 0xffebce);
      sun.intensity = indoors ? 3.38 : 1.78;
      rim.color.setHex(indoors || winter ? 0xc2dcff : 0xffecc9);
      rim.intensity = indoors ? 1.1 : 1.48;
      renderer.render(scene, cam);
      ctx.drawImage(renderer.domElement, 0, indoors ? 0 : 216);
    }
    return sheet.toDataURL();
  }
  return { handlebars: strip(false), sleigh: strip(true) };
}
