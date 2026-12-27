import { confections } from "./confections";
import * as T from "three";
import { group, bake, box, orb, tip, ring, cyl } from "../shapes";
import { barn, width, depth } from "../yard";
import { surface, grade } from "../retro";
import type { pig } from "../art";
import type { Game } from "../sim";
import { clamp } from "../sim";

type Actor = ReturnType<typeof pig>;
const smooth = T.MathUtils.smoothstep;
const bone = 0xedbf8a,
  gore = 0x740b22,
  steel = 0x35223a;
// Preserve the base topology for barycentric wound anchors. Each mask is
// evaluated once in bind space. Classic gets zero weight on both channels.
function mutate(actor: Actor, id: number) {
  const { mesh } = actor;
  const classic = mesh.geometry,
    geo = classic.clone(),
    base = geo.attributes.position;
  const split = base.clone(),
    sag = base.clone();
  const exposed: number[] = [],
    bruised: number[] = [];
  for (let j = 0; j < base.count; j++) {
    const x = base.getX(j),
      y = base.getY(j),
      z = base.getZ(j);
    const mask = smooth(z, 0.3, 1.8) * smooth(-y, 0, 1.3);
    const w = mask * (1 + 0.25 * Math.sin(x * 3 + id));
    split.setXYZ(j, x * (1 + 0.06 * w), y - 0.21 * w, z + 0.08 * w);
    sag.setXYZ(j, x + 0.21 * w * (id - 1), y - 0.54 * w, z + 0.22 * w);
    const path =
      y + 0.88 + Math.sin(x * 6 + id) * 0.11 + Math.cos(x * 13) * 0.045;
    const tear = Math.abs(path + 0.16 * Math.sin(x * 2)) - 0.25 * Math.abs(x);
    if (z < 1.3 || Math.abs(x) < 0.68 || y > 0) continue;
    if (
      tear < 0.06 ||
      Math.abs(Math.sin(x * 6 + y * 9 + Math.sin(x * 12))) < 0.09
    )
      bruised.push(j);
    if (tear < 0.23) {
      const sinew = Math.sin(y * 42 + x * 12 + Math.sin(x * 4) * 3);
      exposed.push(
        j,
        tear > 0.13 ? 0.65 : 0.24 + 0.18 * sinew,
        tear > 0.13 ? 0.14 : 0.015,
      );
    }
  }
  geo.morphAttributes.position!.push(split, sag);
  mesh.geometry = geo;
  mesh.updateMorphTargets();
  const original = geo.attributes.color.array.slice();
  let run: Game | undefined,
    stage = 0;
  function select(on: boolean) {
    const target = on ? geo : classic;
    if (mesh.geometry !== target) {
      mesh.geometry = target;
      mesh.updateMorphTargets();
    }
  }
  const paint = (g: Game, level: number) => {
    const c = geo.attributes.color;
    if (run !== g) {
      run = g;
      stage = 0;
      c.array.set(original);
      c.needsUpdate = true;
    }
    if (stage === 0 && level >= 0.35) {
      for (const j of bruised) c.setXYZ(j, 0.21, 0.019, 0.027);
      c.needsUpdate = true;
      stage++;
    }
    if (stage === 1 && level >= 1.35) {
      for (let k = 0; k < exposed.length; k += 3)
        c.setXYZ(exposed[k], exposed[k + 1], exposed[k + 2], 0.022);
      c.needsUpdate = true;
      stage++;
    }
  };
  return { select, paint };
}
function gluttons(actors: Actor[]) {
  const skins = actors.map(mutate);
  const beast = group(actors[1].pivot),
    ribs = group(beast);
  const heads: T.Group[] = [];
  for (const s of [-1, 1]) {
    const source = actors[s + 1],
      h = source.head.clone();

    h.children[source.head.children.indexOf(source.wound)].visible = false;
    h.children[0].name = "Santa cheek";
    (h.children[0] as T.Mesh).geometry = source.mesh.geometry.clone();
    h.position.set(2.54 * s, 0.4, 1.28);
    h.rotation.y = 0.48 * s;
    h.scale.multiplyScalar(0.87);
    beast.add(h);
    heads.push(h);
    if (s === 1)
      for (let j = 0; j < 8; j++) {
        const rib = ring(
          ribs,
          j % 3 ? bone : gore,
          0,
          -0.15,
          -3.3 + j * 0.47,
          2.8,
          0.14,
        );
        rib.scale.y = 0.84;
      }
    cyl(ribs, s === 1 ? gore : 0x835338, s * 2.15, -1.89, -1.24, 0.53, 2.9);
    orb(ribs, steel, s * 2.15, -3.06, -1.24, 0.59, 0.32, 0.78);
  }
  bake(ribs);
  const draw = (
    g: Game,
    on: boolean,
    t: number,
    level: number,
    reduced: boolean,
  ) => {
    const santa = on && g.night?.stage === "santa";
    beast.visible = santa;
    actors.forEach(({ mesh, head }, i) => {
      if (!on) return;
      skins[i].paint(g, level);
      const b = g.bs[i],
        m = mesh.morphTargetInfluences!;
      const chew = Math.sin(t * (4.4 + i * 0.5 + level) + i * 2);
      const landing =
        b.act === "Slam" && b.time >= 0
          ? Math.exp(-b.time * 7) * Math.sin(22 * b.time)
          : 0;
      if (b.act === "Idle") {
        m[1] = 0.4 + 0.34 * chew;
        m[2] = 0.34 * (1 - chew * chew);
        head.rotation.z += 0.038 * chew;
      }
      m[3] = Math.min(1, level);
      m[4] =
        smooth(level, 1, 2) *
        (1 +
          (reduced
            ? 0
            : 0.1 * chew + 0.28 * landing + 0.14 * Math.sin(head.rotation.z)));
      if (b.time < 0 && b.act === "Laser eyes")
        mesh.material.emissive.setHex(0x951109);
    });
    if (santa)
      heads.forEach((head, i) => {
        const phase = t * 4.6 + i * 2.7;
        const active = g.bs[1].act === (i ? "Acid rain" : "Shockwave");
        head.rotation.x = (active ? -0.23 : 0) + 0.09 * Math.sin(phase);
        head.rotation.z = 0.12 * Math.cos(phase * 0.6);
        const m = (head.children[0] as T.Mesh).morphTargetInfluences!;
        m[0] = Number(Math.cos(phase * 0.44) > 0.983);
        m[1] = active ? 0 : 0.5 + 0.48 * Math.sin(phase);
        m[2] = active ? 0.83 : 0.25;
        m[4] = 0.85;
      });
  };
  const select = (on: boolean) => skins.forEach((s) => s.select(on));
  return { draw, select, sideHeads: [heads[0], undefined, heads[1]] };
}

