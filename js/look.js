// The look: what turns the plain scene into a picture. Everything here sits on top of the world (js/world.js)
// and changes no rule, no position and no timing; ?look=off draws the race the old way.
//  - post effects: soft contact shadows (GTAO) where cars, walls, stands and trees meet the ground, a glow
//    on bright lights (bloom: floodlights, tail lights, the sun), and a film grade (contrast, colour, vignette, grain)
//  - surfaces: asphalt with aggregate, patches and a rubbered line; grass with mown light and dry patches; sand
//    with ripples. All drawn in the shader from the world position, so there is nothing to download.
//  - quality: phones (lite) get the grade and surfaces only; a desktop that can't hold the frame rate drops the
//    contact shadows first, then the glow.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const OFF = /[?&]look=off\b/.test(location.search);

// ---------- surfaces ----------
const NOISE = /* glsl */`
varying vec3 vLookW;
uniform float uLookT;
float lkHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float lkNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lkHash(i), lkHash(i + vec2(1, 0)), f.x), mix(lkHash(i + vec2(0, 1)), lkHash(i + vec2(1, 1)), f.x), f.y); }
float lkFbm(vec2 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * lkNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
// fade fine detail out where a pixel covers more ground than the detail is wide (no shimmer far away)
float lkFade(float size) { float w = length(fwidth(vLookW.xz)); return 1.0 - smoothstep(size * 0.35, size * 1.2, w); }
`;

const SURF = {
  // asphalt: aggregate grain (two sizes), darker and lighter patches of resurfacing, a faint sheen variation
  asphalt: /* glsl */`
    { vec2 p = vLookW.xz;
      float g1 = lkNoise(p * 9.0) - 0.5, g2 = lkNoise(p * 2.3 + 3.1) - 0.5, patchy = lkFbm(p * 0.045) - 0.5, seam = lkFbm(p * 0.6);
      float k = 1.0 + g1 * 0.14 * lkFade(0.06) + g2 * 0.08 * lkFade(0.25) + patchy * 0.22;
      k *= 1.0 - 0.1 * smoothstep(0.62, 0.7, seam) * lkFade(1.6);   // tar-sealed cracks
      k += step(0.94, lkHash(floor(p * 28.0))) * 0.12 * lkFade(0.02);   // light stones in the mix
      diffuseColor.rgb *= k;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.96, 0.98, 1.04), 0.5); }`,
  // grass: big soft patches, dry and lush, plus fine blades
  grass: /* glsl */`
    { vec2 p = vLookW.xz; vec3 c = diffuseColor.rgb;
      float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      float green = smoothstep(0.02, 0.12, c.g - max(c.r, c.b) * 0.92);
      float big = lkFbm(p * 0.012), mid = lkFbm(p * 0.07 + 7.0), fine = lkNoise(p * 3.5) - 0.5, blade = lkNoise(p * 14.0) - 0.5;
      vec3 dry = c * vec3(1.16, 1.06, 0.78), lush = c * vec3(0.82, 0.98, 0.86);
      vec3 g = mix(lush, dry, smoothstep(0.35, 0.75, big));
      g *= 0.9 + 0.2 * mid;
      g *= 1.0 + fine * 0.14 * lkFade(0.3) + blade * 0.12 * lkFade(0.07);
      { float L = dot(g, vec3(0.2126, 0.7152, 0.0722)); g = mix(vec3(L), g, 0.7) * vec3(1.03, 0.98, 0.84); }   // real turf: less candy, a little warmer
      // sand, soil and rock: ripples and grit instead
      vec3 s = c * (1.0 + (lkFbm(vec2(p.x * 0.35 + p.y * 0.1, p.y * 1.4)) - 0.5) * 0.14 + fine * 0.08 * lkFade(0.3));
      diffuseColor.rgb = mix(s, g, green * step(0.03, sat)); }`,
};

