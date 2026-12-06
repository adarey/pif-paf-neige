// Décor : ciel, montagnes, village, sapins, forts, neige qui tombe, éclaboussures.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, snowMat, snowBump, mesh, lumpy, rnd } from './materials.js';

export const ARENA = { px: 5.6, wallX: 4.75, wallTop: 1.0, ground: 0 };

export function createWorld(canvas, lowPower) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 2, 0.1, 600);

  // ciel
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color('#284a9e') }, mid: { value: new THREE.Color('#86a6e6') }, bot: { value: new THREE.Color('#ffb98a') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.12 ? mix(mid,top,smoothstep(0.12,0.6,h)) : mix(bot,mid,smoothstep(-0.02,0.12,h)); gl_FragColor=vec4(c,1.); }',
  })));
  mesh(new THREE.CircleGeometry(14, 40), new THREE.MeshBasicMaterial({ color: '#ffe0b0', transparent: true, opacity: 0.55, fog: false }), [-60, 10, -150], scene, { cast: false });
  mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshBasicMaterial({ color: '#fff4dc', fog: false }), [-60, 10, -149.5], scene, { cast: false });
  scene.fog = new THREE.Fog('#e8cfd6', 30, 110);

  // sol enneigé
  const gg = new THREE.PlaneGeometry(220, 220, lowPower ? 90 : 160, lowPower ? 90 : 160); gg.rotateX(-Math.PI / 2);
  const p = gg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const far = Math.max(0, -z - 8) / 30;
    let y = (Math.sin(x * 0.12) * Math.cos(z * 0.09) * 0.8 + Math.sin(x * 0.5 + z * 0.4) * 0.08) * (0.3 + far * 3) + far * 2.5;
    if (Math.abs(z) < 4 && Math.abs(x) < 9) y *= 0.2; // terrain de jeu bien plat
    p.setY(i, y);
  }
  gg.computeVertexNormals();
  mesh(gg, M('#e6eeff', { roughness: 0.9, bumpMap: snowBump, bumpScale: 1.5 }), [0, 0, 0], scene, { cast: false });

  const mtn = M('#8f9fd6', { roughness: 1 });
  for (let i = 0; i < 7; i++) { const m = mesh(new THREE.ConeGeometry(14 + rnd() * 8, 18 + rnd() * 10, 6), mtn, [-70 + i * 24 + rnd() * 8, 4, -80 - rnd() * 20], scene, { cast: false }); mesh(new THREE.ConeGeometry(6, 7, 6), snowMat, [0, 6.3, 0.4], m, { cast: false }); }
  const trees = lowPower ? 22 : 40;
  for (let i = 0; i < trees; i++) pine(scene, 0.8 + rnd() * 1.1, (rnd() - 0.5) * 70, -20 - rnd() * 25);
  const cols = ['#f1d9b5', '#e9b7a0', '#cfdcf0', '#f3e5c8', '#d9c3e6'];
  for (let i = 0; i < 6; i++) house(scene, -14 + i * 5.5 + rnd() * 1.5, -18 - rnd() * 4, (rnd() - 0.5) * 0.6, cols[i % 5]);

  // lumières (fin d'après-midi)
  scene.add(new THREE.HemisphereLight('#8fb0f0', '#f3d2c0', 0.85));
  const sun = new THREE.DirectionalLight('#ffbf80', 3.3);
  sun.position.set(-12, 9, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(lowPower ? 1024 : 2048, lowPower ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 8, bottom: -6, far: 50 });
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#a9c6ff', 1.6); rim.position.set(7, 6, -9); scene.add(rim);
  const front = new THREE.DirectionalLight('#fff1e0', 0.9); front.position.set(0, 3, 12); scene.add(front); // éclaire les visages face caméra

  // forts
  const forts = [fort(scene, -1), fort(scene, 1)];

  // neige qui tombe
  const N = lowPower ? 350 : 700;
  const fp = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { fp[i * 3] = (rnd() - 0.5) * 40; fp[i * 3 + 1] = rnd() * 12; fp[i * 3 + 2] = 4 - rnd() * 24; }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dg = dot.getContext('2d'); const gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
  const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ size: 0.13, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false }));
  scene.add(flakes);

  // pointillés de visée
  const aimDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshBasicMaterial({ color: '#FFD166', depthTest: false, transparent: true, fog: false }), 18);
  aimDots.count = 0; aimDots.frustumCulled = false; aimDots.renderOrder = 10; scene.add(aimDots);

  // éclats de neige
  const parts = [];
  const pGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const pMat = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.9 });
  const pool = new THREE.InstancedMesh(pGeo, pMat, 300); pool.count = 0; pool.frustumCulled = false; scene.add(pool);
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();

  return {
    renderer, scene, camera, forts,
    resize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    burst(pos, n = 18, power = 4) {
      for (let i = 0; i < n && parts.length < 300; i++) {
        parts.push({ p: pos.clone(), v: new THREE.Vector3((rnd() - 0.5) * power, rnd() * power * 0.9, (rnd() - 0.5) * power * 0.6), life: 0.5 + rnd() * 0.5, s: 0.6 + rnd() * 1.2 });
      }
    },
    setAim(points) {
      const n = Math.min(points.length, 18); aimDots.count = n;
      for (let i = 0; i < n; i++) { const s = 1 - i / 22; tmp.compose(points[i], q, sc.set(s, s, s)); aimDots.setMatrixAt(i, tmp); }
      aimDots.instanceMatrix.needsUpdate = true;
    },
    update(dt, t) {
      const a = fg.attributes.position;
      for (let i = 0; i < N; i++) {
        let y = a.getY(i) - dt * (0.6 + (i % 5) * 0.12);
        if (y < 0) y += 12;
        a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t * 0.8 + i) * dt * 0.15);
      }
      a.needsUpdate = true;
      let k = 0;
      for (let i = parts.length - 1; i >= 0; i--) {
        const pt = parts[i]; pt.life -= dt;
        if (pt.life <= 0) { parts.splice(i, 1); continue; }
        pt.v.y -= 12 * dt; pt.p.addScaledVector(pt.v, dt);
        if (pt.p.y < 0.05) { pt.p.y = 0.05; pt.v.multiplyScalar(0.4); }
        const s = pt.s * Math.min(1, pt.life * 2.5);
        tmp.compose(pt.p, q, sc.set(s, s, s)); pool.setMatrixAt(k++, tmp);
      }
      pool.count = k; pool.instanceMatrix.needsUpdate = true;
    },
  };
}

