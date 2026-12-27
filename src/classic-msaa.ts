import * as T from "three";

// The farm combines painted, display-space shaders with Three's lit materials.
// Use Three's display-target path so the latter keep the canvas transfer curve
// and the pixel grade runs in the same colour space as on the default buffer.
class DisplayTarget extends T.WebGLRenderTarget {
  readonly isXRRenderTarget = true;
}

export function classicMSAA(camera: T.Camera, samples: number) {
  const target = new DisplayTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    internalFormat: "RGBA8",
    resolveDepthBuffer: false,
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    samples,
  });
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { frame: { value: target.texture } },
      vertexShader: `
        void main(){
          gl_Position=vec4(position.xy,0.,1.);
        }
      `,
      fragmentShader: `
        uniform sampler2D frame;
        void main(){
          // The GPU already resolved coverage within each pixel. Copy it 1:1.
          gl_FragColor=vec4(texelFetch(frame,ivec2(gl_FragCoord.xy),0).rgb,1.);
        }
      `,
    }),
  );
  pass.frustumCulled = false;
  return {
    release() {
      target.dispose();
    },
    begin(renderer: T.WebGLRenderer) {
      const { width, height } = renderer.domElement;
      target.setSize(width, height);
      renderer.setRenderTarget(target);
    },
    finish(renderer: T.WebGLRenderer) {
      renderer.setRenderTarget(null);
      renderer.render(pass, camera);
    },
  };
}
