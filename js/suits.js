// Who is who. The pit crew wear dark overalls and a helmet in the team's colour. A driver wears the team's bright
// colours, a gold helmet, and their own number big on the back and the chest: nobody else on the course has any of them.
import * as THREE from 'three';

export const CREW_DARK = '#1b1e24';
const N = 10;       // the numbers 0 to 99 in one picture, ten to a row

let sheet = null;
export function numberSheet() {
  if (sheet) return sheet;
  const P = 128, cv = document.createElement('canvas'); cv.width = cv.height = P * N; const x = cv.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.font = `900 ${P * 0.86}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;
  for (let k = 0; k < N * N; k++) {
    const a = (k % N + 0.5) * P, b = (Math.floor(k / N) + 0.54) * P;
    x.strokeStyle = '#0b0d12'; x.lineWidth = P * 0.13; x.strokeText(String(k), a, b, P * 0.84); x.fillStyle = '#ffffff'; x.fillText(String(k), a, b, P * 0.84);
  }
  sheet = new THREE.CanvasTexture(cv); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 4; return sheet;
}
// (the colours are the straight ones the light works on, not the ones on the screen)
export const SUIT_GLSL = `
  const vec3 GOLD = vec3(1.0, 0.52, 0.06);
  // rest: the point on the figure as it stands, x ahead, y up, z to its right, in metres
  vec3 numberOn(vec3 suit, vec3 rest, float num, sampler2D sheet) {
    vec2 uv = vec2(rest.z * (rest.x < 0.0 ? 1.0 : -1.0) / 0.34 + 0.5, (rest.y - 1.25) / 0.34 + 0.5);
    vec2 g = vec2(mod(num, 10.0), floor(num / 10.0));
    vec4 t = texture2D(sheet, vec2((g.x + clamp(uv.x, 0.02, 0.98)) / 10.0, 1.0 - (g.y + 1.0 - clamp(uv.y, 0.02, 0.98)) / 10.0));
    float on = step(abs(uv.x - 0.5), 0.48) * step(abs(uv.y - 0.5), 0.48) * t.a;
    return mix(suit, t.rgb, on);
  }`;
