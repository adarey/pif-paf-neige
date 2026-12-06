// Personnages 3D (enfants et Bonhomme Givré), construits à partir de formes simples.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, knitM, skinM, snowMat, snowBump, mesh, lumpy } from './materials.js';

// Les 6 enfants jouables : origines variées, aucun n'est mis en avant.
export const KIDS = [
  { id: 'lina', name: 'Lina', skin: '#f2c4a0', hair: '#8a3b1c', hairStyle: 'braids', hat: '#ff7a26', hatDark: '#e0601a', coat: '#d93a44', scarf: '#e23d48', freckles: true, team: '#FF7A26' },
  { id: 'amara', name: 'Amara', skin: '#6b4130', hair: '#1b120d', hairStyle: 'puffs', hat: '#ffc233', hatDark: '#e09e00', coat: '#7a4fd6', scarf: '#2bb3a3', team: '#FFC233' },
  { id: 'kenji', name: 'Kenji', skin: '#f0cfa8', hair: '#15151c', hairStyle: 'fringe', hat: '#3fbf6a', hatDark: '#2a9a4f', coat: '#2d4fa3', scarf: '#ff8a3d', team: '#3FBF6A' },
  { id: 'mateo', name: 'Mateo', skin: '#b97a4e', hair: '#2a1a10', hairStyle: 'curly', hat: '#e5484d', hatDark: '#b8303a', coat: '#2f9a7a', scarf: '#ffcc33', team: '#E5484D' },
  { id: 'priya', name: 'Priya', skin: '#9a6440', hair: '#120c0a', hairStyle: 'longBraid', hat: '#9b5de5', hatDark: '#7a3fc4', coat: '#ff6fa1', scarf: '#3f7cf5', team: '#9B5DE5' },
  { id: 'kofi', name: 'Kofi', skin: '#4a2b1c', hair: '#0d0907', hairStyle: 'short', hat: '#3f7cf5', hatDark: '#2a5bd0', coat: '#ff8a3d', scarf: '#e23d48', team: '#3F7CF5' },
];
export const SNOWMAN = { id: 'givre', name: 'Bonhomme Givré', team: '#3F7CF5' };

