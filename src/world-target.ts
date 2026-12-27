import * as T from "three";

// The farm combines painted, display-space shaders with Three's lit materials.
// Use Three's display-target path so the latter keep the canvas transfer curve
// and the pixel grade runs in the same colour space as on the default buffer.
class DisplayTarget extends T.WebGLRenderTarget {
  readonly isXRRenderTarget = true;
}

export function worldTarget(camera: T.Camera, samples: number) {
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
          // Copy the world colour 1:1 after any multisample resolve.
          gl_FragColor=vec4(texelFetch(frame,ivec2(gl_FragCoord.xy),0).rgb,1.);
        }
      `,
    }),
  );
  pass.frustumCulled = false;
  return {
    samples,
    release() {
      target.dispose();
      pass.material.dispose();
      pass.geometry.dispose();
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
