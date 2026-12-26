import * as T from "three";

// Draw every flake in one pass. Wrap the field around the camera in world
// coordinates so strafing creates parallax and turning doesn't drag the snow.
export function snowfall(scene: T.Group) {
  const geometry = new T.BufferGeometry();
  const data = new Float32Array(4200 * 3);
  for (let i = 0; i < data.length; i++) data[i] = Math.random();
  geometry.setAttribute("position", new T.BufferAttribute(data, 3));
  const uniforms = { time: { value: 0 }, resolution: { value: 414 } };
  const flakes = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      vertexShader: `
  uniform float time,resolution;
  varying float opacity;
  void main(){
   vec3 span=vec3(48.,21.,48.);
   vec3 p=position*span;
   float seed=fract(position.x*112.59+position.z*57.1);
   p.y=mod(p.y-time*(1.6+seed*1.35),span.y);
   p.x+=time*.85+sin(time*1.6+position.z*51.)*.44;
   p.z+=sin(time+position.x*23.)*.53;
   p.xz=mod(p.xz-cameraPosition.xz+24.,48.)-24.+cameraPosition.xz;
   vec4 eye=viewMatrix*vec4(p,1.);
   float d=length(eye.xyz);
   opacity=smoothstep(1.3,3.8,d)*(1.-smoothstep(15.,24.,d))*(.5+.48*seed)*smoothstep(0.,.32,p.y);
   gl_Position=projectionMatrix*eye;
   gl_PointSize=clamp(resolution*(.031+.041*seed)/max(1.,-eye.z),1.,4.);
  }`,
      fragmentShader: `varying float opacity;
  void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(.91,.96,1.,opacity*(1.-smoothstep(.26,.55,r)));}`,
    }),
  );
  flakes.frustumCulled = false;
  scene.add(flakes);
  return (dt: number, height: number, reduced: boolean, rage = 0) => {
    if (!scene.visible) return;
    uniforms.time.value += dt * (reduced ? 0.35 : 1 + rage * 0.55);
    uniforms.resolution.value = height;
    geometry.setDrawRange(
      0,
      reduced ? 950 : Math.min(4200, (height < 330 ? 1800 : 2600) + rage * 700),
    );
  };
}

// Mix snow into the mud material, keeping its bump detail and the displaced wave.
export function frost(
  material: T.MeshStandardMaterial,
  winter: T.IUniform<number>,
) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.winter = winter;
    shader.fragmentShader =
      "uniform float winter;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec2 pWinter=vMapUv*5.36;
  float drift=sin(pWinter.x*1.25+sin(pWinter.y*.69)*2.)*.15+cos(pWinter.y*1.66+pWinter.x*.43)*.10;
  float earth=texture2D(map,vMapUv).g;
  float cover=smoothstep(.57,.84,vColor.r+drift+earth*.95-.075);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.49,.58,.68)*(.78+earth*.83),cover*winter);`,
      );
  };
}

// Rings taper along a bent crown. The last three turn down towards the pom.
export function capGeometry(side: number) {
  const mesh = new T.CylinderGeometry(1, 1, 1, 18, 6, true);
  const pos = mesh.attributes.position;
  const rings = [
    [2.41, 3.15, 0.095, 2.38],
    [2.3, 3.67, 0.31, 1.93],
    [1.84, 4.1, 0.54, 1.33],
    [1.22, 4.21, 0.88, 0.62],
    [0.67, 3.91, 1.39, 0.23],
    [0.28, 3.18, 1.93, 0.035],
    [0, 2.27, 2.27, 0],
  ];
  for (let i = 0; i < pos.count; i++) {
    const [offset, height, radius, tilt] = rings[Math.floor(i / 19)];
    const x = pos.getX(i),
      z = pos.getZ(i),
      fold = 1 + 0.048 * Math.sin(Math.atan2(z, x) * 7 + height);
    pos.setXYZ(
      i,
      side * offset + x * radius * fold * Math.cos(tilt),
      height - x * radius * fold * Math.sin(tilt) * side,
      z * radius * fold + 0.18 * offset,
    );
  }
  mesh.computeVertexNormals();
  return mesh;
}
