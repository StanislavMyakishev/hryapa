import * as T from "three";
import { group, bake, cyl, orb } from "./shapes";
import { wipeHand } from "./wipe-hand";
import { photoPose, printSize } from "./photo-pose";
import { jacket } from "./jacket";
import { keepDuration } from "./sim";

const ease = T.MathUtils.smoothstep;

// The thumb stays in front of the print. Four fingers grip its back edge.
function hold(parent: T.Object3D) {
  const grip = group(parent);
  for (let i = 0; i < 4; i++) {
    const finger = group(grip, -1, -i * 4.6, -3.3);
    finger.rotation.z = 0.14 - 0.12 * i;
    orb(finger, 0xd18c66, 6 - i * 0.7, 0, 0, 10 - i * 0.65, 2.52, 2.14);
    orb(finger, 0xe29b71, -2, 0, 0.7, 4.4, 2.42, 2.22);
  }
  orb(grip, 0xd89069, -6, -10, -1, 7, 12.5, 6.1).rotation.z = -0.42;
  orb(grip, 0xeca579, -3, -9, 3, 4.65, 8.7, 3.8).rotation.z = -0.48;
  orb(grip, 0xe6a075, 1, -4, 3.4, 3.67, 6.78, 3.1).rotation.z = -0.75;
  orb(grip, 0xf2ab7b, 5.6, -0.65, 3, 3.5, 5.57, 2.94).rotation.z = -0.98;
  orb(grip, 0xf9c6a9, 6.6, 0.02, 5.61, 2.26, 2.97, 0.46).rotation.z = -0.98;
  orb(grip, 0xb86c50, 2, -3.3, 6.08, 1.98, 0.25, 0.23).rotation.z = -0.86;
  const arm = group(grip, -8, -14, 2);
  arm.rotation.set(-0.26, 0, -0.8, "ZXY");
  cyl(arm, 0xe4a073, 0, -5, 0, 7.3, 15);
  cyl(arm, 0x342c28, 0, -108, 0, 12, 196);
  for (const [y, r, h, color] of [
    [-13, 10, 10, 0x49332b],
    [-16, 10.5, 1.3, 0x715242],
    [-10, 10.2, 1.1, 0x835d4b],
    [-27, 12.7, 3, 0x261e1b],
  ]) {
    cyl(arm, color, 0, y, 0, r, h);
  }
  bake(grip);
  return grip;
}

function print(scene: T.Scene, map: T.Texture) {
  const paper = group(scene);
  paper.name = "Family photo";
  const card = new T.Mesh(
    new T.BoxGeometry(printSize.width, printSize.height, 0.4),
    new T.MeshBasicMaterial({ color: 0xfff1d2 }),
  );
  const image = new T.Mesh(
    new T.PlaneGeometry(83, (83 * 2) / 3),
    new T.MeshBasicMaterial({ map }),
  );
  image.position.set(0, 3.33, 0.23);
  const label = document.createElement("canvas");
  label.width = 480;
  label.height = 48;
  const c = label.getContext("2d")!;
  c.fillStyle = "#fff1d2";
  c.fillRect(0, 0, 480, 48);
  c.textAlign = "center";
  c.fillStyle = "#612e20";
  c.font = '36px "Jersey 10", monospace';
  c.fillText(
    document.querySelector("#keepsake figcaption")!.textContent!.trim(),
    240,
    35,
    464,
  );
  const texture = new T.CanvasTexture(label);
  texture.colorSpace = T.SRGBColorSpace;
  const caption = new T.Mesh(
    new T.PlaneGeometry(64, 6.4),
    new T.MeshBasicMaterial({ map: texture }),
  );
  caption.position.set(0, -28.3, 0.24);
  paper.add(card, image, caption);
  return paper;
}

// Look along the player's chest. The collar is nearest the eye and the
// feet recede towards the top of the frame. The camera pivots at the eye.
export function lookDown(t: number) {
  return ease(t, 1.63, 2.34) * (1 - ease(t, 3.13, keepDuration));
}

