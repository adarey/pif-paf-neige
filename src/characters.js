// Personnages 3D (enfants, héros de Noël, Bonhomme Givré), construits avec des formes simples.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, knitM, skinM, snowMat, snowBump, mesh, lumpy } from './materials.js';

// ---------- liste des personnages ----------
// Les 6 enfants : origines variées, aucun n'est mis en avant, tous équilibrés.
export const KIDS = [
  { id: 'lina', name: 'Lina', skin: '#f2c4a0', hair: '#8a3b1c', hairStyle: 'braids', hat: '#ff7a26', hatDark: '#e0601a', coat: '#d93a44', scarf: '#e23d48', freckles: true, team: '#FF7A26' },
  { id: 'amara', name: 'Amara', skin: '#6b4130', hair: '#1b120d', hairStyle: 'puffs', hat: '#ffc233', hatDark: '#e09e00', coat: '#7a4fd6', scarf: '#2bb3a3', team: '#E0A000' },
  { id: 'kenji', name: 'Kenji', skin: '#f0cfa8', hair: '#15151c', hairStyle: 'fringe', hat: '#3fbf6a', hatDark: '#2a9a4f', coat: '#2d4fa3', scarf: '#ff8a3d', team: '#2FA85A' },
  { id: 'mateo', name: 'Mateo', skin: '#b97a4e', hair: '#2a1a10', hairStyle: 'curly', hat: '#e5484d', hatDark: '#b8303a', coat: '#2f9a7a', scarf: '#ffcc33', team: '#E5484D' },
  { id: 'priya', name: 'Priya', skin: '#9a6440', hair: '#120c0a', hairStyle: 'longBraid', hat: '#9b5de5', hatDark: '#7a3fc4', coat: '#ff6fa1', scarf: '#3f7cf5', team: '#9B5DE5' },
  { id: 'kofi', name: 'Kofi', skin: '#4a2b1c', hair: '#0d0907', hairStyle: 'short', hat: '#3f7cf5', hatDark: '#2a5bd0', coat: '#ff8a3d', scarf: '#e23d48', team: '#3F7CF5' },
];
// Les héros de Noël : chacun a un pouvoir et un petit défaut.
export const XMAS = [
  { id: 'pere-noel', name: { fr: 'Père Noël', en: 'Santa' }, team: '#D62839' },
  { id: 'mere-noel', name: { fr: 'Mère Noël', en: 'Mrs Claus' }, team: '#C2185B' },
  { id: 'saint-nicolas', name: { fr: 'Saint-Nicolas', en: 'Saint Nicholas' }, team: '#B8860B' },
  { id: 'lutin', name: { fr: 'Lutin farceur', en: 'Cheeky Elf' }, team: '#2E9E4F' },
  { id: 'renne', name: { fr: 'Renne', en: 'Reindeer' }, team: '#A0522D' },
  { id: 'ours', name: { fr: 'Ours polaire', en: 'Polar Bear' }, team: '#4A90C2' },
  { id: 'pingouin', name: { fr: 'Pingouin', en: 'Penguin' }, team: '#1D2233' },
  { id: 'ange', name: { fr: 'Ange', en: 'Angel' }, team: '#D4A017' },
];
export const SNOWMAN = { id: 'givre', name: { fr: 'Bonhomme Givré', en: 'Frosty Fred' }, team: '#3F7CF5' };