// concrete and painted panels (stands, pit garages): weathering in world space. Water streaks run down from the
// top edges, the bottom metre takes dirt from the ground, and big panels vary a little in tone
SURF.concrete = /* glsl */`
    { vec3 w = vLookW; float hz = w.x * 0.7 + w.z * 0.7;
      float tone = 0.94 + 0.12 * lkFbm(vec2(hz, w.y) * 0.09);
      float streak = smoothstep(0.55, 0.85, lkNoise(vec2(hz * 1.7, w.y * 0.05 + 3.0))) * (0.6 + 0.4 * lkNoise(vec2(hz * 6.0, w.y * 0.6)));
      float dirt = 1.0 - smoothstep(0.0, 1.4, w.y - 0.0);
      float grit = (lkNoise(vec2(hz, w.y) * 9.0) - 0.5) * lkFade(0.25);
      diffuseColor.rgb *= tone * (1.0 - streak * 0.13 * lkFade(1.5)) * (1.0 - dirt * 0.22) * (1.0 + grit * 0.08);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.88, 0.8), dirt * 0.5); }`;

function patchSurface(mat, kind, uniforms) {
  if (mat.userData.look) return; mat.userData.look = kind;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uLookT = uniforms.t;
    sh.vertexShader = 'varying vec3 vLookW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n vLookW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // worldpos_vertex only writes when shadows/env need it; the line above always runs because it's ours
    sh.fragmentShader = NOISE + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + SURF[kind]);
  };
  mat.customProgramCacheKey = () => 'look-' + kind;
  mat.needsUpdate = true;
}


