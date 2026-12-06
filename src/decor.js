// Décor de fond : montagnes, forêt, village illuminé, grand sapin décoré, lampadaires, guirlandes,
// fumée des cheminées et traîneau qui passe dans le ciel. Pensé pour rester léger sur téléphone
// (forêt et ampoules dessinées en une seule fois grâce aux « instances »).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, snowMat, mesh, lumpy, rnd } from './materials.js';

const BULB_COLORS = ['#ff3b3b', '#ffd23f', '#3bd16f', '#3fa9ff', '#ff7af0', '#ff9a2e'].map((c) => new THREE.Color(c));

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// Géométrie d'un sapin (tronc + étages verts + neige), avec couleurs par sommet.
function colored(geo, color) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo;
}
function pineGeometry(layers = 4, segs = 10) {
  const parts = [colored(new THREE.CylinderGeometry(0.1, 0.14, 0.6, 6).translate(0, 0.3, 0), '#5a3a24')];
  for (let i = 0; i < layers; i++) {
    const r = 1.1 - i * 0.22, y = 0.7 + i * 0.55;
    parts.push(colored(new THREE.ConeGeometry(r, 0.9, segs).translate(0, y, 0), i % 2 ? '#1d5646' : '#22604d'));
    parts.push(colored(new THREE.ConeGeometry(r * 0.88, 0.42, segs, 1, true).translate(0, y + 0.27, 0.02), '#eef4ff'));
  }
  return mergeGeometries(parts);
}