// Règles par personnage (valeurs par défaut = enfants).
const BASE = { lives: 3, maxAmmo: 5, reload: 0.6, ballScale: 1, speedMul: 1, windMul: 1, hitScale: 1, shield: 0, preview: 12 };
export const TRAITS = {
  'pere-noel': { ballScale: 1.7, reload: 0.85, power: { fr: 'Boule géante, plus facile à placer', en: 'Giant snowball, easier to land' }, weak: { fr: 'Refait ses boules plus lentement', en: 'Makes snowballs more slowly' } },
  'mere-noel': { reload: 0.3, maxAmmo: 4, power: { fr: 'Chocolat chaud : refait ses boules 2 fois plus vite', en: 'Hot cocoa: makes snowballs twice as fast' }, weak: { fr: '4 boules au maximum', en: '4 snowballs max' } },
  'saint-nicolas': { maxAmmo: 8, speedMul: 0.92, power: { fr: 'Son âne porte des boules : 8 au maximum', en: 'His donkey carries snowballs: 8 max' }, weak: { fr: 'Lance un peu moins loin', en: 'Throws a little less far' } },
  lutin: { speedMul: 1.2, windMul: 0.4, ballScale: 0.75, power: { fr: 'Boules rapides, presque pas de vent', en: 'Fast snowballs, hardly any wind' }, weak: { fr: 'Petites boules', en: 'Small snowballs' } },
  renne: { preview: 26, hitScale: 1.12, power: { fr: 'Nez lumineux : voit toute la trajectoire', en: 'Glowing nose: sees the whole path' }, weak: { fr: 'Ses bois sont faciles à toucher', en: 'Antlers are easy to hit' } },
  ours: { lives: 4, hitScale: 1.18, reload: 0.75, power: { fr: 'Costaud : 4 cœurs', en: 'Tough: 4 hearts' }, weak: { fr: 'Grande cible, recharge lente', en: 'Big target, slow reload' } },
  pingouin: { hitScale: 0.8, maxAmmo: 4, power: { fr: 'Tout petit : difficile à toucher', en: 'Tiny: hard to hit' }, weak: { fr: '4 boules au maximum', en: '4 snowballs max' } },
  ange: { shield: 1, reload: 0.75, power: { fr: 'Bouclier : la 1re boule reçue ne fait rien', en: 'Shield: blocks the first snowball each round' }, weak: { fr: 'Refait ses boules plus lentement', en: 'Makes snowballs more slowly' } },
};
export function traitsOf(id) { return { ...BASE, ...(TRAITS[id] || {}) }; }