export function buildKid(k) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); // tout ce qui s'accroupit
  const coatM = M(k.coat, { roughness: 0.8 });
  const flashMats = [coatM];
  for (const s of [-1, 1]) {
    mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 12), M('#2d3a5c', { roughness: 0.85 }), [s * 0.18, 0.32, 0], body);
    mesh(new THREE.SphereGeometry(0.2, 20, 12), M('#6b3d22', { roughness: 0.7 }), [s * 0.18, 0.1, 0.06], body, { scale: [1, 0.7, 1.35] });
  }
  mesh(new THREE.CapsuleGeometry(0.42, 0.42, 10, 24), coatM, [0, 0.95, 0], body, { scale: [1, 1, 0.85] });
  mesh(new THREE.TorusGeometry(0.4, 0.06, 10, 32), coatM, [0, 0.85, 0], body, { rot: [Math.PI / 2, 0, 0], scale: [1.05, 0.9, 1] });
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), M('#f2d25c', { metalness: 0.6, roughness: 0.3 }), [0, 0.95, 0.37], body);
  mesh(new THREE.TorusGeometry(0.3, 0.13, 12, 32), knitM(k.scarf), [0, 1.36, 0], body, { rot: [Math.PI / 2 - 0.1, 0, 0] });
  mesh(new RoundedBoxGeometry(0.2, 0.5, 0.08, 3, 0.04), knitM(k.scarf), [0.16, 1.12, 0.36], body, { rot: [0.25, 0, 0.12] });

  const head = new THREE.Group(); head.position.set(0, 1.95, 0); body.add(head);
  const sk = skinM(k.skin);
  mesh(new THREE.SphereGeometry(0.6, 48, 32), sk, [0, 0, 0], head, { scale: [1, 0.96, 0.95] });
  const hairM = M(k.hair, { roughness: 0.55 });
  mesh(new THREE.SphereGeometry(0.62, 40, 24), hairM, [0, 0.03, -0.06], head, { scale: [1.02, 0.98, 0.95] });
  hair(k.hairStyle, hairM, head);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.11, 12, 10), sk, [s * 0.6, -0.04, 0.02], head, { scale: [0.6, 1, 0.8] });

  const hatM = knitM(k.hat);
  mesh(new THREE.SphereGeometry(0.66, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), hatM, [0, 0.12, -0.03], head, { scale: [1, 1.05, 0.98], rot: [-0.12, 0, 0] });
  mesh(new THREE.TorusGeometry(0.64, 0.13, 12, 40), knitM(k.hatDark), [0, 0.16, 0], head, { rot: [Math.PI / 2 - 0.12, 0, 0] });
  mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 16), 0.08), M('#ffffff', { roughness: 1 }), [0, 0.86, -0.12], head);

  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.21, -0.02, 0.5); head.add(e); eyes.push(e);
    mesh(new THREE.SphereGeometry(0.15, 24, 16), M('#ffffff', { roughness: 0.15 }), [0, 0, 0], e, { scale: [0.85, 1, 0.6], cast: false });
    mesh(new THREE.SphereGeometry(0.1, 24, 16), M('#3a2414', { roughness: 0.2 }), [0, -0.005, 0.055], e, { scale: [0.85, 1, 0.5], cast: false });
    mesh(new THREE.SphereGeometry(0.055, 16, 12), M('#0a0a12', { roughness: 0.1 }), [0, -0.005, 0.09], e, { scale: [1, 1, 0.4], cast: false });
    mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.03, 0.04, 0.11], e, { cast: false });
    mesh(new THREE.CapsuleGeometry(0.025, 0.12, 4, 8), hairM, [s * 0.01, 0.2, 0.06], e, { rot: [0, 0, Math.PI / 2 - s * 0.2], cast: false });
  }
  const dark = new THREE.Color(k.skin).getHSL({}).l < 0.3;
  mesh(new THREE.SphereGeometry(0.07, 12, 10), skinM(new THREE.Color(k.skin).offsetHSL(0, 0.05, -0.04)), [0, -0.12, 0.6], head, { cast: false });
  for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshStandardMaterial({ color: dark ? '#c0505a' : '#ff7f7f', transparent: true, opacity: dark ? 0.35 : 0.45, roughness: 0.6 }), [s * 0.34, -0.2, 0.45], head, { scale: [1, 0.7, 0.4], cast: false });
    if (k.freckles) for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.012, 6, 4), M('#b0674a'), [s * (0.24 + i * 0.05), -0.12 - (i % 2) * 0.03, 0.53], head, { cast: false });
  }
  mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#6e1b26', { roughness: 0.4 }), [0, -0.26, 0.5], head, { scale: [1.2, 1.1, 0.45], cast: false });
  mesh(new RoundedBoxGeometry(0.22, 0.05, 0.03, 2, 0.015), M('#ffffff', { roughness: 0.3 }), [0, -0.275, 0.56], head, { cast: false });
  mesh(new THREE.SphereGeometry(0.06, 12, 10), M('#e5626d'), [0, -0.37, 0.53], head, { scale: [1.3, 0.6, 0.6], cast: false });

  const mitt = knitM(k.hat);
  const arm = (s) => {
    const a = new THREE.Group(); a.position.set(s * 0.44, 1.3, 0); body.add(a);
    mesh(new THREE.CapsuleGeometry(0.13, 0.36, 6, 12), coatM, [0, -0.28, 0], a);
    mesh(new THREE.SphereGeometry(0.15, 16, 12), mitt, [0, -0.6, 0], a);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  const ball = mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 16), 0.03), snowMat, [0, -0.8, 0.02], armR, { cast: false });
  g.userData = { kind: 'kid', body, head, eyes, armL, armR, ball, flashMats, handHeight: 2.6, headY: 1.95 };
  return g;
}