function fort(scene, side) {
  const g = new THREE.Group();
  const len = 5;
  for (let r = 0; r < 2; r++) {
    const n = len - r;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.86 + (r % 2) * 0.2;
      mesh(lumpy(new RoundedBoxGeometry(0.82, 0.48, 0.62, 4, 0.17), 0.01), snowMat, [x, 0.24 + r * 0.46, x * x * 0.04], g, { rot: [0, -x * 0.08, (rnd() - 0.5) * 0.05] });
    }
  }
  mesh(lumpy(new THREE.SphereGeometry(1, 28, 14), 0.04), snowMat, [0, 0, 0.1], g, { scale: [len * 0.46, 0.22, 0.42] });
  g.position.set(side * 5.15, 0, 0.85);
  g.rotation.y = -side * 0.15;
  scene.add(g);
  return g;
}

function pine(scene, h, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  mesh(new THREE.CylinderGeometry(0.1 * h, 0.14 * h, 0.6 * h, 6), M('#5a3a24'), [0, 0.3 * h, 0], g, { cast: false });
  const green = M('#1f5a4a', { roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const r = (1.1 - i * 0.22) * h, y = (0.7 + i * 0.55) * h;
    mesh(new THREE.ConeGeometry(r, 0.9 * h, 12), green, [0, y, 0], g, { cast: false });
    mesh(new THREE.ConeGeometry(r * 0.9, 0.5 * h, 12, 1, true), snowMat, [0, y + 0.25 * h, 0.02], g, { cast: false });
  }
  scene.add(g);
}

function house(scene, x, z, rotY, col) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  mesh(new RoundedBoxGeometry(2.4, 1.8, 2, 2, 0.08), M(col, { roughness: 0.8 }), [0, 0.9, 0], g, { cast: false });
  const tri = (w, h, d) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(0, h); sh.lineTo(w / 2, 0); sh.closePath(); const ge = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); ge.translate(0, 0, -d / 2); return ge; };
  mesh(tri(2.9, 1.3, 2.3), M('#7a3a2c', { roughness: 0.8 }), [0, 1.8, 0], g, { cast: false });
  mesh(tri(3.0, 1.36, 2.4), snowMat, [0, 1.88, 0], g, { cast: false });
  const win = new THREE.MeshStandardMaterial({ color: '#ffcf73', emissive: '#ffb347', emissiveIntensity: 2.2 });
  for (const wx of [-0.6, 0.6]) mesh(new RoundedBoxGeometry(0.45, 0.5, 0.05, 2, 0.02), win, [wx, 1, 1.01], g, { cast: false });
  mesh(new RoundedBoxGeometry(0.5, 0.9, 0.05, 2, 0.02), M('#5b3a26'), [0, 0.45, 1.01], g, { cast: false });
  mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), M('#7d4a3a'), [0.7, 2.7, -0.3], g, { cast: false });
  scene.add(g);
}