// ---------- constructeur générique « personnage debout » ----------
function humanoid(o) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body);
  const coatM = M(o.coat, { roughness: o.furry ? 1 : 0.8 });
  const flashMats = [coatM];
  const legM = M(o.legs || '#2d3a5c', { roughness: 0.85 });
  for (const s of [-1, 1]) {
    mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 12), legM, [s * 0.18, 0.32, 0], body);
    mesh(new THREE.SphereGeometry(0.2, 20, 12), M(o.boots || '#6b3d22', { roughness: 0.7 }), [s * 0.18, 0.1, 0.06], body, { scale: [1, 0.7, 1.35] });
  }
  const bs = o.bodyScale || [1, 1, 0.85];
  mesh(new THREE.CapsuleGeometry(0.42, 0.42, 10, 24), coatM, [0, 0.95, 0], body, { scale: bs });
  if (o.belly) mesh(new THREE.SphereGeometry(0.36, 24, 16), M(o.belly, { roughness: 0.9 }), [0, 0.9, 0.2 * bs[2]], body, { scale: [1, 1.2, 0.7] });
  if (o.zip !== false) mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), M('#f2d25c', { metalness: 0.6, roughness: 0.3 }), [0, 0.95, 0.37 * bs[2] / 0.85], body);
  if (o.scarf) {
    mesh(new THREE.TorusGeometry(0.3, 0.13, 12, 32), knitM(o.scarf), [0, 1.36, 0], body, { rot: [Math.PI / 2 - 0.1, 0, 0] });
    mesh(new RoundedBoxGeometry(0.2, 0.5, 0.08, 3, 0.04), knitM(o.scarf), [0.16, 1.12, 0.36], body, { rot: [0.25, 0, 0.12] });
  }
  const head = new THREE.Group(); head.position.set(0, 1.95, 0); body.add(head);
  const sk = o.furry ? M(o.skin, { roughness: 1 }) : skinM(o.skin);
  mesh(new THREE.SphereGeometry(0.6, 48, 32), sk, [0, 0, 0], head, { scale: [1, 0.96, 0.95] });
  if (o.ears !== false) for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.11, 12, 10), sk, [s * 0.6, -0.04, 0.02], head, { scale: [0.6, 1, 0.8] });
  // yeux
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.21, -0.02, 0.5); head.add(e); eyes.push(e);
    mesh(new THREE.SphereGeometry(0.15, 24, 16), M('#ffffff', { roughness: 0.15 }), [0, 0, 0], e, { scale: [0.85, 1, 0.6], cast: false });
    mesh(new THREE.SphereGeometry(0.1, 24, 16), M(o.iris || '#3a2414', { roughness: 0.2 }), [0, -0.005, 0.055], e, { scale: [0.85, 1, 0.5], cast: false });
    mesh(new THREE.SphereGeometry(0.055, 16, 12), M('#0a0a12', { roughness: 0.1 }), [0, -0.005, 0.09], e, { scale: [1, 1, 0.4], cast: false });
    mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.03, 0.04, 0.11], e, { cast: false });
    if (o.brow) mesh(new THREE.CapsuleGeometry(o.browThick || 0.025, 0.12, 4, 8), M(o.brow), [s * 0.01, 0.2, 0.06], e, { rot: [0, 0, Math.PI / 2 - s * 0.2], cast: false });
    if (o.glasses) mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 24), M('#c9a227', { metalness: 0.8, roughness: 0.3 }), [0, 0, 0.1], e, { cast: false });
  }
  const dark = new THREE.Color(o.skin).getHSL({}).l < 0.3;
  if (o.nose !== false) mesh(new THREE.SphereGeometry(0.07, 12, 10), o.furry ? M(o.noseColor || '#1d1f2b', { roughness: 0.3 }) : skinM(new THREE.Color(o.skin).offsetHSL(0, 0.05, -0.04)), [0, -0.12, 0.6], head, { cast: false });
  if (o.cheeks !== false) for (const s of [-1, 1]) {
    mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshStandardMaterial({ color: dark ? '#c0505a' : '#ff7f7f', transparent: true, opacity: dark ? 0.35 : 0.45, roughness: 0.6 }), [s * 0.34, -0.2, 0.45], head, { scale: [1, 0.7, 0.4], cast: false });
    if (o.freckles) for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.012, 6, 4), M('#b0674a'), [s * (0.24 + i * 0.05), -0.12 - (i % 2) * 0.03, 0.53], head, { cast: false });
  }
  if (o.mouth !== false) {
    const mz = o.mouthZ || 0.5;
    mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M('#6e1b26', { roughness: 0.4 }), [0, -0.26, mz], head, { scale: [1.2, 1.1, 0.45], cast: false });
    mesh(new RoundedBoxGeometry(0.22, 0.05, 0.03, 2, 0.015), M('#ffffff', { roughness: 0.3 }), [0, -0.275, mz + 0.06], head, { cast: false });
    mesh(new THREE.SphereGeometry(0.06, 12, 10), M('#e5626d'), [0, -0.37, mz + 0.03], head, { scale: [1.3, 0.6, 0.6], cast: false });
  }
  if (o.head) o.head(head, { sk });
  if (o.extras) o.extras(body, g);
  const mitt = o.mittM || knitM(o.mitt || o.coat);
  const arm = (s) => {
    const a = new THREE.Group(); a.position.set(s * 0.44 * bs[0], 1.3, 0); body.add(a);
    mesh(new THREE.CapsuleGeometry(0.13, 0.36, 6, 12), coatM, [0, -0.28, 0], a, { scale: o.flipper ? [0.7, 1.1, 1.4] : [1, 1, 1] });
    if (!o.flipper) mesh(new THREE.SphereGeometry(0.15, 16, 12), mitt, [0, -0.6, 0], a);
    return a;
  };
  const armL = arm(-1), armR = arm(1);
  const ball = mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 16), 0.03), snowMat, [0, -0.8, 0.02], armR, { cast: false });
  if (o.scale) g.scale.setScalar(o.scale);
  const sc = o.scale || 1;
  g.userData = { kind: 'humanoid', body, head, eyes, armL, armR, ball, flashMats, handHeight: 2.6 * sc, headY: 1.95 * sc, crouch: 1.15, hit: [[1.95 * sc, 0.68 * sc], [1.15 * sc, 0.55 * sc * bs[0]]], arms: { rest: 0.3, aim: 2.6, throw: -0.6 } };
  return g;
}