// ---------- the sky: the dome keeps its colours (js/world.js setWeather) and gains the sun, a moving cloud deck, haze and stars ----------
function patchSky(mat, u) {
  if (mat.userData.look) return; mat.userData.look = 'sky';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vLookW;\n' + sh.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n vLookW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = NOISE + 'uniform vec3 uSun; uniform vec3 uSunCol; uniform float uCloud, uNight, uRain;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    { vec3 d = normalize(vLookW - cameraPosition); vec3 base = diffuseColor.rgb;
      float up = max(d.y, 0.0), mu = max(dot(d, normalize(uSun)), 0.0);
      // haze: the air near the horizon is thicker and brighter, and glows round the sun
      base *= mix(vec3(1.0), vec3(0.62, 0.78, 1.02), smoothstep(0.0, 0.45, up) * (1.0 - uNight) * (1.0 - uRain * 0.7));   // a deeper blue overhead
      base = mix(base, base * 1.06 + vec3(0.04), pow(1.0 - up, 6.0) * (1.0 - uNight));
      base += uSunCol * (pow(mu, 8.0) * 0.22 + pow(mu, 64.0) * 0.35) * (1.0 - uNight * 0.85) * (1.0 - uRain * 0.8);
      // stars, only on a clear night
      if (uNight > 0.5) { vec2 g = floor(d.xz / max(d.y, 0.08) * 420.0); float s = step(0.9965, lkHash(g)) * smoothstep(0.05, 0.4, d.y) * (1.0 - uRain);
        base += vec3(0.85, 0.9, 1.0) * s * (0.6 + 0.4 * sin(uLookT * 2.0 + lkHash(g + 3.0) * 30.0)); }
      // the cloud deck: a layer high above, seen in perspective, drifting with the wind
      if (d.y > 0.0) {
        vec2 cp = d.xz / (d.y + 0.07) * 1.15 + vec2(uLookT * 0.006, uLookT * 0.0025);
        float n = lkFbm(cp * 1.3) * 0.65 + lkFbm(cp * 4.1 + 9.0) * 0.35;
        float cover = mix(0.68, 0.4, uCloud);
        float c = smoothstep(cover, cover + 0.22, n) * smoothstep(0.0, 0.14, d.y);
        float thick = smoothstep(cover, cover + 0.5, n);
        vec3 lit = mix(vec3(1.0, 0.99, 0.97), uSunCol, 0.25) * (1.0 - uNight * 0.82);
        vec3 shade = mix(base * 0.85 + vec3(0.06), vec3(0.55, 0.58, 0.64), 0.5) * (1.0 - uNight * 0.7);
        vec3 cc = mix(lit, shade, thick * 0.75) + uSunCol * pow(mu, 12.0) * (1.0 - thick) * 0.5 * (1.0 - uNight);
        cc = mix(cc, vec3(0.5, 0.53, 0.58) * (1.0 - uNight * 0.75), uRain * 0.7);
        base = mix(base, cc, c * 0.92);
      }
      // the film curve (ACES) greys a pale blue: give the sky back its colour before it gets there
      { float L = dot(base, vec3(0.2126, 0.7152, 0.0722)); base = max(mix(vec3(L), base, 1.55), 0.0) * mix(0.92, 1.0, uNight); }
      diffuseColor.rgb = base; }`);
  };
  mat.customProgramCacheKey = () => 'look-sky';
  mat.needsUpdate = true;
}

// ---------- the grade: runs last, on the finished sRGB picture ----------
const Grade = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.32 }, uNight: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uVig, uNight; uniform vec2 uRes; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.1);                                   // a little more colour
      c = c * c * (3.0 - 2.0 * c) * 0.32 + c * 0.68;              // a gentle S-curve: deeper shadows, firmer highlights
      vec3 shadowTint = mix(vec3(0.97, 0.99, 1.05), vec3(0.94, 0.97, 1.08), uNight), highTint = vec3(1.02, 1.0, 0.97);
      c *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, l));  // cool shadows, warm light
      vec2 q = vUv - 0.5; q.x *= uRes.x / uRes.y;
      c *= 1.0 - uVig * smoothstep(0.35, 1.05, length(q));         // the lens darkens the corners
      c += (h(vUv * uRes + fract(uTime) * 91.7) - 0.5) * 0.022;   // fine film grain, so flat colour doesn't look like plastic
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

export class Look {
  constructor(renderer, { lite = false } = {}) {
    this.renderer = renderer; this.lite = lite; this.on = !OFF;
    this.t = { value: 0 }; this.size = new THREE.Vector2(); this.patched = new WeakSet();
    this.fps = []; this.aoOn = !lite; this.bloomOn = true; this.reflOn = true;
    window.__look = this;   // for checks: __look.aoOn / bloomOn / on
    if (!this.on) return;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lite ? 0 : 4 });
    const C = this.composer = new EffectComposer(renderer, rt);
    this.pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
    C.addPass(this.pass);
    if (!lite) {
      this.ao = new GTAOPass(new THREE.Scene(), new THREE.PerspectiveCamera(), 2, 2);
      this.ao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 1.6, thickness: 3.0, scale: 1.15, samples: 12 });
      this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      this.ao.blendIntensity = 1.0;
      // the AO pass draws depth with one plain material, so alpha-cut leaves would print their whole cards as dark
      // squares on the sky; it skips anything tagged userData.noAO (the leafy tree crowns)
      const ov = this.ao.overrideVisibility.bind(this.ao);
      this.ao.overrideVisibility = () => { ov(); this.ao.scene.traverse((o) => { if (o.userData.noAO) o.visible = false; }); };
      C.addPass(this.ao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.55, 0.86);
    C.addPass(this.bloom);
    C.addPass(new OutputPass());
    this.grade = new ShaderPass(Grade); C.addPass(this.grade);
  }

  // once per venue: give the ground, the run-off and the track their surfaces, and tune the glow for the time of day
  attach(world) {
    if (!this.on || !world || this.world === world) return;
    this.world = world;
    // the 2091 race (js/sky) flies the camera under decks and bridges, where GTAO turns the underside black: no contact shadows there
    this.aoHere = !world.venue?.sky;
    world.scene.traverse((o) => {
      const kind = o.userData?.surface; if (!kind || !o.material) return;
      for (const m of [].concat(o.material)) patchSurface(m, SURF[kind] ? kind : 'grass', { t: this.t });
    });
    const time = world.venue?.time || 'day', night = time === 'night' ? 1 : 0;
    this.skyU = { uLookT: this.t, uSun: { value: (world.sunDir || new THREE.Vector3(0, 1, 0)).clone() }, uSunCol: { value: new THREE.Color(world.pal?.sun || '#fff6e6') },
      uCloud: { value: 0.35 }, uNight: { value: night }, uRain: { value: 0 } };
    if (world.sky?.material) patchSky(world.sky.material, this.skyU);
    if (world.clouds?.group) world.clouds.group.visible = false;
    // less flat fill light, so the sun does the modelling and shade reads as shade
    if (world.pal && !world.pal.look) { world.pal = { ...world.pal, hemi: world.pal.hemi * 0.72, sunI: world.pal.sunI * 1.08, look: true }; }
    // aerial perspective: the air between you and the skyline is thick enough to see, so far things fade into the haze
    if (world.fogBase && !world.fogBase.look) { world.fogBase = [world.fogBase[0], world.fogBase[1] * 0.45, world.fogBase[2] * 0.95]; world.fogBase.look = true; world.setWeather?.(...(world.weatherKey || [0, 0])); }
    // filmic light: highlights roll off instead of clipping, colours deepen in the mids
    this.exposure = { night: 1.15, dusk: 1.1, midnight: 1.0 }[time] ?? 1.0;   // set only while the composer draws (render), so the showroom keeps its own light
    if (world.sky?.material) world.sky.material.toneMapped = false;   // the sky keeps its own blue   // the cloud deck in the sky replaces the cotton-wool puffs
    this.grade.uniforms.uNight.value = night;
    this.grade.uniforms.uVig.value = night ? 0.4 : time === 'dusk' ? 0.36 : 0.3;
    this.bloom.strength = { night: 0.55, dusk: 0.42, midnight: 0.32 }[time] ?? 0.26;
    this.bloom.threshold = night ? 1.35 : time === 'dusk' ? 1.6 : 2.4;   // linear light, before the film curve: only lamps, glints and the sun
    this.bloom.radius = night ? 0.6 : 0.5;
  }

  setSize(w, h, dpr) {
    if (!this.on) return;
    this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.grade.uniforms.uRes.value.set(w * dpr, h * dpr);
  }

  render(scene, camera, dt = 0.016) {
    const r = this.renderer;
    if (!this.on) { r.render(scene, camera); return; }
    r.getSize(this.size);
    const dpr = r.getPixelRatio();
    if (this.composer._w !== this.size.x || this.composer._h !== this.size.y || this.composer._dpr !== dpr) {
      this.setSize(this.size.x, this.size.y, dpr); Object.assign(this.composer, { _w: this.size.x, _h: this.size.y, _dpr: dpr });
    }
    this.t.value += dt; this.grade.uniforms.uTime.value = this.t.value;
    if (this.skyU && this.world) { const w = this.world.weatherKey || [0, 0]; this.skyU.uRain.value = w[0]; this.skyU.uCloud.value = Math.min(1, 0.35 + w[0] * 1.2); }
    const W = this.world?.water;   // the 2091 river: the world in the water (desktop; phones keep the sky-only reflection)
    if (W?.reflect) { if (this.reflOn && !this.lite) W.reflect(r, scene, camera); else W.u.uReflOn.value = 0; }
    this.pass.scene = scene; this.pass.camera = camera;
    if (this.ao) { this.ao.enabled = this.aoOn && this.aoHere !== false; if (this.ao.scene !== scene || this.ao.camera !== camera) this.aoFor(scene, camera); }
    this.bloom.enabled = this.bloomOn;
    const tm = r.toneMapping, te = r.toneMappingExposure;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = this.exposure ?? 1;
    this.composer.render(dt);
    r.toneMapping = tm; r.toneMappingExposure = te;
    this.watch(dt);
  }

  aoFor(scene, camera) {
    this.ao.scene = scene; this.ao.camera = camera;
    this.ao.gtaoMaterial.defines.PERSPECTIVE_CAMERA = camera.isPerspectiveCamera ? 1 : 0;
    this.ao.gtaoMaterial.needsUpdate = true;
  }

  // a desktop that can't keep up loses the contact shadows first, then the glow; the grade and surfaces always stay
  watch(dt) {
    if (this.lite || !(dt > 0)) return;
    this.fps.push(1 / dt); if (this.fps.length < 120) return;
    const avg = this.fps.reduce((a, b) => a + b, 0) / this.fps.length; this.fps.length = 0;
    if (avg < 40) { if (this.aoOn && this.aoHere !== false) this.aoOn = false; else if (this.reflOn && this.world?.water?.reflect) this.reflOn = false; else if (this.bloomOn) this.bloomOn = false; }
  }
}