function feast(parent: T.Group) {
  const shrine = group(parent, barn.x, 0, barn.z);
  shrine.rotation.y = barn.yaw;
  const face = group(shrine, 0, 0, barn.h + 0.62),
    glow = group(shrine, 0, 0, barn.h + 0.68);
  // The silhouette of a crowned snout frames the sliding doors.
  for (const side of [-1, 1]) {
    const x = side * 4.65;
    orb(face, gore, x, 4, 0, 1.31, 3.8, 0.72);
    tip(face, 0xaa4636, x, 8, 0, 1.33, 4, 0.63).rotation.z = -side * 0.47;
    orb(face, 0x211023, side * 3.6, 7.05, 0.48, 1.15, 0.62, 0.7);
    orb(glow, 0xffac39, side * 3.6, 7.1, 1.15, 0.72, 0.16, 0.13).rotation.z =
      side * 0.28;
    for (let j = 0; j < 4; j++)
      tip(
        face,
        bone,
        side * 3.8,
        1 + j * 1.23,
        0.7,
        0.42,
        1.3,
        0.47,
      ).rotation.z = side * 0.44;
  }
  orb(face, 0x923130, 0, 7.2, 0.27, 2.52, 1.45, 1.33);
  for (const side of [-1, 1])
    orb(face, 0x210f19, side * 0.88, 7.1, 1.45, 0.42, 0.67, 0.29);
  for (let j = -4; j <= 4; j++) {
    tip(
      face,
      bone,
      j * 0.74,
      5.83,
      0.69,
      0.43,
      1.12 + 0.19 * Math.cos(j * 2),
      0.36,
    ).rotation.z = Math.PI;
    tip(
      face,
      0xdc8733,
      j * 0.53,
      9,
      0.36,
      0.38,
      1.5 + 2 * (1 - Math.abs(j) / 4),
      0.35,
    );
  }
  bake(face);
  bake(glow, new T.MeshBasicMaterial({ vertexColors: true }));
  const ribs = group(parent);
  for (let k = 0; k < 4; k++) {
    const line = group(ribs);
    line.rotation.y = (k * Math.PI) / 2;
    for (let j = -3; j <= 3; j++) {
      // Keep the transformed snowman visible beyond the west fence.
      if (k === 1 && j === 2) continue;
      const rib = group(line, j * 10, -0.3, -(k % 2 ? width : depth) - 1);
      rib.rotation.z = 0.16 * Math.sin(j + k);
      const length = 8 + 2 * Math.cos(j * 1.8);
      cyl(rib, 0x802223, 0, length * 0.32, 0, 0.68, length * 0.67);
      tip(
        rib,
        0xd39872,
        0,
        length * 0.88,
        1.2,
        0.77,
        length * 0.65,
      ).rotation.x = 0.46;
      ring(rib, 0x96602a, 0, length * 0.57, 0, 0.76, 0.13).rotation.x =
        Math.PI / 2;
    }
  }
  bake(ribs);
  const tree = group(parent, -29, 0, -35);
  tree.rotation.z = 0.13;
  const bulbs = group(parent);
  cyl(tree, 0x43222a, 0, 4, 0, 0.67, 8);
  for (let j = 0; j < 5; j++) {
    tip(tree, 0x123a34, 0, 4 + j * 2, 0, 5 - j * 0.83, 6);
    tip(tree, 0xc0c9d6, 0, 4.7 + j * 2, 0, 4.55 - j * 0.8, 5.6);
  }
  for (let i = 0; i < 4; i++)
    box(tree, 0xffbd30, 0, 15, 0, 0.44, 3, 0.48).rotation.z = i * 0.785;
  for (let j = 0; j < 38; j++)
    orb(
      bulbs,
      [0xff4420, 0xffd371, 0x58fed0][j % 3],
      -34 + j * 1.86,
      7 + 2 * Math.cos(0.32 * j),
      -31,
      0.14,
    );
  tree.scale.setScalar(1.24);
  for (let i = 0; i < 42; i++) {
    const a = i * 0.83,
      h = 3 + i * 0.255,
      r = 5.1 - i * 0.09;
    orb(
      bulbs,
      [0xffd963, 0xff3519, 0x68ffc2][i % 3],
      -29 - 0.13 * h + r * Math.cos(a),
      h,
      -35 + r * Math.sin(a),
      0.24,
    );
  }
  tree.name = "Crooked fir";
  bulbs.name = "Christmas lights";
  ribs.name = "Rib fence";
  shrine.name = "Maw";
  bake(tree);
  bake(bulbs, new T.MeshBasicMaterial({ vertexColors: true }));
  const ornaments = group(parent),
    bones = group(parent);
  ornaments.name = "Christmas";
  bones.name = "Hell";
  ornaments.add(tree, bulbs);
  bones.add(ribs, shrine);
  return (level: number) => {
    shrine.scale.y = Math.max(0.001, smooth(level, 1.75, 3));
    shrine.visible = level > 1.75;
    ribs.scale.y = Math.max(0.001, smooth(level, 1, 2));
    ribs.visible = level > 1;
    bulbs.visible = level < 2.6;
  };
}