export function buildDecor(scene, lowPower) {
  const anim = [];
  const glowTex = glowTexture();
  const glowMat = (color, op = 0.8) => new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });

  // ---------- montagnes en 3 plans ----------
  const ranges = [
    { n: 9, z: -150, h: [34, 50], r: [26, 36], col: '#a9b6e6', cap: 0.42 },
    { n: 8, z: -105, h: [24, 36], r: [18, 26], col: '#8c9bd4', cap: 0.38 },
    { n: 7, z: -70, h: [12, 20], r: [14, 20], col: '#7d8fc8', cap: 0.3 },
  ];
  for (const R of ranges) {
    const mat = M(R.col, { roughness: 1, flatShading: true });
    for (let i = 0; i < R.n; i++) {
      const h = R.h[0] + rnd() * (R.h[1] - R.h[0]), r = R.r[0] + rnd() * (R.r[1] - R.r[0]);
      const x = -110 + (i + rnd() * 0.6) * (220 / R.n), z = R.z - rnd() * 15;
      const geo = lumpy(new THREE.ConeGeometry(r, h, 9, 4), 0.05);
      const m = mesh(geo, mat, [x, h / 2 - 3, z], scene, { cast: false, rot: [0, rnd() * 3, 0] });
      const capH = h * R.cap;
      mesh(lumpy(new THREE.ConeGeometry(r * R.cap * 1.04, capH, 9, 2), 0.02), snowMat, [0, h / 2 - capH / 2 + 0.05, 0], m, { cast: false });
    }
  }
  // collines enneigées devant les montagnes
  const hillMat = M('#dfe8fb', { roughness: 0.95 });
  for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(1, 24, 12), hillMat, [-80 + i * 20 + rnd() * 8, -2, -50 - rnd() * 10], scene, { cast: false, scale: [14 + rnd() * 10, 5 + rnd() * 4, 8] });

  // ---------- forêt (une seule « instance » pour tous les sapins) ----------
  const treeGeo = pineGeometry();
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const spots = [];
  const nTrees = lowPower ? 90 : 160;
  for (let i = 0; i < nTrees; i++) {
    const z = -14 - rnd() * 36, x = (rnd() - 0.5) * 110;
    if (z > -24 && Math.abs(x) < 17) continue; // place pour le village
    spots.push([x, z, 1.2 + rnd() * 1.6 + (-z - 14) * 0.03]);
  }
  // quelques sapins plus proches, sur les côtés du terrain
  for (const [x, z, s] of [[-12, -5, 2.1], [-14.5, -7.5, 2.6], [-17, -4, 1.8], [12.5, -5.5, 2.2], [15, -8, 2.7], [17.5, -4.5, 1.9], [-10.5, -9, 1.6], [10, -10, 1.7]]) spots.push([x, z, s]);
  const forest = new THREE.InstancedMesh(treeGeo, treeMat, spots.length);
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  spots.forEach(([x, z, s], i) => { q.setFromAxisAngle(v.set(0, 1, 0), rnd() * 6); tmp.compose(v.set(x, 0, z), q, sc.set(s, s * (0.9 + rnd() * 0.3), s)); forest.setMatrixAt(i, tmp); });
  forest.receiveShadow = false; scene.add(forest);

  // ---------- ampoules de guirlandes (toutes ensemble) ----------
  const bulbs = [];
  const addBulb = (x, y, z) => bulbs.push(new THREE.Vector3(x, y, z));
  const garland = (a, b, sag, n) => { for (let i = 0; i <= n; i++) { const k = i / n; addBulb(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sag, a.z + (b.z - a.z) * k); } };

  // ---------- village ----------
  const wall = ['#f1d9b5', '#e9b7a0', '#cfdcf0', '#f3e5c8', '#d9c3e6', '#c7e3d4', '#f5cfcf'];
  const roofCols = ['#7a3a2c', '#5b3f6e', '#2f5a4a', '#8a4b2a', '#3b4f7a'];
  const houses = [
    [-15, -19, 0.25, 1.1], [-9.5, -21, 0.1, 0.9], [-4, -23.5, -0.05, 1.2], [3, -22.5, 0.05, 1.0], [8.5, -20.5, -0.15, 1.15], [14.5, -18.5, -0.3, 0.95],
    [-21, -24, 0.3, 0.8], [20.5, -24, -0.35, 0.85],
  ].slice(0, lowPower ? 6 : 8);
  const chimneys = [];
  houses.forEach(([x, z, r, s], i) => chalet(scene, x, z, r, s, wall[i % wall.length], roofCols[i % roofCols.length], addBulb, chimneys, glowMat));

  // ---------- grand sapin de Noël décoré ----------
  const bigTree = new THREE.Group(); bigTree.position.set(0, 0, -12.5); scene.add(bigTree);
  const bt = mesh(pineGeometry(6, 16), treeMat, [0, 0, 0], bigTree, { cast: false, scale: [2.9, 2.0, 2.9] });
  const H = (0.7 + 5 * 0.55 + 0.45) * 2.0;
  // boules
  const baubleGeo = new THREE.SphereGeometry(0.17, 12, 8);
  const baubleMats = ['#e5484d', '#ffc233', '#3f7cf5', '#e8e8f0'].map((c) => M(c, { roughness: 0.15, metalness: 0.6 }));
  for (let i = 0; i < 44; i++) {
    const k = rnd(), y = 0.9 + k * (H - 1.6), rad = Math.max(0.25, (1.1 - (y / 2.0 - 0.7) / 0.55 * 0.22) * 2.9 * 0.8), a = rnd() * Math.PI * 2;
    mesh(baubleGeo, baubleMats[i % 4], [Math.cos(a) * rad, y, Math.sin(a) * rad], bigTree, { cast: false });
  }
  // guirlande en spirale
  for (let i = 0; i < 90; i++) {
    const k = i / 90, y = 0.8 + k * (H - 1.4), rad = Math.max(0.3, (3.0 - k * 2.7)) * 1.05, a = k * Math.PI * 9;
    addBulb(bigTree.position.x + Math.cos(a) * rad, y, bigTree.position.z + Math.sin(a) * rad);
  }
  // étoile
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.28 : 0.65; i ? starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }); starGeo.center();
  const star = mesh(starGeo, new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb800', emissiveIntensity: 1.6, metalness: 0.4, roughness: 0.3 }), [0, H + 0.35, 0], bigTree, { cast: false });
  const starGlow = new THREE.Sprite(glowMat('#ffd27a', 0.9)); starGlow.scale.set(3.2, 3.2, 1); starGlow.position.set(0, H + 0.35, 0.2); bigTree.add(starGlow);
  // cadeaux au pied
  const giftCols = [['#e5484d', '#ffd34d'], ['#3f7cf5', '#ffffff'], ['#2fa85a', '#e5484d'], ['#9b5de5', '#ffd34d'], ['#ff7a26', '#ffffff']];
  giftCols.forEach(([c1, c2], i) => {
    const a = -0.9 + i * 0.45, r = 2.7 + (i % 2) * 0.4, s = 0.5 + (i % 3) * 0.18;
    const g = new THREE.Group(); g.position.set(Math.sin(a) * r, s / 2, Math.cos(a) * r); g.rotation.y = rnd() * 2; bigTree.add(g);
    mesh(new RoundedBoxGeometry(s, s, s, 2, 0.04), M(c1, { roughness: 0.5 }), [0, 0, 0], g, { cast: false });
    mesh(new THREE.BoxGeometry(s + 0.02, s + 0.02, s * 0.2), M(c2, { roughness: 0.4 }), [0, 0, 0], g, { cast: false });
    mesh(new THREE.BoxGeometry(s * 0.2, s + 0.02, s + 0.02), M(c2, { roughness: 0.4 }), [0, 0, 0], g, { cast: false });
  });

  // ---------- lampadaires + guirlandes entre eux ----------
  const postMat = M('#2b2f45', { roughness: 0.5, metalness: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({ color: '#ffe2a0', emissive: '#ffb347', emissiveIntensity: 2.4 });
  const lamps = [];
  for (const x of [-9, -3.2, 3.2, 9]) {
    const z = -6.5, g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), postMat, [0, 1.7, 0], g, { cast: false });
    mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.15, 8), postMat, [0, 0.07, 0], g, { cast: false });
    mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.45, 6), lampMat, [0, 3.55, 0], g, { cast: false });
    mesh(new THREE.ConeGeometry(0.32, 0.25, 6), postMat, [0, 3.9, 0], g, { cast: false });
    mesh(new THREE.SphereGeometry(0.18, 10, 6), snowMat, [0, 4.0, 0], g, { cast: false, scale: [1.3, 0.5, 1.3] });
    const halo = new THREE.Sprite(glowMat('#ffc070', 0.75)); halo.scale.set(2.2, 2.2, 1); halo.position.set(0, 3.55, 0.1); g.add(halo);
    // ruban rouge en spirale
    for (let k = 0; k < 6; k++) mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 12), M('#d62839'), [0, 0.6 + k * 0.45, 0], g, { cast: false, rot: [Math.PI / 2 + 0.4, 0, 0] });
    lamps.push({ halo, p: new THREE.Vector3(x, 3.35, z), ph: rnd() * 10 });
  }
  for (let i = 0; i < lamps.length - 1; i++) garland(lamps[i].p, lamps[i + 1].p, 0.7, 14);

  // barrière en bois derrière le terrain
  const woodM = M('#8a5a3a', { roughness: 0.9 });
  for (let x = -11; x <= 11; x += 1.1) {
    if (Math.abs(x) < 0.4) continue;
    mesh(new RoundedBoxGeometry(0.14, 0.9, 0.1, 1, 0.03), woodM, [x, 0.45, -7.4], scene, { cast: false });
    mesh(new THREE.SphereGeometry(0.1, 8, 6), snowMat, [x, 0.92, -7.4], scene, { cast: false, scale: [1.2, 0.6, 1.2] });
  }
  for (const y of [0.35, 0.7]) mesh(new RoundedBoxGeometry(22.4, 0.1, 0.06, 1, 0.02), woodM, [0, y, -7.33], scene, { cast: false });

  // traîneau garé avec des paquets, côté gauche (visible depuis le menu)
  const sled = new THREE.Group(); sled.position.set(-10.5, 0, -2.4); sled.rotation.y = 0.5; scene.add(sled);
  mesh(new RoundedBoxGeometry(1.6, 0.4, 0.8, 2, 0.1), M('#c62833', { roughness: 0.4 }), [0, 0.5, 0], sled, { cast: false });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.75, 0.04, 6, 20, Math.PI * 0.9), M('#d9a520', { metalness: 0.7, roughness: 0.3 }), [0, 0.45, s * 0.35], sled, { cast: false, rot: [0, 0, Math.PI * 1.05] });
  mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 2, 0.04), M('#2fa85a'), [-0.3, 0.95, 0], sled, { cast: false });
  mesh(new RoundedBoxGeometry(0.4, 0.35, 0.4, 2, 0.04), M('#3f7cf5'), [0.35, 0.88, 0.05], sled, { cast: false, rot: [0, 0.5, 0] });

  // ---------- toutes les ampoules : un seul objet ----------
  const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), bulbs.length);
  const bulbCol = bulbs.map((_, i) => BULB_COLORS[i % BULB_COLORS.length]);
  bulbs.forEach((p, i) => { tmp.compose(p, q.identity(), sc.set(1, 1, 1)); bulbMesh.setMatrixAt(i, tmp); bulbMesh.setColorAt(i, bulbCol[i]); });
  bulbMesh.frustumCulled = false; scene.add(bulbMesh);
  const cTmp = new THREE.Color();

  // ---------- fumée des cheminées ----------
  const PUFFS = 10, smokeN = chimneys.length * PUFFS;
  const smokePos = new Float32Array(smokeN * 3), smokeAge = new Float32Array(smokeN);
  for (let i = 0; i < smokeN; i++) smokeAge[i] = (i % PUFFS) / PUFFS * 4;
  const smokeGeo = new THREE.BufferGeometry(); smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ size: 1.4, map: glowTex, color: '#e8ecf8', transparent: true, opacity: 0.35, depthWrite: false }));
  smoke.frustumCulled = false; scene.add(smoke);

  // ---------- traîneau volant (de temps en temps) ----------
  const flyer = new THREE.Group(); flyer.visible = false; scene.add(flyer);
  mesh(new RoundedBoxGeometry(2.2, 0.6, 1, 2, 0.15), M('#c62833', { roughness: 0.4 }), [0, 0, 0], flyer, { cast: false });
  mesh(new THREE.TorusGeometry(1.1, 0.06, 6, 20, Math.PI * 0.8), M('#ffd34d', { metalness: 0.6 }), [0.1, -0.1, 0], flyer, { cast: false, rot: [0, 0, Math.PI * 1.1] });
  mesh(new THREE.SphereGeometry(0.55, 12, 8), M('#7a4a2a'), [-0.5, 0.55, 0], flyer, { cast: false });
  for (let i = 0; i < 3; i++) { // petits animaux volants stylisés (silhouettes rondes)
    const d = new THREE.Group(); d.position.set(2.2 + i * 1.5, 0.3 + (i % 2) * 0.2, 0); flyer.add(d);
    mesh(new THREE.CapsuleGeometry(0.28, 0.6, 4, 8), M('#8b5a33'), [0, 0, 0], d, { cast: false, rot: [0, 0, Math.PI / 2] });
    mesh(new THREE.SphereGeometry(0.22, 10, 8), M('#8b5a33'), [0.55, 0.28, 0], d, { cast: false });
    if (i === 2) mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }), [0.76, 0.28, 0], d, { cast: false });
  }
  const flyGlow = new THREE.Sprite(glowMat('#fff2c0', 0.7)); flyGlow.scale.set(4, 4, 1); flyer.add(flyGlow);
  const TRAIL = 50, trailPos = new Float32Array(TRAIL * 3);
  const trail = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(trailPos, 3)), new THREE.PointsMaterial({ size: 0.9, map: glowTex, color: '#ffe48a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  trail.frustumCulled = false; trail.visible = false; scene.add(trail);
  let flyT = 6 + rnd() * 6, flyX = 0, trailI = 0, frame = 0;

  return {
    update(dt, t) {
      frame++;
      // ampoules qui scintillent
      if (!lowPower || frame % 3 === 0) {
        for (let i = 0; i < bulbs.length; i++) {
          const k = 0.45 + 0.55 * Math.max(0, Math.sin(t * 2.2 + i * 1.7) * 0.6 + Math.sin(t * 0.9 + i * 0.37) * 0.6);
          bulbMesh.setColorAt(i, cTmp.copy(bulbCol[i]).multiplyScalar(0.35 + k * 1.1));
        }
        bulbMesh.instanceColor.needsUpdate = true;
      }
      // étoile et lampadaires
      star.rotation.y = Math.sin(t * 0.8) * 0.5;
      starGlow.material.opacity = 0.75 + Math.sin(t * 2.5) * 0.15;
      for (const l of lamps) l.halo.material.opacity = 0.65 + Math.sin(t * 7 + l.ph) * 0.04 + Math.sin(t * 13 + l.ph) * 0.03;
      // fumée
      for (let c = 0; c < chimneys.length; c++) {
        const ch = chimneys[c];
        for (let j = 0; j < PUFFS; j++) {
          const i = c * PUFFS + j; smokeAge[i] += dt;
          if (smokeAge[i] > 4) smokeAge[i] -= 4;
          const a = smokeAge[i];
          smokePos[i * 3] = ch.x + a * 0.5 + Math.sin(a * 2 + j) * 0.15; smokePos[i * 3 + 1] = ch.y + a * 0.9; smokePos[i * 3 + 2] = ch.z;
        }
      }
      smokeGeo.attributes.position.needsUpdate = true;
      // traîneau volant
      flyT -= dt;
      if (flyT <= 0 && !flyer.visible) { flyer.visible = true; trail.visible = true; flyX = -90; trailPos.fill(0); }
      if (flyer.visible) {
        flyX += dt * 11;
        flyer.position.set(flyX, 22 + Math.sin(flyX * 0.05) * 3, -70);
        flyer.rotation.z = Math.cos(flyX * 0.05) * 0.12;
        trailI = (trailI + 1) % TRAIL;
        trailPos[trailI * 3] = flyX - 1 + (Math.random() - 0.5) * 0.6; trailPos[trailI * 3 + 1] = flyer.position.y - 0.3 + (Math.random() - 0.5) * 0.6; trailPos[trailI * 3 + 2] = -70;
        trail.geometry.attributes.position.needsUpdate = true;
        if (flyX > 90) { flyer.visible = false; trail.visible = false; flyT = 25 + rnd() * 20; }
      }
    },
  };
}

// Chalet en bois avec fenêtres éclairées, couronne, glaçons et guirlande sur le toit.
function chalet(scene, x, z, rotY, s, col, roofCol, addBulb, chimneys, glowMat) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; g.scale.setScalar(s);
  mesh(new RoundedBoxGeometry(2.6, 1.9, 2.1, 2, 0.08), M(col, { roughness: 0.85 }), [0, 0.95, 0], g, { cast: false });
  // poutres
  const beam = M('#6b4128', { roughness: 0.9 });
  for (const bx of [-1.28, 1.28]) mesh(new THREE.BoxGeometry(0.12, 1.9, 0.12), beam, [bx, 0.95, 1.05], g, { cast: false });
  mesh(new THREE.BoxGeometry(2.7, 0.12, 0.12), beam, [0, 1.85, 1.07], g, { cast: false });
  const tri = (w, h, d) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(0, h); sh.lineTo(w / 2, 0); sh.closePath(); const ge = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }); ge.translate(0, 0, -d / 2); return ge; };
  mesh(tri(3.2, 1.4, 2.5), M(roofCol, { roughness: 0.8 }), [0, 1.85, 0], g, { cast: false });
  mesh(tri(3.3, 1.46, 2.6), snowMat, [0, 1.95, 0], g, { cast: false });
  // fenêtres éclairées + croisillons + rebord enneigé
  const win = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ffae3d', emissiveIntensity: 2.4 });
  for (const wx of [-0.68, 0.68]) {
    mesh(new RoundedBoxGeometry(0.5, 0.55, 0.05, 2, 0.02), win, [wx, 1.05, 1.06], g, { cast: false });
    mesh(new THREE.BoxGeometry(0.05, 0.55, 0.06), beam, [wx, 1.05, 1.08], g, { cast: false });
    mesh(new THREE.BoxGeometry(0.5, 0.05, 0.06), beam, [wx, 1.05, 1.08], g, { cast: false });
    mesh(new RoundedBoxGeometry(0.62, 0.08, 0.16, 1, 0.03), snowMat, [wx, 0.76, 1.1], g, { cast: false });
    const h = new THREE.Sprite(glowMat('#ffb050', 0.35)); h.scale.set(1.3, 1.3, 1); h.position.set(wx, 1.05, 1.2); g.add(h);
  }
  // fenêtre ronde sous le toit
  mesh(new THREE.CircleGeometry(0.22, 16), win, [0, 2.35, 1.28], g, { cast: false });
  // porte + couronne
  mesh(new RoundedBoxGeometry(0.55, 0.95, 0.05, 2, 0.02), M('#5b3a26'), [0, 0.48, 1.06], g, { cast: false });
  mesh(new THREE.TorusGeometry(0.15, 0.05, 6, 14), M('#2a7a3a', { roughness: 0.9 }), [0, 0.75, 1.11], g, { cast: false });
  mesh(new THREE.SphereGeometry(0.05, 6, 5), M('#d62839'), [0, 0.6, 1.14], g, { cast: false });
  // cheminée
  mesh(new THREE.BoxGeometry(0.32, 0.9, 0.32), M('#8a5040'), [0.75, 2.8, -0.3], g, { cast: false });
  mesh(new THREE.BoxGeometry(0.4, 0.1, 0.4), snowMat, [0.75, 3.27, -0.3], g, { cast: false });
  g.updateMatrixWorld(true);
  chimneys.push(new THREE.Vector3(0.75, 3.35, -0.3).applyMatrix4(g.matrixWorld));
  // glaçons
  const ice = new THREE.MeshStandardMaterial({ color: '#dff2ff', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 7; i++) mesh(new THREE.ConeGeometry(0.04, 0.2 + (i % 3) * 0.08, 5), ice, [-1.4 + i * 0.47, 1.78, 1.24], g, { cast: false, rot: [Math.PI, 0, 0] });
  // guirlande le long du toit (repère du monde)
  const pts = [];
  for (let i = 0; i <= 16; i++) { const k = i / 16, px = -1.6 + k * 3.2, py = 1.92 + (1 - Math.abs(px) / 1.6) * 1.42; pts.push(new THREE.Vector3(px, py, 1.36)); }
  for (const p of pts) addBulb(...p.applyMatrix4(g.matrixWorld).toArray());
  scene.add(g);
}