// ---------- cheveux et bonnets des enfants ----------
function hair(style, hairM, head) {
  mesh(new THREE.SphereGeometry(0.62, 40, 24), hairM, [0, 0.03, -0.06], head, { scale: [1.02, 0.98, 0.95] });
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
  } else fringe(2, 0.12);
}
function beanie(head, hat, hatDark) {
  mesh(new THREE.SphereGeometry(0.66, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), knitM(hat), [0, 0.12, -0.03], head, { scale: [1, 1.05, 0.98], rot: [-0.12, 0, 0] });
  mesh(new THREE.TorusGeometry(0.64, 0.13, 12, 40), knitM(hatDark), [0, 0.16, 0], head, { rot: [Math.PI / 2 - 0.12, 0, 0] });
  mesh(lumpy(new THREE.SphereGeometry(0.2, 24, 16), 0.08), M('#ffffff', { roughness: 1 }), [0, 0.86, -0.12], head);
}
// bonnet pointu (Père Noël, lutin)
function pointyHat(head, color, trim, length, tip) {
  const h = new THREE.Group(); h.position.set(0, 0.25, -0.05); h.rotation.set(-0.25, 0, 0.35); head.add(h);
  mesh(new THREE.ConeGeometry(0.6, length, 32, 1, true), M(color, { roughness: 0.85, side: THREE.DoubleSide }), [0, length / 2, 0], h);
  mesh(new THREE.TorusGeometry(0.6, 0.13, 12, 40), M(trim, { roughness: 1, bumpMap: snowBump, bumpScale: 2 }), [0, 0.02, 0], h, { rot: [Math.PI / 2, 0, 0] });
  mesh(tip === 'bell' ? new THREE.SphereGeometry(0.12, 16, 12) : lumpy(new THREE.SphereGeometry(0.18, 20, 14), 0.08), tip === 'bell' ? M('#e8c547', { metalness: 0.8, roughness: 0.25 }) : M(trim, { roughness: 1 }), [0.05, length + 0.05, 0], h);
}
function beard(head, color, size = 1) {
  const bm = M(color, { roughness: 1, bumpMap: snowBump, bumpScale: 2 });
  mesh(lumpy(new THREE.SphereGeometry(0.42 * size, 32, 20), 0.06), bm, [0, -0.42 - 0.08 * (size - 1), 0.28], head, { scale: [1.15, 1 + 0.3 * (size - 1), 0.75] });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.13, 16, 12), bm, [s * 0.12, -0.2, 0.55], head, { scale: [1.3, 0.6, 0.6], rot: [0, 0, s * 0.3] });
}

export function buildKid(k) {
  return humanoid({
    coat: k.coat, skin: k.skin, scarf: k.scarf, mitt: k.hat, freckles: k.freckles, brow: k.hair,
    head: (head) => { hair(k.hairStyle, M(k.hair, { roughness: 0.55 }), head); beanie(head, k.hat, k.hatDark); },
  });
}