export function inferno(
  scene: T.Scene,
  actors: Actor[],
  sky: T.Mesh<T.BufferGeometry, T.ShaderMaterial>,
  ground: T.Mesh<T.BufferGeometry, T.Material | T.Material[]>,
  sun: T.DirectionalLight,
  rim: T.DirectionalLight,
) {
  const { draw: dress, sideHeads, select } = gluttons(actors);
  const root = group(scene);
  root.name = "The Feast";
  const transform = feast(root);
  const decorate = confections(root);
  const baseSky = sky.material;
  const stage = { value: 0 };
  const heavens = new T.ShaderMaterial({
    uniforms: { stage },
    side: T.BackSide,
    depthWrite: false,
    vertexShader: baseSky.vertexShader,
    fragmentShader: `
 varying vec3 v;uniform float stage;
 void main(){
 vec3 n=normalize(v);
 float h=max(.0,n.y);
 vec2 p=floor(n.xz/(h+.18)*160.)/160.;
 float clouds=floor((sin(p.x*4.+cos(p.y*4.))+cos(p.y*6.+sin(p.x*8.)))*5.)*.009;
 vec3 cold=mix(vec3(.82,.24,.31),vec3(.025,.016,.119),smoothstep(.0,.48,h));
 vec3 red=mix(vec3(.99,.23,.06),vec3(.18,.015,.05),smoothstep(.0,.58,h));
 float d=distance(n,normalize(vec3(.23,.36,-1.)));
 vec3 c=mix(cold,red,smoothstep(.15,2.35,stage))+clouds;
 c+=vec3(.72,.12,.02)*exp(-d*6.);
 // Carve distant spires into the horizon in angular pixel steps.
 float az=floor(atan(n.x,n.z)*440.)/440.;
 float tower=az*5.73;
 float id=floor(tower);
 float edge=abs(fract(tower)-.5);
 float height=.085+.13*fract(sin(id*73.4)*357.62)+stage*.023;
 float type=mod(abs(id),3.);
 float roof=height+max(0.,.17-edge*.66);
 if(type==1.)roof=height+.08*step(.16,edge)+.036*step(.78,fract(tower*7.));
 if(type==2.)roof=height+.13*step(.09,edge)*step(edge,.23)+.053;
 if(n.y<.115 && n.y>.08-.21*pow(abs(fract(tower+.5)-.5),2.))c=vec3(.17,.067,.17);
 if(n.y<roof && edge<.32){
   c=mix(vec3(.104,.054,.174),vec3(.15,.012,.039),stage/3.)+step(.21,edge)*.044;
   if(edge<.19 && fract(tower*15.)<.28 && fract(n.y*29.)<.63 && n.y<height)c+=vec3(.62,.096,.018);
 }
 if(d<.106)c=vec3(1.,.51,.19)+clouds;
 if(d<.088*max(stage-2.,0.))c=vec3(.09,.008,.024);
 gl_FragColor=vec4(max(vec3(.024),floor(c*32.)/32.),1.);
 }`,
  });
  const data = new Uint8Array(128 * 128 * 4);
  for (let i = 0; i < 128 * 128; i++) {
    const x = i % 128,
      y = i >> 7;
    const shade =
      195 +
      Math.floor(
        Math.sin(x * 0.31 + Math.sin(y * 0.14) * 3) * 12 +
          Math.cos(y * 0.25) * 11 +
          Math.sin(i * 37) * 15,
      );
    data.set([shade, shade, shade, 255], i * 4);
  }
  const crust = surface(new T.DataTexture(data, 128, 128));
  crust.generateMipmaps = true;
  crust.wrapS = crust.wrapT = T.RepeatWrapping;
  crust.needsUpdate = true;
  const snow = grade(
    new T.MeshStandardMaterial({ map: crust, roughness: 0.89 }),
  );
  const before = snow.onBeforeCompile;
  snow.onBeforeCompile = (shader, render) => {
    before.call(snow, shader, render);
    shader.uniforms.corruption = stage;
    shader.vertexShader =
      "varying vec2 yardPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n yardPos=position.xy;",
      );
    shader.fragmentShader =
      "varying vec2 yardPos; uniform float corruption;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
   vec2 q=floor(yardPos*12.)/12.;
   float grit=texture2D(map,q/11.).r;
   float vein=abs(sin(q.x*.74+sin(q.y*.7)+grit*.76)+cos(q.y*.48+sin(q.x*.4)));
   float glow=(1.-smoothstep(.01,.08,vein))*smoothstep(.5,1.6,corruption);
   vec3 tint=mix(vec3(.54,.65,.84),vec3(.18,.035,.057),smoothstep(.15,3.,corruption));
   // Broken snow crust over staggered stone paving.
   vec2 tile=q/vec2(2.,1.5);
   tile.x+=.5*mod(floor(tile.y),2.);
   vec2 seam=abs(fract(tile)-.5);
   float edge=max(seam.x,seam.y);
   float chips=floor(grit*9.)/9.;
   float dust=texture2D(map,q/25.).r;
   float track=abs(abs(q.x-12.+.46*q.y)-1.4);
   float cover=smoothstep(.64,.81,dust*.65+grit*.35-.16*edge+.09*min(track,1.)-.047*corruption);
   float value=.32+.22*fract(dot(floor(tile),vec2(.31,.77)))+.25*chips;
   vec3 slab=vec3(.23,.18,.28)*value*(1.-.81*step(.446,edge)+.24*step(.4,edge));
   vec3 ice=tint*(.27+.79*chips);
   vec3 floorColor=mix(slab,ice,cover);
   float pool=max(0.,1.-length((q-vec2(14.,2.))*vec2(.095,.12)));
   diffuseColor.rgb=floorColor+vec3(.68,.119,.012)*pool*pool+vec3(.8,.025,.004)*glow;

   `,
      );
  };
  const fog = scene.fog as T.FogExp2;
  const cold = new T.Color(0x45406c),
    hot = new T.Color(0xb02318);
  const blue = new T.Color(0xb4cdff),
    fire = new T.Color(0xff6042);
  const lamp = new T.PointLight(0xff521d, 0, 19);
  root.add(lamp);
  lamp.position.set(barn.x - 2, 4, barn.z + 9);
  const draw = (g: Game, on: boolean, t: number, reduced: boolean) => {
    const level = on ? (g.night?.blend ?? 0) : 0;
    dress(g, on, t, level, reduced);
    root.visible = on;
    if (!on) return;
    sky.material = heavens;
    ground.material = snow;
    transform(level);
    decorate(level, t, reduced);
    stage.value = level;
    fog.color.lerpColors(cold, hot, level / 3);
    fog.density = 0.011 + level * 0.001;
    rim.color.lerpColors(blue, fire, level / 3);
    sun.color.lerpColors(blue, fire, level * 0.21);
    lamp.intensity =
      (32 + level * 28) * (reduced ? 1 : 1 + 0.05 * Math.sin(t * 9));
  };
  return { draw, sideHeads, select };
}
