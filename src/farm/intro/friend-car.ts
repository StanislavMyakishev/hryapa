import * as T from "three";
import { bake, box, cyl, group, orb } from "../../render/shapes";
import { gateDistance, roadOffset } from "../barn/departure";
import { world } from "../yard";
import { pickupTiming as stop } from "./day-one";
import { overnightTiming as home } from "./feeding";

// Signed distance along one hairpin. The rear passenger looks into the
// farm at the midpoint. Both cameras use the same car and road coordinates.
const radius = 2.4,
  bend = (radius * Math.PI) / 2;
function path(s: number) {
  const turn = T.MathUtils.clamp(s / radius, -Math.PI / 2, Math.PI / 2);
  const extra = Math.max(0, Math.abs(s) - bend);
  const d = gateDistance + 2.55 + radius * (1 - Math.cos(turn)) + extra;
  const lane = radius * (1 - 0.8 * T.MathUtils.smoothstep(extra, 0, 10));
  return world(roadOffset(d) - lane * Math.sin(turn), d);
}
export function carPose(time: number, ride?: number) {
  const approach = Math.max(0, (stop.stop - time) / (stop.stop - stop.cut));
  const leave = Math.max(0, (ride ?? 0) - home.drive);
  const s = -19 * approach ** 1.65 + 1.28 * leave ** 2;
  const pos = path(s),
    next = path(s + 0.02);
  const yaw = Math.atan2(next.x - pos.x, next.z - pos.z);
  return { ...pos, yaw, s };
}

const paint = 0xe38323,
  gold = 0xffbc50,
  cream = 0xffe6bb,
  ink = 0x251e22,
  chrome = 0xbebebb,
  rubber = 0x15151b,
  seat = 0x683c2d;