function hair(style, hairM, head) {
  const fringe = (n, w) => { for (let i = -n; i <= n; i++) mesh(new THREE.SphereGeometry(0.13, 12, 10), hairM, [i * w, 0.3, 0.48 - Math.abs(i) * 0.03], head, { scale: [1, 0.7, 0.6], rot: [0, 0, i * 0.15] }); };
  if (style === 'braids') {
    fringe(3, 0.11);
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) mesh(new THREE.SphereGeometry(0.12 - k * 0.012, 12, 10), hairM, [s * (0.58 + k * 0.05), -0.25 - k * 0.17, -0.05], head);
  } else if (style === 'puffs') {
    for (const s of [-1, 1]) mesh(lumpy(new THREE.SphereGeometry(0.3, 24, 16), 0.09), hairM, [s * 0.66, -0.12, -0.12], head);
    mesh(lumpy(new THREE.SphereGeometry(0.34, 24, 16), 0.06), hairM, [0, -0.15, -0.45], head);
  } else if (style === 'fringe') {
    for (let i = -4; i <= 4; i++) mesh(new THREE.ConeGeometry(0.1, 0.32, 8), hairM, [i * 0.085, 0.24, 0.52 - Math.abs(i) * 0.035], head, { rot: [0.5, 0, Math.PI + i * 0.06] });
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.2, 12, 10), hairM, [s * 0.56, -0.05, -0.12], head, { scale: [0.5, 1.1, 0.9] });
  } else if (style === 'curly') {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; mesh(lumpy(new THREE.SphereGeometry(0.15, 12, 10), 0.1), hairM, [Math.cos(a) * 0.6, -0.05 + Math.sin(i * 1.7) * 0.1, Math.sin(a) * 0.55 - 0.1], head); }
    fringe(2, 0.13);
  } else if (style === 'longBraid') {
    fringe(3, 0.11);
    for (let k = 0; k < 7; k++) mesh(new THREE.SphereGeometry(0.13 - k * 0.008, 12, 10), hairM, [0.08 * Math.sin(k), -0.4 - k * 0.15, -0.5 - k * 0.04], head);
  } else {
    fringe(2, 0.12);
  }
}

export function buildSnowman() {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const s = M('#f4f8ff', { roughness: 0.8, bumpMap: snowBump, bumpScale: 2 });
  mesh(lumpy(new THREE.SphereGeometry(0.8, 40, 28), 0.01), s, [0, 0.7, 0], body, { scale: [1, 0.92, 1] });
  mesh(lumpy(new THREE.SphereGeometry(0.6, 40, 28), 0.01), s, [0, 1.7, 0], body);
  const head = new THREE.Group(); head.position.set(0, 2.55, 0); body.add(head);
  mesh(lumpy(new THREE.SphereGeometry(0.48, 40, 28), 0.008), s, [0, 0, 0], head);
  const coal = M('#1d1f2b', { roughness: 0.35 });
  const eyes = [];
  for (const x of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(x * 0.16, 0.08, 0.42); head.add(e); eyes.push(e);
    mesh(new THREE.SphereGeometry(0.075, 16, 12), coal, [0, 0, 0], e);
    mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), [0.02, 0.03, 0.07], e);
    mesh(new THREE.CapsuleGeometry(0.025, 0.1, 4, 8), coal, [x * 0.17, 0.24, 0.4], head, { rot: [0, 0, Math.PI / 2 + x * 0.35] });
  }
  for (let i = 0; i < 6; i++) { const a = -0.55 + i * 0.22; mesh(new THREE.SphereGeometry(0.035, 8, 6), coal, [Math.sin(a) * 0.22, -0.14 - Math.cos(a) * 0.07, 0.43], head); }
  mesh(new THREE.ConeGeometry(0.08, 0.5, 16), M('#ff7a1a', { roughness: 0.55 }), [0.05, -0.03, 0.66], head, { rot: [Math.PI / 2, 0, 0.1] });
  const hatM = M('#262a3f', { roughness: 0.5 });
  mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.05, 32), hatM, [0, 0.38, 0], head, { rot: [0, 0, -0.12] });
  mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.55, 32), hatM, [0.04, 0.66, 0], head, { rot: [0, 0, -0.12] });
  mesh(new THREE.CylinderGeometry(0.345, 0.345, 0.1, 32), M('#3f7cf5', { roughness: 0.5 }), [0.02, 0.45, 0], head, { rot: [0, 0, -0.12] });
  mesh(new THREE.TorusGeometry(0.42, 0.13, 12, 32), knitM('#3f7cf5'), [0, 2.17, 0], body, { rot: [Math.PI / 2, 0, 0] });
  mesh(new RoundedBoxGeometry(0.22, 0.55, 0.08, 3, 0.04), knitM('#3f7cf5'), [-0.25, 1.9, 0.45], body, { rot: [0.35, 0, -0.15] });
  for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.06, 10, 8), coal, [0, 1.8 - i * 0.25, 0.58 - Math.abs(i - 1) * 0.02], body);
  const wood = M('#6a4426', { roughness: 0.9 });
  const stick = (x, rz) => {
    const a = new THREE.Group(); a.position.set(x * 0.5, 1.8, 0); a.rotation.z = rz; body.add(a);
    mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.95, 6), wood, [0, 0.47, 0], a);
    mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.3, 5), wood, [0.08, 0.75, 0], a, { rot: [0, 0, -0.7] });
    mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.25, 5), wood, [-0.06, 0.85, 0], a, { rot: [0, 0, 0.6] });
    return a;
  };
  const armL = stick(-1, 0.9);
  const armR = stick(1, -0.9);
  const ball = mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 16), 0.03), snowMat, [0, 1.02, 0.05], armR, { cast: false });
  g.userData = { kind: 'snowman', body, head, eyes, armL, armR, ball, flashMats: [s], handHeight: 2.9, headY: 2.55 };
  return g;
}