const BUILDERS = {
  'pere-noel': () => humanoid({
    coat: '#c8202f', skin: '#f0c19d', mitt: '#2a2a2a', mittM: M('#1f1f1f', { roughness: 0.6 }), bodyScale: [1.18, 1, 1], legs: '#c8202f', boots: '#1f1f1f', brow: '#f4f4f4', browThick: 0.04, mouth: true, mouthZ: 0.56, zip: false,
    head: (head) => { mesh(new THREE.SphereGeometry(0.62, 40, 24), M('#f4f4f4', { roughness: 1 }), [0, 0.02, -0.1], head, { scale: [1.02, 0.98, 0.9] }); beard(head, '#f6f6f6', 1.1); pointyHat(head, '#c8202f', '#ffffff', 1.0); },
    extras: (body) => {
      mesh(new THREE.TorusGeometry(0.47, 0.06, 10, 40), M('#1f1f1f', { roughness: 0.5 }), [0, 0.88, 0], body, { rot: [Math.PI / 2, 0, 0], scale: [1.15, 0.95, 1] });
      mesh(new RoundedBoxGeometry(0.2, 0.16, 0.05, 2, 0.02), M('#e8c547', { metalness: 0.8, roughness: 0.25 }), [0, 0.88, 0.46], body);
      mesh(new THREE.TorusGeometry(0.47, 0.08, 10, 40), M('#ffffff', { roughness: 1 }), [0, 0.58, 0], body, { rot: [Math.PI / 2, 0, 0], scale: [1.15, 0.95, 1] });
      for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(0.04, 8, 6), M('#ffffff'), [0, 1.2 - i * 0.14, 0.45], body);
    },
  }),
  'mere-noel': () => humanoid({
    coat: '#c2185b', skin: '#8d5a3b', mitt: '#ffffff', legs: '#7a1035', boots: '#3a2418', brow: '#cfcfcf', glasses: true, zip: false,
    head: (head) => {
      const hm = M('#d9d9d9', { roughness: 0.7 });
      mesh(new THREE.SphereGeometry(0.63, 40, 24), hm, [0, 0.06, -0.08], head, { scale: [1.02, 0.98, 0.92] });
      for (let i = -3; i <= 3; i++) mesh(new THREE.SphereGeometry(0.13, 12, 10), hm, [i * 0.11, 0.33, 0.45 - Math.abs(i) * 0.03], head, { scale: [1, 0.7, 0.6] });
      mesh(lumpy(new THREE.SphereGeometry(0.28, 24, 16), 0.05), hm, [0, 0.55, -0.35], head);
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.1, 12, 8), M('#2e8b3a', { roughness: 0.5 }), [s * 0.12, 0.72, -0.2], head, { scale: [1.6, 0.3, 0.8], rot: [0, 0, s * 0.4] });
      for (const x of [-0.04, 0.05, 0]) mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#e0202f', { roughness: 0.3 }), [x, 0.74, -0.16 + x], head);
    },
    extras: (body) => {
      mesh(new THREE.TorusGeometry(0.44, 0.08, 10, 40), M('#ffffff', { roughness: 1 }), [0, 0.58, 0], body, { rot: [Math.PI / 2, 0, 0], scale: [1, 0.9, 1] });
      mesh(new THREE.TorusGeometry(0.3, 0.09, 10, 32), M('#ffffff', { roughness: 1 }), [0, 1.36, 0], body, { rot: [Math.PI / 2 - 0.1, 0, 0] });
      mesh(new RoundedBoxGeometry(0.5, 0.55, 0.05, 2, 0.04), M('#ffffff', { roughness: 0.8 }), [0, 0.85, 0.37], body);
    },
  }),
  'saint-nicolas': () => humanoid({
    coat: '#a8162a', skin: '#d9a57a', mitt: '#ffffff', mittM: M('#f4f0e6', { roughness: 0.7 }), bodyScale: [1.05, 1.1, 0.9], legs: '#f4f0e6', boots: '#5a3a24', brow: '#f4f4f4', browThick: 0.035, mouthZ: 0.56, zip: false,
    head: (head) => {
      mesh(new THREE.SphereGeometry(0.62, 40, 24), M('#f4f4f4', { roughness: 1 }), [0, 0.02, -0.1], head, { scale: [1.02, 0.98, 0.9] });
      beard(head, '#f6f6f6', 1.35);
      const sh = new THREE.Shape(); sh.moveTo(-0.42, 0); sh.lineTo(-0.36, 0.7); sh.quadraticCurveTo(-0.2, 1.0, 0, 1.15); sh.quadraticCurveTo(0.2, 1.0, 0.36, 0.7); sh.lineTo(0.42, 0); sh.closePath();
      const mg = new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }); mg.translate(0, 0, -0.25);
      mesh(mg, M('#a8162a', { roughness: 0.6 }), [0, 0.3, -0.05], head);
      mesh(new RoundedBoxGeometry(0.08, 0.42, 0.04, 2, 0.015), M('#e8c547', { metalness: 0.8, roughness: 0.25 }), [0, 0.85, 0.31], head);
      mesh(new RoundedBoxGeometry(0.28, 0.08, 0.04, 2, 0.015), M('#e8c547', { metalness: 0.8, roughness: 0.25 }), [0, 0.92, 0.31], head);
    },
    extras: (body, g) => {
      mesh(new RoundedBoxGeometry(0.28, 1.0, 0.05, 2, 0.04), M('#e8c547', { metalness: 0.6, roughness: 0.35 }), [0, 0.9, 0.4], body);
      // l'âne, à côté de lui, avec un panier de boules
      const d = new THREE.Group(); d.position.set(-1.05, 0, -0.55); d.rotation.y = 0.5; g.add(d);
      const grey = M('#8d8a92', { roughness: 0.95 });
      mesh(new THREE.CapsuleGeometry(0.33, 0.6, 8, 16), grey, [0, 0.85, 0], d, { rot: [0, 0, Math.PI / 2] });
      for (const x of [-0.32, 0.32]) for (const z of [-0.18, 0.18]) mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.6, 8), grey, [x, 0.32, z], d);
      const dh = new THREE.Group(); dh.position.set(0.6, 1.25, 0); d.add(dh);
      mesh(new THREE.CapsuleGeometry(0.17, 0.32, 8, 16), grey, [0.12, 0, 0], dh, { rot: [0, 0, -1.1] });
      mesh(new THREE.SphereGeometry(0.17, 16, 12), M('#d8d2cc', { roughness: 0.9 }), [0.32, -0.12, 0], dh);
      for (const z of [-0.1, 0.1]) mesh(new THREE.CapsuleGeometry(0.05, 0.32, 4, 8), grey, [-0.02, 0.28, z], dh, { rot: [z * 2, 0, 0.3] });
      for (const z of [-0.12, 0.12]) mesh(new THREE.SphereGeometry(0.04, 8, 6), M('#111'), [0.2, 0.05, z], dh);
      mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.25, 16, 1, true), M('#8b5a2b', { roughness: 0.9, side: THREE.DoubleSide }), [-0.05, 1.25, 0], d);
      for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(0.1, 12, 10), snowMat, [-0.05 + Math.cos(i * 1.3) * 0.13, 1.37, Math.sin(i * 1.3) * 0.13], d);
    },
  }),
  lutin: () => humanoid({
    coat: '#2e9e4f', skin: '#f5d6b8', scarf: '#e23d48', mitt: '#e23d48', legs: '#e23d48', boots: '#7a3f1f', brow: '#7a3f1f', freckles: true, scale: 0.86,
    head: (head, { sk }) => {
      const hm = M('#c9772f', { roughness: 0.55 });
      mesh(new THREE.SphereGeometry(0.62, 40, 24), hm, [0, 0.03, -0.08], head, { scale: [1.02, 0.98, 0.93] });
      for (const s of [-1, 1]) mesh(new THREE.ConeGeometry(0.14, 0.5, 12), sk, [s * 0.68, 0.05, -0.02], head, { rot: [0, 0, -s * 1.15] });
      pointyHat(head, '#2e9e4f', '#ffffff', 1.25, 'bell');
    },
  }),
  renne: () => humanoid({
    coat: '#8a5a36', skin: '#8a5a36', furry: true, belly: '#e8d2b0', scarf: '#2e9e4f', mittM: M('#4a3020', { roughness: 0.8 }), legs: '#7a4e2e', boots: '#3a2418', nose: false, cheeks: false, ears: false, iris: '#4a2a10', brow: '#4a3020', zip: false,
    head: (head) => {
      mesh(new THREE.SphereGeometry(0.34, 24, 16), M('#e8d2b0', { roughness: 1 }), [0, -0.22, 0.42], head, { scale: [1.1, 0.8, 0.9] });
      const nose = new THREE.MeshStandardMaterial({ color: '#ff2a2a', emissive: '#ff2020', emissiveIntensity: 1.6, roughness: 0.3 });
      mesh(new THREE.SphereGeometry(0.14, 20, 14), nose, [0, -0.1, 0.78], head);
      const wood = M('#6a4426', { roughness: 0.8 });
      for (const s of [-1, 1]) {
        mesh(new THREE.SphereGeometry(0.16, 12, 10), M('#8a5a36', { roughness: 1 }), [s * 0.58, 0.18, -0.05], head, { scale: [1.4, 0.5, 0.8], rot: [0, 0, s * 0.4] });
        const a = new THREE.Group(); a.position.set(s * 0.3, 0.5, -0.05); a.rotation.z = -s * 0.35; head.add(a);
        mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 8), wood, [0, 0.35, 0], a);
        mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.35, 8), wood, [s * 0.12, 0.45, 0], a, { rot: [0, 0, -s * 0.9] });
        mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.3, 8), wood, [-s * 0.08, 0.6, 0], a, { rot: [0, 0, s * 0.8] });
      }
      for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.06, 8, 6), M('#4a3020'), [s * 0.08, 0.32, 0.5], head);
    },
  }),
  ours: () => humanoid({
    coat: '#f2efe6', skin: '#f2efe6', furry: true, scarf: '#d93a44', mittM: M('#f2efe6', { roughness: 1 }), legs: '#e8e4d8', boots: '#e0dccf', bodyScale: [1.25, 1.05, 1], nose: false, cheeks: false, ears: false, iris: '#2a1a10', brow: false, zip: false, scale: 1.06,
    head: (head) => {
      for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(0.17, 16, 12), M('#f2efe6', { roughness: 1 }), [s * 0.45, 0.48, -0.05], head); mesh(new THREE.SphereGeometry(0.09, 12, 8), M('#e5b8b0'), [s * 0.45, 0.48, 0.07], head); }
      mesh(new THREE.SphereGeometry(0.28, 24, 16), M('#ebe5d6', { roughness: 1 }), [0, -0.2, 0.45], head, { scale: [1.1, 0.85, 0.9] });
      mesh(new THREE.SphereGeometry(0.1, 16, 12), M('#1d1f2b', { roughness: 0.25 }), [0, -0.12, 0.72], head, { scale: [1.3, 0.9, 0.8] });
    },
  }),
  pingouin: () => humanoid({
    coat: '#1d2233', skin: '#1d2233', furry: true, belly: '#f6f6f2', scarf: '#3f7cf5', legs: '#1d2233', boots: '#ff8a1a', flipper: true, nose: false, ears: false, mouth: false, brow: false, zip: false, scale: 0.82,
    head: (head) => {
      mesh(new THREE.SphereGeometry(0.52, 32, 20), M('#f6f6f2', { roughness: 0.9 }), [0, -0.08, 0.18], head, { scale: [1, 0.9, 0.85] });
      mesh(new THREE.ConeGeometry(0.11, 0.32, 16), M('#ff8a1a', { roughness: 0.5 }), [0, -0.2, 0.68], head, { rot: [Math.PI / 2, 0, 0] });
      beanie(head, '#e23d48', '#b8303a');
    },
  }),
  ange: () => humanoid({
    coat: '#f7f3ff', skin: '#a8704a', mitt: '#f7f3ff', legs: '#e8e2f5', boots: '#e8c547', brow: '#2a1a10', zip: false, iris: '#2b1a10',
    head: (head) => {
      hair('curly', M('#2a1a10', { roughness: 0.55 }), head);
      const halo = new THREE.MeshStandardMaterial({ color: '#ffd34d', emissive: '#ffb800', emissiveIntensity: 1.3, metalness: 0.6, roughness: 0.3 });
      mesh(new THREE.TorusGeometry(0.42, 0.05, 12, 40), halo, [0, 0.85, -0.05], head, { rot: [Math.PI / 2 - 0.2, 0, 0], cast: false });
    },
    extras: (body) => {
      const wing = M('#ffffff', { roughness: 0.9 });
      for (const s of [-1, 1]) {
        const w = new THREE.Group(); w.position.set(s * 0.3, 1.3, -0.4); w.rotation.set(0.2, -s * 0.5, s * -0.5); body.add(w);
        for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(0.28 - i * 0.04, 16, 12), wing, [s * (0.2 + i * 0.2), 0.15 - i * 0.12, 0], w, { scale: [1.2, 0.7, 0.25] });
      }
      mesh(new THREE.TorusGeometry(0.44, 0.04, 8, 40), M('#e8c547', { metalness: 0.7, roughness: 0.3 }), [0, 0.58, 0], body, { rot: [Math.PI / 2, 0, 0], scale: [1, 0.9, 1] });
    },
  }),
};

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
  g.userData = { kind: 'snowman', body, head, eyes, armL, armR, ball, flashMats: [s], handHeight: 2.9, headY: 2.55, crouch: 1.5, hit: [[2.55, 0.55], [1.7, 0.62]], arms: { rest: -0.9, aim: -2.6, throw: 0.4 } };
  return g;
}

