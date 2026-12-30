import * as T from "three";
import { Vector3 as V } from "three";

export type EffectPool = ReturnType<typeof effectPool>;

// The same mesh can represent different markers in successive frames.
// Only the unclaimed tail needs to be hidden after the last effect.
export function effectPool(scene: T.Scene) {
  const sphere = new T.SphereGeometry(1, 7, 5),
    ridge = new T.CylinderGeometry(1, 0.93, 1, 56, 1, true),
    pipe = new T.CylinderGeometry(1, 1, 1, 9),
    ring = new T.RingGeometry(0.93, 1, 56),
    circle = new T.CircleGeometry(1, 36);
  const pool: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>[] = [];
  let count = 0;
  function obj(
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    alpha = 1,
  ) {
    const n = count++;
    if (!pool[n]) {
      const m = new T.Mesh(
        sphere,
        new T.MeshBasicMaterial({
          transparent: true,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      scene.add(m);
      pool[n] = m;
    }
    const m = pool[n];
    m.visible = true;
    m.geometry = geo;
    // Each planar marker has only one visible side from any viewpoint.
    m.material.forceSinglePass = geo === ring || geo === circle;
    m.material.color.setHex(c);
    m.material.opacity = alpha;
    m.scale.setScalar(r);
    m.position.set(x, y, z);
    m.rotation.set(0, 0, 0);
    if (geo === ring || geo === circle) m.rotation.x = -Math.PI / 2;
    return m;
  }
  const up = new V(0, 1, 0);
  const lineDirection = new V();
  function line(a: T.Vector3, b: T.Vector3, c: number, r: number, opacity = 1) {
    const m = obj(
      pipe,
      c,
      (a.x + b.x) / 2,
      (a.y + b.y) / 2,
      (a.z + b.z) / 2,
      r,
      opacity,
    );
    m.scale.y = a.distanceTo(b);
    m.quaternion.setFromUnitVectors(
      up,
      lineDirection.subVectors(b, a).normalize(),
    );
  }

  return {
    sphere,
    ridge,
    pipe,
    ring,
    circle,
    up,
    obj,
    line,
    begin() {
      count = 0;
    },
    end() {
      for (let i = count; i < pool.length; i++) pool[i].visible = false;
    },
  };
}
