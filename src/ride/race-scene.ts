import * as T from "three";
import { Graphics, rasterSize } from "../render/graphics";
import { frame, smooth } from "./circuit";
import { teams, type Race } from "./race";
import { makeRider } from "./rider";
import { mountRival, sparks } from "./traffic";
import { park } from "./park";

export async function raceScene(
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  signal.addEventListener(
    "abort",
    () => {
      renderer.dispose();
      renderer.forceContextLoss();
    },
    { once: true },
  );
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(54, 1, 0.1, 950);
  const sun = new T.DirectionalLight(0xffeddb, 2.4);
  sun.position.set(-5.4, 8, -3.2);
  const rim = new T.DirectionalLight(0xc0caff, 1.22);
  rim.position.set(6, 3, 2);
  scene.add(sun, rim, new T.HemisphereLight(0xdad7ff, 0x897d86, 1.22));
  await document.fonts.load('48px "Jersey 10"');
  const [sky, rider] = await Promise.all([
    park(renderer, scene),
    makeRider(scene),
  ]);
  const bike = scene.getObjectByName("Motorcycle") as T.Group;
  const pack = await Promise.all(
    teams.map((team, i) => mountRival(scene, bike, i, true, team.color)),
  );
  const burst = sparks(scene, scene.getObjectByName("Club")!);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const touch = matchMedia("(pointer: coarse)");
  const resolution = new Graphics(),
    gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!info &&
    /swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
  const aim = new T.Vector3(),
    boom = new T.Vector3();
  return (r: Race, delay: number) => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!software) resolution.sample(delay, false);
    const size = rasterSize(
      w,
      h,
      Math.min(devicePixelRatio, 640 / h),
      resolution.current.scale,
      touch.matches,
      software,
    );
    if (canvas.width !== size.width || canvas.height !== size.height)
      renderer.setSize(size.width, size.height, false);
    const motion = reduced.matches ? 0 : 1;
    const q = frame(r.distance, r.side),
      air = r.stunts.height;
    const f = r.spill?.pose;
    const fall = f ? { ...f, surface: frame(f.d, f.u) } : undefined;
    rider(
      r,
      q.x,
      q.y,
      q.z,
      q.angle + r.steering * 0.104 * r.throttle,
      q.slope,
      q.bank,
      motion,
      size.height,
      fall,
    );
    for (const p of r.racers) {
      const o = pack[p.id];
      // Stop drawing overtaken riders before the chase camera intersects
      // their heads. Their physics and minimap markers keep updating.
      if (p.gap < -2.72 || p.gap >= 150 || p.finishAt !== undefined) {
        o.root.visible = false;
        continue;
      }
      const pose = p.spill?.pose;
      o.pose(r, p, motion, {
        ...frame(p.distance, p.lane),
        lean: p.lean,
        height: p.height,
        fall: pose ? { pose, ground: frame(pose.d, pose.u) } : undefined,
      });
    }
    const hit = r.brawl.struck;
    if (hit) burst(r.brawl.impact, pack[hit.id].root, motion);
    else burst(Infinity, bike, motion);
    const intro = 1 - smooth(r.time / 2.5);
    const ratio = w / h;
    cam.aspect = ratio;
    cam.fov = 52 + motion * r.throttle * 5 + Math.max(0, 1.25 - ratio) * 24;
    cam.updateProjectionMatrix();
    const back = 5.39 + intro * 1.8 + air * 0.45 + Math.max(0, 1 - ratio) * 3;
    const a = frame(r.distance - back, r.side * 0.86),
      b = frame(r.distance + 6, r.side * 0.85);
    cam.position.set(a.x, a.y + 2.72 + intro * 0.92 + air * 0.8, a.z);
    aim.set(b.x, b.y + 0.24 + air * 0.45 + intro * 0.15, b.z);
    if (fall) {
      const focus =
        smooth(r.spill!.age / 0.42) *
        (1 - smooth((r.spill!.age - 2.85) / 0.67));
      const toward = frame(r.distance - 4.1, r.side - fall.dir * 4.74);
      cam.position.lerp(
        boom.set(toward.x, toward.y + 3.26 + fall.lift * 0.46, toward.z),
        focus,
      );
      aim.lerp(
        boom.set(
          fall.surface.x,
          fall.surface.y + 0.82 + fall.lift * 0.64,
          fall.surface.z,
        ),
        focus,
      );
    }
    cam.lookAt(aim);
    cam.rotateZ(-0.046 * r.lean * motion);
    sky.position.copy(cam.position);
    renderer.render(scene, cam);
  };
}
