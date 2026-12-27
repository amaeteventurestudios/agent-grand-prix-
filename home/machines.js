// The three machines in 3D. One renderer draws them all; each has its own canvas you can drag.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { whileSeen } from './home.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
// some file hosts won't serve .glb, so a copy can carry the same bytes as .glb.js
const model = (name) => loader.loadAsync(`home/models/${name}.glb`).catch(async () => {
  const { default: b64 } = await import(`./models/${name}.glb.js`);
  return loader.parseAsync(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer, '');
});
const FROM = { boat: 40, aircraft: 42, car: 38 };

export function start(still) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .85;
  const room = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), .04).texture;

  document.querySelectorAll('.machines figure').forEach(async (figure) => {
    const box = figure.querySelector('.turn'), name = figure.dataset.m, canvas = document.createElement('canvas'), x = canvas.getContext('2d');
    const { scene: body } = await model(name);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1.25, .1, 100), props = [];
    body.traverse((o) => {
      if (/^Prop_?\s?(nose|left|right)[_\s](upper|lower)$/.test(o.name)) props.push(o);
      const m = o.material;
      if (!m) return;
      m.envMap = room; m.envMapIntensity = .75;
      if (m.transmission) { m.transmission = 0; m.transparent = true; m.opacity = .78; m.color.set('#07090c'); m.roughness = .05; }
      if (/^(Lamp|Marker)/.test(m.name)) { m.emissive.set('#fff2d8'); m.emissiveIntensity = 2.4; }
      if (/^Tail/.test(m.name)) { m.emissive.set('#ff1810'); m.emissiveIntensity = 2.4; }
    });
    const b = new THREE.Box3().setFromObject(body), size = b.getSize(new THREE.Vector3());
    body.position.sub(b.getCenter(new THREE.Vector3()));
    const pivot = new THREE.Group(); pivot.add(body); scene.add(pivot);
    const reach = Math.hypot(size.x, size.z) / 2;
    // a lit ring on the floor
    const ring = new THREE.Mesh(new THREE.RingGeometry(reach * 1.0, reach * 1.02, 96), new THREE.MeshBasicMaterial({ color: '#ff3d6e', transparent: true, opacity: .8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -size.y / 2 - .02; scene.add(ring);
    for (const [c, i, ...at] of [['#fff1e0', 2.6, 4, 8, 6], ['#ff5a4a', 4, -6, 3, -6], ['#9fc0ff', 1.6, 7, 2, -5]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(...at); scene.add(l); }

    let yaw = FROM[name] * Math.PI / 180, pitch = .27, v = still ? 0 : .35, held = false, idle = 0;
    const far = reach * 1.04 / Math.sin(Math.atan(Math.tan(11 * Math.PI / 180) * 1.25));
    const draw = (dt = 0) => {
      const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)), h = Math.round(w * .8);
      if (!w) return;
      if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
      if (!held) { idle += dt; yaw += v * dt; const want = still || idle < 1.2 ? 0 : .35; v += (want - v) * Math.min(1, dt * 2.2); }
      props.forEach((p, i) => { p.rotation.y += (i % 2 ? -1 : 1) * dt * 9; });
      cam.position.set(Math.cos(yaw) * Math.cos(pitch) * far, Math.sin(pitch) * far, Math.sin(yaw) * Math.cos(pitch) * far);
      cam.lookAt(0, 0, 0);
      renderer.setSize(w, h, false);
      renderer.render(scene, cam);
      x.clearRect(0, 0, w, h); x.drawImage(renderer.domElement, 0, 0, w, h);
    };
    let px = 0, py = 0, pt = 0;
    canvas.addEventListener('pointerdown', (e) => { held = true; v = 0; px = e.clientX; py = e.clientY; pt = e.timeStamp; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      if (!held) return;
      const d = (e.clientX - px) / canvas.clientWidth * Math.PI * 1.6;
      yaw += d; pitch = Math.max(-.12, Math.min(1.1, pitch + (e.clientY - py) / canvas.clientHeight * 1.6));
      v = d / Math.max(.008, (e.timeStamp - pt) / 1000);
      px = e.clientX; py = e.clientY; pt = e.timeStamp;
      if (still) draw();
    });
    const drop = () => { held = false; idle = 0; if (still) v = 0; };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', figure.querySelector('img').alt + '. Turn it with the left and right arrow keys.');
    canvas.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key];
      if (d) { e.preventDefault(); yaw += d; idle = 0; v = 0; draw(); }
    });
    box.append(canvas); draw(); box.classList.add('live');
    document.querySelector('.machines').classList.add('live');
    if (still) new ResizeObserver(() => draw()).observe(canvas); else whileSeen(canvas, draw);
  });
}
