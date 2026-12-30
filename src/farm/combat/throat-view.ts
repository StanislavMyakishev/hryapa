import * as T from "three";
import { throatDuration, throatOpen, throatRadius, type Boss } from "../actors";
import { surface } from "../../render/retro";
import type { pig } from "../art";

const { smoothstep, lerp } = T.MathUtils;
const tau = Math.PI * 2;

// All three pigs use the same chipped, painted shooting-gallery plate.
function bullseye() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const c = canvas.getContext("2d")!;
  c.translate(96, 96);
  const circle = (r: number, paint: string) => {
    c.fillStyle = paint;
    c.beginPath();
    c.arc(0, 0, r, 0, tau);
    c.fill();
  };
  const ivory = "#fff2cd",
    red = "#ae2019";
  circle(96, "#311b12");
  circle(91, "#b4834f");
  circle(87, ivory);
  circle(69, red);
  circle(51, ivory);
  circle(27, red);
  for (let i = 0; i < 4; i++) {
    c.rotate(tau / 4);
    c.fillStyle = "#582516";
    c.fillRect(-3, 74, 6, 9);
  }
  for (let i = 0; i < 130; i++) {
    c.fillStyle = i % 2 ? "#491f111f" : "#ffefcc52";
    c.fillRect(
      85 * Math.sin(i * 3),
      88 * Math.sin(61 * i),
      2 + (i % 8),
      1 + (i % 3),
    );
  }
  const map = surface(new T.CanvasTexture(canvas));
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map, side: T.DoubleSide });
}
const paint = bullseye();
const cuts = [0.07, 0.27, 0.54, 0.79, 1.07];
const wedges = cuts.slice(1).map((end, i) => {
  const a = cuts[i] * tau,
    b = end * tau;
  return {
    angle: (a + b) / 2,
    geometry: new T.CircleGeometry(1, 10, a, b - a),
  };
});

export function throatView({ mesh, head }: ReturnType<typeof pig>, id: number) {
  const center = id === 1 ? 0.995 : 0.768;
  const plate = new T.Group();
  plate.name = "Throat target";
  plate.visible = false;
  head.add(plate);
  const pieces = wedges.map(({ geometry }) => new T.Mesh(geometry, paint));
  plate.add(...pieces);

  // The face already has a recessed throat. Stretch the jaw around it on
  // the inhale, then press the lips together on a successful shot.
  const shape = new T.Vector4(0, 0, center, 0);
  const material = mesh.material;
  const grade = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    grade.call(material, shader, renderer);
    shader.uniforms.gasp = { value: shape };
    shader.vertexShader =
      "uniform vec4 gasp;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        if(position.z>0. && (gasp.x>0. || gasp.y>0.)){
          vec2 uvp=vec2(position.x/.84,(position.y+gasp.z)/.73);
          float jaw=1.-smoothstep(.85,1.93,length(uvp));
          transformed.xy+=vec2(.115*uvp.x,.32*uvp.y-.08)*jaw*gasp.x;
          transformed.y=mix(transformed.y,-gasp.z+.18+.055*uvp.x*uvp.x,jaw*gasp.y);
          transformed.z+=max(0.,2.8-transformed.z)*jaw*gasp.y;
          // A small bulge travels down under the chin as the plate goes in.
          if(gasp.w>0.){
            vec2 chin=vec2(position.x,position.y+gasp.z+.67+.72*gasp.w);
            float lump=(1.-smoothstep(.15,.83,length(chin)))*sin(3.14159*gasp.w);
            transformed.y-=.22*lump;
            transformed.z+=.28*lump;
          }
        }
        #include <project_vertex>`,
      );
  };
  function hide() {
    plate.visible = false;
    shape.x = shape.y = shape.w = 0;
  }
  function draw(b: Boss, t: number, reduced: boolean) {
    hide();
    const age = t - b.gaspAt;
    const hit = t - b.chokeAt;
    const open = throatOpen(b, t);
    const missed = b.chokeAt < b.gaspAt;
    const end = age - throatDuration;
    if (!open && hit >= 0.48 && (!missed || end >= 0.43)) return;

    // The plate tips away during the last part of the window, then the
    // mouth closes over it. Only a miss gets a gulp and a return nod.
    const tip = missed ? smoothstep(end, -0.21, 0.015) : 0;
    const swallow = missed
      ? smoothstep(end, -0.095, 0.055) * (1 - smoothstep(end, 0.18, 0.43))
      : 0;
    const choke = hit < 0.48 ? 1 - smoothstep(hit, 0.22, 0.48) : 0;
    const shut = Math.max(swallow, choke);
    const inhale = open
      ? (0.6 + 0.4 * smoothstep(age, 0, 0.09)) * (1 - swallow)
      : 0;
    const face = mesh.morphTargetInfluences!;
    shape.x = inhale;
    shape.y = shut;
    shape.w = missed && !reduced ? smoothstep(end, -0.03, 0.29) : 0;
    face[0] = Math.max(face[0], choke, swallow, 0.32 * inhale);
    face[1] = lerp(face[1], 0, Math.max(inhale, shut));
    face[2] = Math.max(face[2], 0.54 * choke, 0.91 * swallow, 0.25 * inhale);
    if (missed && !reduced) {
      const nod =
        smoothstep(end, 0.06, 0.21) * (1 - smoothstep(end, 0.21, 0.43));
      head.rotation.x +=
        -0.135 * tip * (1 - smoothstep(end, 0, 0.17)) + 0.105 * nod;
    }

    plate.visible = open || (!reduced && hit < 0.32);
    if (!plate.visible) return;
    const pop = reduced || !open ? 1 : smoothstep(age, 0, 0.12);
    plate.position.set(0, -center - 0.04 - 0.28 * tip, 2.95 - 1.18 * tip * tip);
    plate.rotation.set(
      0.11 + 0.42 * (1 - pop) - 1.22 * tip,
      0,
      -0.085 - 0.14 * tip,
    );
    const size = throatRadius * (0.68 + 0.32 * pop);
    plate.scale.set(
      size / head.scale.x,
      size / head.scale.y,
      size / head.scale.z,
    );
    const u = open ? 0 : hit / 0.32;
    for (const [i, piece] of pieces.entries()) {
      const a = wedges[i].angle;
      piece.position.set(
        3.2 * u * Math.cos(a),
        3 * u * Math.sin(a) - 3.4 * u * u,
        3.8 * u,
      );
      piece.rotation.set(u * (3 + i), u * (i - 2), -u * 2);
      piece.scale.setScalar(1 - smoothstep(u, 0.24, 1));
    }
  }
  return { draw, hide };
}