export function buildCharacter(id) {
  if (id === SNOWMAN.id) return buildSnowman();
  return buildKid(KIDS.find((k) => k.id === id) || KIDS[0]);
}
export function charInfo(id) {
  return id === SNOWMAN.id ? SNOWMAN : (KIDS.find((k) => k.id === id) || KIDS[0]);
}

// Pose et animation d'un personnage, appelée à chaque image.
export function animateCharacter(c, st, t, dt) {
  const u = c.userData, kid = u.kind === 'kid';
  // accroupi derrière le fort
  const target = st.hidden ? 1 : 0;
  st.crouch = (st.crouch ?? 0) + (target - (st.crouch ?? 0)) * Math.min(1, dt * 14);
  u.body.position.y = -st.crouch * (kid ? 1.15 : 1.5) + Math.sin(t * 2.2 + (st.phase || 0)) * 0.02;
  // bras qui lance
  const restR = kid ? 0.3 : -0.9, restL = kid ? -0.3 : 0.9;
  let armTarget = restR;
  if (st.aiming) armTarget = kid ? 2.6 : -2.6;
  if (st.throwT > 0) armTarget = kid ? -0.6 : 0.4;
  st.arm = (st.arm ?? restR) + (armTarget - (st.arm ?? restR)) * Math.min(1, dt * (st.throwT > 0 ? 30 : 10));
  u.armR.rotation.z = st.arm;
  u.armR.rotation.x = st.aiming ? -0.5 : 0.1;
  const cheer = st.cheer ? Math.sin(t * 10) * 0.25 : 0;
  u.armL.rotation.z = st.cheer ? (kid ? -2.6 : 2.4) + cheer : restL;
  if (st.cheer) u.armR.rotation.z = (kid ? 2.6 : -2.4) - cheer;
  u.ball.visible = !!st.aiming || (st.ammo > 0 && !st.hidden && st.throwT <= 0 && !st.cheer);
  // touché : secousse
  const hit = Math.max(0, st.hitT || 0);
  c.rotation.z = Math.sin(hit * 40) * hit * 0.4;
  u.head.rotation.z = Math.sin(t * 9) * hit * 0.3;
  for (const m of u.flashMats) { m.emissive.setRGB(hit * 1.4, hit * 0.4, hit * 0.4); }
  // clignement des yeux
  const blink = (t + (st.phase || 0)) % 3.7 < 0.12 ? 0.1 : 1;
  for (const e of u.eyes) e.scale.y = blink;
}