export const ALL_IDS = [...KIDS.map((k) => k.id), ...XMAS.map((x) => x.id)];
export function buildCharacter(id) {
  if (id === SNOWMAN.id) return buildSnowman();
  if (BUILDERS[id]) return BUILDERS[id]();
  return buildKid(KIDS.find((k) => k.id === id) || KIDS[0]);
}
export function charInfo(id, lang = 'fr') {
  const c = id === SNOWMAN.id ? SNOWMAN : (XMAS.find((x) => x.id === id) || KIDS.find((k) => k.id === id) || KIDS[0]);
  const name = typeof c.name === 'string' ? c.name : (c.name[lang] || c.name.fr);
  return { id: c.id, name, team: c.team };
}

// Pose et animation d'un personnage, appelée à chaque image.
export function animateCharacter(c, st, t, dt) {
  const u = c.userData, A = u.arms, sign = Math.sign(A.aim);
  const target = st.hidden ? 1 : 0;
  st.crouch = (st.crouch ?? 0) + (target - (st.crouch ?? 0)) * Math.min(1, dt * 14);
  u.body.position.y = -st.crouch * u.crouch + Math.sin(t * 2.2 + (st.phase || 0)) * 0.02;
  let armTarget = A.rest;
  if (st.aiming) armTarget = A.aim;
  if (st.throwT > 0) armTarget = A.throw;
  st.arm = (st.arm ?? A.rest) + (armTarget - (st.arm ?? A.rest)) * Math.min(1, dt * (st.throwT > 0 ? 30 : 10));
  u.armR.rotation.z = st.arm;
  u.armR.rotation.x = st.aiming ? -0.5 : 0.1;
  const cheer = st.cheer ? Math.sin(t * 10) * 0.25 : 0;
  u.armL.rotation.z = st.cheer ? -sign * 2.6 + cheer : -A.rest;
  if (st.cheer) u.armR.rotation.z = sign * 2.6 - cheer;
  u.ball.visible = !!st.aiming || (st.ammo > 0 && !st.hidden && st.throwT <= 0 && !st.cheer);
  u.ball.scale.setScalar(st.ballScale || 1);
  const hit = Math.max(0, st.hitT || 0);
  c.rotation.z = Math.sin(hit * 40) * hit * 0.4;
  u.head.rotation.z = Math.sin(t * 9) * hit * 0.3;
  const fz = Math.min(1, (st.frozen || 0) * 2);
  for (const m of u.flashMats) m.emissive.setRGB(hit * 1.4 + fz * 0.15, hit * 0.4 + fz * 0.5, hit * 0.4 + fz * 0.95);
  if (fz > 0) { c.rotation.z = Math.sin(t * 60) * 0.015 * fz; u.armR.rotation.z = A.rest; u.ball.visible = false; }
  const blink = (t + (st.phase || 0)) % 3.7 < 0.12 ? 0.1 : 1;
  for (const e of u.eyes) e.scale.y = blink;
}
