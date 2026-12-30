import * as T from "three";
import type { pig } from "./art";
import type { Reaction } from "./reaction";
import { grade, portraitGeometry } from "../render/retro";

const { smoothstep } = T.MathUtils;
type Actor = ReturnType<typeof pig>;
const ink = "#210e1a";
const plane = new T.PlaneGeometry();

// One cel sheet for the whole cast. Each column has a hand-drawn pose,
// mirrored at the nose. The eye line and face belong to the same 3D head.
function expressions() {
  const tile = document.createElement("canvas");
  tile.width = 1024;
  tile.height = 256;
  const c = tile.getContext("2d")!;
  function paint(path: string, color: string, width = 0) {
    const p = new Path2D(path);
    c.fillStyle = color;
    c.fill(p);
    if (width) {
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function dot(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function pupil(x: number, y: number, r: number, angry: boolean) {
    dot(x, y, r, ink);
    dot(x, y, r * 0.79, angry ? "#ed2914" : "#784530");
    dot(x, y + 0.9, r * 0.53, "#0a0811");
    dot(x - 3, y - 4, r * 0.26, "#fff9e8");
    dot(x + 3, y + 4, 1.72, angry ? "#ffc035" : "#ffcf88");
  }
  c.lineJoin = "round";
  for (let i = 0; i < 8; i++) {
    c.save();
    c.translate(i * 128, 0);
    if (i < 4) {
      const size = [0.48, 1.06, 1, 0.87][i];
      c.save();
      c.translate(64, 76);
      c.scale(1, size);
      c.translate(-64, -76);
      paint(
        "M18 72Q19 27 62 28Q110 25 110 72Q108 117 65 118Q21 118 18 72",
        "#fffae7",
        5,
      );
      paint("M21 71Q39 25 93 43Q66 17 34 43L20 58", "#c9b5b3");
      paint("M11 59L24 63Q44 8 103 47Q55 0 18 55", ink);
      pupil(i === 1 ? 61 : 56, 71, i === 1 ? 11 : 13, false);
      c.restore();
      paint("M13 26Q47 -14 112 20Q51 2 17 32Z", ink);
      paint("M98 108L115 92L106 109L116 104L110 113Z", ink);
    } else if (i === 4) {
      paint("M10 72Q63 86 119 51Q69 100 19 82Z", ink);
      paint("M6 57L21 48L103 27L117 29L66 46L15 63Z", ink);
    } else {
      const strong = i === 5;
      c.save();
      c.translate(0, 77);
      c.scale(1, strong ? 1.08 : i === 6 ? 0.94 : 0.83);
      c.translate(0, -77);
      const outline = "M12 89L115 35Q102 91 79 96Q43 107 12 89Z";
      paint(outline, "#fff3c9", 5);
      c.save();
      c.clip(new Path2D(outline));
      paint("M11 89L114 32L107 53L40 88Z", "#de9081");
      pupil(i === 7 ? 47 : 54, 80, strong ? 15 : 12, true);
      c.restore();
      paint("M8 80L125 22L112 39L125 33Q107 52 92 55L12 94Z", ink);
      c.restore();
      paint("M2 80L5 53L20 62Q97 1 126 12Q96 17 58 51L93 34L18 89Z", ink);
      paint("M7 61L3 37L21 57ZM94 95L124 63L111 87L124 79L105 101Z", ink);
      paint(
        "M7 96Q37 117 86 99L49 115L24 109ZM82 106L109 96L95 108Z",
        "#552331",
      );
      paint("M5 26L26 47L16 43ZM15 20L40 37L24 31Z", ink);
    }
    c.restore();
  }
  c.translate(0, 128);
  // A sweat drop, the four creases of a popped vein and a glint.
  paint("M68 8Q62 39 40 63C-3 116 97 143 96 85Q95 67 68 8Z", "#9fe6f5", 7);
  paint("M61 48Q40 77 44 87Q49 101 54 74Z", "#ffffff");
  c.translate(128, 0);
  for (let j = 0; j < 4; j++) {
    c.translate(64, 64);
    c.rotate(Math.PI / 2);
    c.translate(-64, -64);
    paint("M10 57L9 39Q38 44 41 11L59 9Q56 54 10 57Z", "#ff3621", 5);
    paint("M14 43Q40 43 45 14Q46 48 14 48Z", "#ffce55");
  }
  c.translate(128, 0);
  paint("M5 108L97 15L114 42L11 121ZM14 69L32 2L58 13Z", "#ffdb69", 6);
  // The angry jaw clenches between snorts. Keep the teeth and lip on the
  // same sheet as the eyes so the portrait never alters the game model.
  for (const gap of [0, 7, 15]) {
    c.translate(128, 0);
    paint(
      "M4 72L13 48Q24 23 62 25Q103 20 119 56L124 83L116 98Q64 84 11 101Z",
      ink,
    );
    paint(
      "M13 80L20 52Q28 34 63 33Q103 30 111 60L115 80L100 68Q60 54 28 70Z",
      "#fff4d1",
    );
    paint("M20 61Q26 29 67 34Q102 31 109 56Q72 31 20 61Z", "#d79973");
    paint("M28 66L37 49L33 66ZM60 61L64 44L66 61ZM87 64L86 46L94 68Z", ink);
    c.save();
    c.translate(0, gap);
    paint("M7 68Q60 61 121 66L122 97Q61 85 8 100Z", ink);
    paint("M15 90Q22 67 60 66Q101 64 115 89Q67 77 15 90Z", "#fff2cd");
    paint("M39 74L46 84L47 70ZM77 69L75 83L83 72Z", "#613241");
    c.restore();
    paint(
      "M9 85Q16 66 13 47Q28 58 30 78L23 85ZM100 79Q103 57 115 45L115 84Z",
      "#fff9e2",
      4,
    );
    paint("M4 48L19 27L6 36ZM106 26L126 47L121 34Z", ink);
  }
  const texture = new T.CanvasTexture(tile);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.NearestFilter;
  texture.minFilter = T.LinearFilter;
  texture.generateMipmaps = false;
  texture.repeat.set(1 / 8, 1 / 2);
  return texture;
}

function portrait(source: Actor, id: number, sheet: T.Texture) {
  // Make independent poses. In particular never animate or recolour the live
  // boss, and do not inherit its wound decals, hat or mobile distance index.
  const { head, face } = source.classicPortrait();
  face.geometry = portraitGeometry(source.mesh.geometry);
  face.material = grade(source.mesh.material.clone());
  face.material.emissive.setHex(0);
  const rig = new T.Group();
  rig.add(head);
  const eyes = sheet.clone(),
    teeth = sheet.clone(),
    accent = sheet.clone();
  const material = new T.MeshBasicMaterial({
    map: eyes,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const stare = new T.Group();
  head.add(stare);
  for (const side of [-1, 1]) {
    const eye = new T.Mesh(plane, material);
    eye.position.set(
      side * (id === 1 ? 1.02 : 0.858),
      id === 1 ? 1.047 + 0.132 * side : 1.101 + 0.028 * side,
      3.72,
    );
    eye.scale.set(side * 1.83, 1.83, 1);
    eye.renderOrder = 1;
    stare.add(eye);
  }
  const jaw = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map: teeth,
      transparent: true,
      depthWrite: false,
    }),
  );
  jaw.renderOrder = 1;
  head.add(jaw);
  const mark = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({
      map: accent,
      transparent: true,
      depthWrite: false,
    }),
  );
  mark.renderOrder = 2;
  head.add(mark);
  function pose(f: number, side: number, reduced: boolean) {
    // Let the surprise register before the brow snap. The two jaw accents
    // follow the snorts, then the pig leans into the glare.
    const furious = smoothstep(f, 24, 28);
    const cel =
      f < 2
        ? 0
        : f < 9
          ? 1
          : f < 21
            ? 2
            : f < 24
              ? 3
              : f < 26
                ? 4
                : f < 33
                  ? 5
                  : f < 56
                    ? 6
                    : 7;
    eyes.offset.set(cel / 8, 0.5);
    const pop = Math.sin(Math.PI * smoothstep(f, 0, 14));
    const hit = Math.sin(Math.PI * smoothstep(f, 25, 39));
    const grunt = Math.sin(Math.PI * smoothstep(f, 55, 72));
    const glare = smoothstep(f, 55, 83);
    const opening = hit + grunt;
    stare.position.y = -0.07 * furious - 0.038 * glare;
    stare.scale.x = 1 - (id === 1 ? 0.105 : 0.025) * furious;
    jaw.visible = f >= 26;
    teeth.offset.set((opening > 0.7 ? 5 : opening > 0.23 ? 4 : 3) / 8, 0);
    jaw.position.set(0, (id === 1 ? -0.81 : -0.56) - 0.054 * opening, 3.74);
    jaw.scale.set(id === 1 ? 2.01 : 2.25, 1.72 + 0.23 * opening, 1);
    const morph = face.morphTargetInfluences!;
    morph[0] = f >= 23 && f < 27 ? 0.83 : 0;
    morph[1] = 0.13 + 0.83 * furious - 0.43 * hit - 0.38 * grunt;
    morph[2] = 0.04 + 0.76 * furious + 0.26 * grunt;
    const turn = side || (id === 1 ? 1 : -1);
    const push = reduced ? 0 : pop * 0.07 + hit * 0.082 + grunt * 0.04;
    head.rotation.set(
      reduced ? 0 : -0.069 * pop + 0.078 * hit + 0.056 * grunt + 0.047 * glare,
      reduced ? 0 : -turn * 0.053 * (1 - furious),
      reduced ? 0 : turn * (0.053 - 0.115 * furious + 0.018 * grunt),
    );
    head.position.set(
      0,
      -0.2 -
        (side ? 0 : 0.16) +
        (id === 1 && !side ? 0.31 : 0.12) * furious +
        (reduced ? 0 : pop * 0.105),
      0,
    );
    head.scale.set(
      1 + push,
      1 + push + (reduced ? 0 : 0.056 * pop - 0.061 * hit),
      1,
    );
    accent.offset.set((furious ? 1 : side === 1 ? 2 : 0) / 8, 0);
    mark.visible = f >= 2 && cel !== 4;
    mark.position.set(
      turn * (furious ? 1.94 : 2.178),
      furious ? 1.63 : 1.78 - 0.41 * smoothstep(f, 2, 24),
      3.49,
    );
    mark.rotation.z = turn * (furious ? 0.2 : -0.1);
    mark.scale.setScalar(
      (furious ? 0.84 : 0.894) + push * 1.1 + (reduced ? 0 : grunt * 0.13),
    );
    return reduced ? 1 : 1 + 0.108 * furious + 0.065 * glare + 0.00038 * f;
  }
  function customerPose(frame: number, reduced: boolean) {
    stare.visible = frame >= 0;
    if (frame >= 0) {
      pose(frame, -1, reduced);
      head.position.y += 0.2;
    } else {
      mark.visible = jaw.visible = false;
      head.rotation.set(0, 0, 0);
      head.position.set(0, 0, 0);
      head.scale.setScalar(1);
      const morph = face.morphTargetInfluences!;
      morph[0] = 0;
      morph[1] = 0.55;
      morph[2] = 0;
    }
  }
  return { rig, pose, customerPose };
}

export function counterPortraits(actors: Actor[]) {
  const sheet = expressions();
  return actors.map((actor, i) => {
    const { rig, customerPose } = portrait(actor, i, sheet);
    return { head: rig, customerPose };
  });
}

// Angular screen tones and the brushwork of the panel gutters. All motion
// is sampled from the cut clock, so a stopped frame stays perfectly still.
function panel(overlay: boolean, uniforms: Record<string, T.IUniform>) {
  const mat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: overlay,
    vertexShader: `varying vec2 v;
   void main(){v=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`,
    fragmentShader: `
    varying vec2 v;
    uniform float t,aspect,pair,rage,impact;
    float hash(float seed){return fract(sin(seed*127.1+91.37)*43758.54);}
    void main(){
      vec2 p=(v-.5)*vec2(aspect,1.);
      float u=p.x-.19*p.y;
      float c=sign(u)*pair;
      vec2 q=p-vec2(c*aspect*.25,.055);
      float a=atan(q.y,q.x);
      float r=length(q*vec2(1./max(.7,aspect*(pair>.5?.54:1.)),1.));
      float n=a*33.74;
      float k=hash(floor(n));
      float h=hash(floor(n)+272.);
      float edge=min(v.y,1.-v.y);
      float sharp=abs(fract(n)-.5);
      float speed=sin(26.*t+k*128.);
      float line=smoothstep(.15+k*.28+.034*speed,.53+k*.1,r);
      float strokes=step(sharp,line*(.09+.39*h));
      float dots=step(length(fract(p*89.)-.5),clamp(.19+r*.31,0.,.39));
      #ifdef COVER
        float brush=.0017*sin(230.*p.y)+.0009*sin(495.*p.y);
        float slash=abs(u+brush);
        vec3 col=vec3(.066,.03,.067);
        float alpha=0.;
        if(pair>.5 && slash<.018) {
          alpha=1.;
          if(slash>.011)col=vec3(1.,.823,.5);
        }
        if(strokes>.5 && r>.422+.128*h && abs(u)>.025*pair){
          alpha=.69;
          col=mix(vec3(.12,.03,.09),vec3(1.,.84,.48),step(.61,k));
        }
        float border=.052+.014*p.x*sign(p.y)+.002*hash(floor(p.x*125.));
        if(edge<border+.007){alpha=1.;col=edge<border?vec3(.037,.022,.052):vec3(1.,.79,.45);}
        gl_FragColor=vec4(col,alpha);
      #else
        vec3 inner=mix(vec3(1.,.925,.66),vec3(1.,.615,.229),rage);
        vec3 outer=mix(vec3(.11,.155,.245),vec3(.37,.017,.087),rage);
        vec3 base=mix(inner,outer,smoothstep(.08,.61,r));
        base*=1.-.13*dots-.08*(c+.6);
        base=mix(base,mix(vec3(.138,.041,.08),vec3(1.,.846,.44),step(.47,h)),strokes*.74);
        gl_FragColor=vec4(base+impact*vec3(.33,.21,.057),1.);
      #endif
    }`,
    defines: overlay ? { COVER: 1 } : {},
  });
  const mesh = new T.Mesh(plane, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = overlay ? 10 : -10;
  return mesh;
}
export function reactionShot(actors: Actor[]) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  camera.position.z = 16;
  const sheet = expressions();
  const portraits = actors.map((a, i) => portrait(a, i, sheet));
  const uniforms = {
    t: { value: 0 },
    pair: { value: 0 },
    aspect: { value: 1 },
    rage: { value: 0 },
    impact: { value: 0 },
  };
  // Keep the portrait lighting constant. Only the backdrop changes colour.
  const sun = new T.DirectionalLight(0xfff6eb, 2.4),
    rim = new T.DirectionalLight(0xffe6bc, 3.8);
  sun.position.set(-4, 7, 5);
  rim.position.set(2, 3, -4);
  scene.add(
    panel(false, uniforms),
    panel(true, uniforms),
    new T.HemisphereLight(0xf1f6ff, 0xa39a90, 1.48),
    sun,
    rim,
  );
  for (const p of portraits) scene.add(p.rig);
  function draw(
    renderer: T.WebGLRenderer,
    aspect: number,
    cut: Reaction,
    reduced: boolean,
  ) {
    const f = cut.frame,
      pair = cut.cast.length === 2;
    camera.left = -aspect;
    camera.right = aspect;
    camera.updateProjectionMatrix();
    uniforms.t.value = reduced ? 0 : f / 60;
    uniforms.aspect.value = aspect;
    uniforms.pair.value = Number(pair);
    uniforms.rage.value = smoothstep(f, 23, 28);
    uniforms.impact.value = reduced
      ? 0
      : Math.sin(Math.PI * smoothstep(f, 24, 34));
    for (const p of portraits) p.rig.visible = false;
    for (let j = 0; j < cut.cast.length; j++) {
      const p = portraits[cut.cast[j]],
        side = pair ? j * 2 - 1 : 0;
      p.rig.visible = true;
      const zoom = p.pose(Math.max(0, f - j), side, reduced);
      const size = pair
        ? Math.min(0.344, aspect * 0.151)
        : Math.min(0.39, aspect * 0.276);
      p.rig.scale.setScalar(size * zoom);
      p.rig.position.x = side * aspect * 0.495;
    }
    renderer.render(scene, camera);
  }
  return { scene, camera, draw };
}