// A wet lower eyelid catches the light before the hand reaches the eye.
// Keep both lids in screen space, in front of the hand and the photograph.
function blink(scene: T.Scene) {
  const close = { value: 0 },
    wet = { value: 0 };
  const lids = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: { close, wet },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 p;
        void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}`,
      fragmentShader: `varying vec2 p;
        uniform float close, wet;
        void main(){
          float arch=1.-.33*p.x*p.x;
          float lower=-1.24+close*1.17+.28*wet+(1.-arch)*(.72*wet+.25*close);
          float upper=1.38-close*1.6-(1.-arch)*.85;
          float edge=min(p.y-lower,upper-p.y);
          float mask=1.-smoothstep(-.06,.08,edge);
          float bead=exp(-92.*pow(abs(p.x-.33),2.));
          float rim=p.y-lower-.08*bead*wet+.009*sin(18.*p.x);
          float water=wet*(1.-smoothstep(.0,.13,rim))*smoothstep(-.03,.005,p.y-lower);
          float glint=(1.-smoothstep(.001,.012,abs(rim-.014)))*(.23+.75*bead);
          vec3 shine=vec3(.39,.51,.57)+glint;
          gl_FragColor=vec4(mix(vec3(.032,.016,.009),shine,water),max(mask,water*.78));
        }`,
    }),
  );
  lids.renderOrder = 5;
  lids.frustumCulled = false;
  scene.add(lids);
  return (t: number) => {
    close.value = ease(t, 0.98, 1.18) * (1 - ease(t, 1.2, 1.52));
    wet.value = ease(t, 0.03, 0.76) * (1 - ease(t, 1.04, 1.18));
    lids.visible = t < 1.6;
  };
}

export function keepScene(map: T.Texture) {
  const scene = new T.Scene();
  // At z=0 a hundred units fill the height of the screen.
  const camera = new T.PerspectiveCamera(
    (2 * Math.atan(0.5) * 180) / Math.PI,
    1,
    0.1,
    520,
  );
  camera.position.z = 100;
  const shade = new T.Mesh(
    new T.PlaneGeometry(1600, 620),
    new T.MeshBasicMaterial({
      color: 0x120b0a,
      transparent: true,
      depthWrite: false,
    }),
  );
  shade.position.z = -400;
  scene.add(shade);
  const light = new T.DirectionalLight(0xffe6c1, 2.06);
  light.position.set(-5, 9, 7);
  scene.add(light, new T.HemisphereLight(0xffedd5, 0xb89c8c, 1.22));
  const eye = group(scene, 0, 0, camera.position.z);
  const coat = jacket(eye);
  const inclination = 1.12;
  coat.rotation.set(-inclination, 0, Math.PI);
  coat.position.set(14, -14, -100);
  const photo = print(scene, map);
  const left = hold(scene);
  const right = wipeHand(scene);
  const eyelids = blink(scene);
  const drop = group(right, 6, 4.3, 3.15);
  orb(drop, 0xbce9ff, 0, 0, 0, 0.85, 0.68, 0.61);
  orb(drop, 0xffffff, -0.26, 0.23, 0.56, 0.23);
  bake(drop);
  const target = new T.Vector3();

  const body = group(eye);
  const arms = group(scene);
  const classic = photoPose(body, arms, photo);

  function update(
    t: number,
    aspect: number,
    reduced: boolean,
    isClassic: boolean,
    hp: number,
  ) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const dip = lookDown(t);
    const enter = ease(t, 0.06, 0.58);
    const lift = ease(t, 3.13, keepDuration);
    eye.rotation.x = -1.65 * (1 - dip);
    shade.material.opacity = (0.78 - 0.49 * dip) * (1 - lift);
    eyelids(t);
    const size = Math.min(
      (0.84 * aspect * 100) / printSize.width,
      1,
      105000 / innerHeight / printSize.width,
    );
    body.visible = arms.visible = isClassic;
    if (isClassic) {
      coat.visible = left.visible = right.visible = false;
      classic(t, size, hp, reduced);
      return { scene, camera };
    }
    coat.visible = left.visible = true;

    // Lower the print out of the way, then brush the eye with the
    // side of the finger. Perspective enlarges the knuckles on approach.
    const reach = ease(t, 0.49, 1.03),
      wipe = ease(t, 1.03, 1.61),
      lower = ease(t, 1.45, 1.92);
    right.position.set(
      48 - 70 * reach + 31 * wipe + 48 * lower,
      -68 + 72 * reach + 2 * wipe - 75 * lower,
      8 + 73 * reach - 72 * lower,
    );
    right.rotation.z = -0.37 * (1 - reach) - 0.24 * wipe - 0.47 * lower;
    right.visible = t > 0.48 && t < 1.94;
    drop.visible = t > 1.17;
    drop.position.x = 6 - 2 * lower;

    const lowerPrint = ease(t, 0.47, 1.05);
    const align = ease(t, 1.68, 2.32);
    const tip = ease(t, 2.28, 2.59);
    const tuck = ease(t, 2.54, 3.02);
    const release = ease(t, 2.81, 3.16);
    const scale = T.MathUtils.lerp(size * (1 - 0.16 * enter), 0.54, align);
    const shake = reduced ? 0 : Math.sin(22 * t) * 0.36 * enter * (1 - align);
    photo.scale.setScalar(scale);
    photo.position.set(
      -10 * enter - 11 * lowerPrint + shake,
      7 - 10 * enter - 55 * lowerPrint,
      0,
    );
    // The top edge goes in first. Keep the card inside the gap between
    // the pocket lining and its stitched lip all the way down.
    target.set(0, 20 - 39 * tuck, 20 * (1 - tip));
    target.applyQuaternion(coat.quaternion).add(coat.position);
    photo.position.lerp(target.add(eye.position), align);
    photo.position.y -= 160 * lift;
    photo.rotation.set(
      -0.28 * lowerPrint * (1 - align) -
        (0.26 + (inclination - 0.26) * tip) * align,
      0,
      (0.052 + 0.058 * enter + 0.18 * lowerPrint + shake * 0.014) * (1 - align),
    );
    photo.visible = t < 3.03;
    left.scale.setScalar(scale * (1 + 0.36 * align));
    left.position
      .set(-43.5, 27 - 48 * align, 0)
      .multiplyScalar(scale)
      .applyQuaternion(photo.quaternion)
      .add(photo.position);
    left.position.x -= 80 * (1 - enter) + 52 * release;
    left.position.y -= 42 * (1 - enter) + 48 * release;
    left.position.z += 5 * tip + 10 * tuck + 14 * release;
    left.rotation.set(
      photo.rotation.x * 0.82,
      0,
      photo.rotation.z - 0.36 * align + 0.2 * release,
    );
    return { scene, camera };
  }
  return update;
}