function sedan(parent: T.Group) {
  const body = group(parent),
    shell = group(body);
  // Long hood, stepped trunk, pale vinyl roof and a chrome belt line.
  box(shell, ink, 0, 0.4, 0, 1.77, 0.25, 4.4);
  box(shell, paint, 0, 0.72, 0, 1.91, 0.57, 4.51);
  box(shell, gold, 0, 1, 0, 1.89, 0.12, 4.48);
  box(shell, paint, 0, 1.065, 1.56, 1.68, 0.04, 1.29);
  box(shell, cream, 0, 1.735, -0.19, 1.72, 0.095, 2.24);
  box(shell, chrome, 0, 1.674, -0.19, 1.72, 0.03, 2.26);
  box(shell, ink, 0, 1.105, 0.82, 1.7, 0.1, 0.4);
  for (const z of [-0.87, 0.28]) {
    box(shell, seat, 0, 1.17, z, 1.61, 0.32, 0.18).rotation.x = -0.13;
    for (const a of [-1, 1])
      box(shell, seat, a * 0.47, 1.375, z - 0.05, 0.32, 0.18, 0.165);
  }
  for (const sign of [-1, 1]) {
    const x = 0.838 * sign;
    box(shell, cream, x, 1.38, 1.109, 0.089, 0.75, 0.086).rotation.x = -0.54;
    box(shell, cream, x, 1.38, -1.47, 0.112, 0.75, 0.235).rotation.x = 0.56;
    box(shell, ink, x, 1.37, -0.128, 0.074, 0.658, 0.103);
    box(shell, paint, sign * 0.91, 1.07, -0.18, 0.065, 0.044, 2.99);
    for (const z of [-1.47, -0.13, 1.175]) {
      box(shell, 0x793f18, sign * 0.956, 0.78, z, 0.008, 0.52, 0.021);
    }
    for (const z of [-1.06, 0.08]) {
      box(shell, chrome, sign * 0.97, 0.94, z, 0.036, 0.038, 0.186);
      box(shell, ink, sign * 0.974, 0.9, z, 0.019, 0.016, 0.143);
    }
    box(shell, ink, sign * 0.96, 0.61, 0, 0.023, 0.078, 4.39);
    box(shell, cream, sign * 0.973, 0.625, 0, 0.014, 0.025, 4.39);
    box(shell, chrome, sign * 0.97, 1.18, 0.89, 0.28, 0.044, 0.055);
    box(shell, paint, sign * 1.103, 1.216, 0.91, 0.201, 0.14, 0.08);
    box(shell, chrome, sign * 1.103, 1.216, 0.858, 0.174, 0.11, 0.019);
    box(shell, chrome, 0, 0.482, sign * 2.26, 1.98, 0.129, 0.15);
    box(shell, ink, 0, 0.485, sign * 2.345, 1.88, 0.047, 0.03);
    box(shell, ink, 0, 0.817, sign * 2.258, 1.82, 0.31, 0.05);
    box(shell, cream, 0, 0.59, sign * 2.306, 0.52, 0.11, 0.028);
    for (let i = 0; i < 5; i++)
      box(shell, ink, (i - 2) * 0.079, 0.59, sign * 2.325, 0.043, 0.058, 0.013);
    for (const z of [-1.412, 1.412]) {
      cyl(shell, ink, sign * 0.96, 0.395, z, 0.404, 0.048).rotation.z =
        Math.PI / 2;
    }
  }
  for (let i = -6; i <= 6; i++)
    box(shell, chrome, i * 0.069, 0.82, 2.29, 0.018, 0.25, 0.022);
  box(shell, gold, 0, 0.83, 2.303, 0.135, 0.103, 0.015);
  // Driver visible through the two open front windows.
  const skin = 0xd38c60;
  const driver = group(shell, 0.44, 1, 0.55);
  box(driver, 0x31736b, 0, 0.189, 0, 0.42, 0.421, 0.257);
  orb(driver, skin, 0, 0.455, 0.027, 0.154, 0.184, 0.146);
  orb(driver, 0x43241e, 0, 0.482, -0.038, 0.169, 0.158, 0.14);
  orb(driver, 0xa1271e, 0, 0.585, 0.02, 0.189, 0.102, 0.168);
  box(driver, 0xcf3c20, 0, 0.57, 0.15, 0.346, 0.036, 0.219);
  box(driver, skin, 0, 0.437, 0.175, 0.064, 0.057, 0.061);
  box(driver, ink, 0, 0.49, 0.136, 0.283, 0.063, 0.071);
  box(driver, ink, 0, 0.389, 0.151, 0.172, 0.042, 0.042);
  for (const a of [-1, 1]) {
    box(driver, 0x43887e, a * 0.216, 0.212, 0.118, 0.123, 0.157, 0.296);
    box(driver, skin, a * 0.198, 0.228, 0.319, 0.094, 0.1, 0.181).rotation.x =
      -0.46;
    orb(driver, skin, a * 0.178, 0.269, 0.409, 0.068);
  }
  bake(shell);
  const head = group(body),
    signals = group(body);
  for (const a of [-1, 1]) {
    for (const x of [0.58, 0.815]) {
      cyl(head, 0xffefac, a * x, 0.831, 2.307, 0.104, 0.045).rotation.x =
        Math.PI / 2;
      box(head, 0xfd3215, a * x, 0.834, -2.294, 0.213, 0.16, 0.031);
    }
    box(signals, 0xffbd36, a * 0.81, 0.656, 2.307, 0.215, 0.069, 0.042);
    box(signals, 0xffbd36, a * 0.81, 0.655, -2.294, 0.215, 0.065, 0.04);
    box(signals, 0xffbd36, a * 0.965, 0.816, 1.977, 0.027, 0.082, 0.135);
  }
  const lamp = new T.MeshBasicMaterial({ vertexColors: true });
  bake(head, lamp);
  bake(signals, new T.MeshBasicMaterial({ vertexColors: true }));
  const tires: { axle: T.Group; wheel: T.Group }[] = [];
  for (const a of [-1, 1])
    for (const z of [-1.412, 1.412]) {
      const axle = group(parent, a * 0.916, 0.376, z);
      const wheel = group(axle);
      cyl(wheel, rubber, 0, 0, 0, 0.374, 0.221).rotation.z = Math.PI / 2;
      cyl(wheel, chrome, 0, 0, 0, 0.241, 0.227).rotation.z = Math.PI / 2;
      cyl(wheel, ink, 0, 0, 0, 0.188, 0.23).rotation.z = Math.PI / 2;
      cyl(wheel, chrome, 0, 0, 0, 0.117, 0.259).rotation.z = Math.PI / 2;
      for (let n = 0; n < 6; n++)
        cyl(
          wheel,
          chrome,
          0,
          Math.sin(n * 1.047) * 0.161,
          Math.cos(n * 1.047) * 0.161,
          0.021,
          0.232,
        ).rotation.z = Math.PI / 2;
      bake(wheel);
      tires.push({ axle, wheel });
    }
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({
      color: 0x160e12,
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.28, 2.65, 1);
  shadow.position.y = 0.045;
  parent.add(shadow);
  const glow = new T.ShaderMaterial({
    uniforms: { intensity: { value: 0.3 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      "varying vec2 v; void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v; uniform float intensity; void main(){float a=1.-smoothstep(.06,1.,dot(v,v));gl_FragColor=vec4(1.,.77,.35,a*a*intensity);}",
  });
  for (const a of [-1, 1]) {
    const pool = new T.Mesh(new T.CircleGeometry(1, 18), glow);
    pool.position.set(a * 0.85, 0.061, 4.95);
    pool.rotation.x = -Math.PI / 2;
    pool.scale.set(1.37, 3.8, 1);
    parent.add(pool);
  }
  return (time: number, s: number, reduced: boolean) => {
    const t = time - stop.horn;
    const beep = (t >= 0 && t < 0.18) || (t > 0.32 && t < 0.68);
    signals.visible = beep || (t > 1 && (t - 1) % 1.3 < 0.45);
    lamp.color.setScalar(beep ? 2 : 1);
    glow.uniforms.intensity.value = beep ? 0.47 : 0.21;
    body.rotation.x = reduced
      ? 0
      : 0.034 * Math.sin(10 * (t + 0.25)) * Math.exp(-4 * Math.abs(t + 0.25));
    body.position.y = reduced ? 0 : 0.006 * Math.sin(14 * time);
    for (const { axle, wheel } of tires) {
      wheel.rotation.x = s / 0.374;
      axle.rotation.y =
        axle.position.z > 0
          ? 0.36 *
            T.MathUtils.smoothstep(-s, 0.2, 1.2) *
            (1 - T.MathUtils.smoothstep(-s, bend, bend + 1))
          : 0;
    }
  };
}

export function friendCar(scene: T.Scene) {
  const car = group(scene);
  car.name = "Friend's car";
  const update = sedan(car);
  const eye = world(-3.1, gateDistance - 4.1);
  return {
    car,
    draw(time: number, reduced: boolean) {
      const pos = carPose(time);
      car.position.set(pos.x, 0.02, pos.z);
      car.rotation.y = pos.yaw;
      update(time, pos.s, reduced);
    },
    shot(cam: T.PerspectiveCamera, reduced: boolean) {
      cam.fov = reduced ? 53 : 43;
      cam.position.set(eye.x, 1.68, eye.z);
      const focus = car.position;
      cam.lookAt(focus.x, 1.0, focus.z);
    },
  };
}
