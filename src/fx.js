/* Film look: bloom, sun shafts, speed blur, colour and vignette. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SUN } from './world.js';
export function makeFx(renderer, scene, camera, Q) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.msaa }), comp = new EffectComposer(renderer, rt);
  comp.addPass(new RenderPass(scene, camera)); const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.65, 1.6); if (Q.bloomPass) comp.addPass(bloom);
  const last = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, sun: { value: new THREE.Vector3() }, blur: { value: 0 }, focus: { value: new THREE.Vector2(0.5, 0.4) }, asp: { value: 1.78 }, t: { value: 0 }, hurt: { value: 0 }, dim: { value: 0 }, dusk: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 sun; uniform vec2 focus; uniform float blur, asp, t, hurt, dim, dusk; varying vec2 v;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + t) * 43758.5453); }
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main(){ float j = rnd(v); vec2 d = v - vec2(0.5, 0.56); float e = smoothstep(0.16, 0.75, length(d * vec2(asp * 0.62, 1.0))); vec2 k = (v - focus) * vec2(asp, 1.0); e *= smoothstep(0.16, 0.42, length(k * vec2(1.25, 0.9)));
        vec3 c = vec3(0.0); float st = blur * e; for (int i = 0; i < ${Q.taps}; i++) { float f = (float(i) + j) / ${Q.taps}.0; c += texture2D(tDiffuse, v - d * st * f).rgb; } c /= ${Q.taps}.0;
        if (sun.z > 0.0) { vec2 r = (sun.xy - v); vec3 g = vec3(0.0); for (int i = 0; i < ${Q.rays}; i++) { float f = (float(i) + j) / ${Q.rays}.0; vec3 s = texture2D(tDiffuse, v + r * f * 0.9).rgb; g += max(vec3(0.0), min(s, vec3(6.0)) - 1.9) * (1.0 - f * 0.55); } c += g / ${Q.rays}.0 * vec3(1.0, 0.72, 0.42) * 0.6 * sun.z * exp(-length(r * vec2(asp, 1.0)) * 1.25); }
        c *= 0.86; c = mix(c, c * vec3(0.95, 0.72, 0.86), dusk * 0.6); c = aces(c); c = pow(c, vec3(1.0 / 2.2));
        float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 1.13); c = mix(c, c * c * (3.0 - 2.0 * c), 0.28); c += (1.0 - l) * vec3(-0.012, 0.0, 0.02);
        float vg = smoothstep(1.25, 0.35, length((v - 0.5) * vec2(asp * 0.75, 1.0))); c *= mix(0.62, 1.0, vg); c = mix(c, vec3(0.75, 0.08, 0.05), hurt * (1.0 - vg) * 0.7); c *= 1.0 - dim; c += (j - 0.5) * 0.022; gl_FragColor = vec4(c, 1.0); }`,
  }); comp.addPass(last);
  const p = new THREE.Vector3(), f = new THREE.Vector3(), u = last.uniforms;
  return { comp, u, size(w, h, pr) { comp.setPixelRatio(pr); comp.setSize(w, h); u.asp.value = w / h; },
    render(dt) { camera.getWorldDirection(f); p.copy(SUN).multiplyScalar(900).add(camera.position).project(camera); const vis = f.dot(SUN); u.sun.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, vis > 0.1 ? Math.min(1, (vis - 0.1) * 2) * Math.max(0, 1 - Math.max(0, Math.max(Math.abs(p.x), Math.abs(p.y)) - 1) * 1.4) : 0); u.t.value = (u.t.value + 0.37) % 10; comp.render(dt); } };
}
