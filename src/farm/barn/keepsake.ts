import * as T from "three";
import { group } from "../../render/shapes";
import { photoPose, printSize } from "./photo-pose";
import { keepDuration } from "../sim";

const ease = T.MathUtils.smoothstep;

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
  const photo = print(scene, map);
  const eyelids = blink(scene);
  const pose = photoPose(group(eye), group(scene), photo);

  function update(t: number, aspect: number, reduced: boolean, hp: number) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    const dip = lookDown(t);
    const lift = ease(t, 3.13, keepDuration);
    eye.rotation.x = -1.65 * (1 - dip);
    shade.material.opacity = (0.78 - 0.49 * dip) * (1 - lift);
    eyelids(t);
    const size = Math.min(
      (0.84 * aspect * 100) / printSize.width,
      1,
      105000 / innerHeight / printSize.width,
    );
    pose(t, size, hp, reduced);
    return { scene, camera };
  }
  return update;
}
