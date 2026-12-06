// Matériaux et petits outils partagés pour construire les modèles 3D.
import * as THREE from 'three';

let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  return t;
}

export const snowBump = canvasTex(256, (g, s) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2500; i++) { const v = 100 + rnd() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.arc(rnd() * s, rnd() * s, 1 + rnd() * 3, 0, 7); g.fill(); }
}, 6);

const knitTex = canvasTex(128, (g, s) => {
  g.fillStyle = '#bdbdbd'; g.fillRect(0, 0, s, s);
  const cw = 16, rh = 12;
  for (let x = 0; x < s; x += cw) for (let y = 0; y < s; y += rh) {
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(x + cw * 0.3, y + rh / 2, cw * 0.22, rh * 0.55, -0.5, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x + cw * 0.7, y + rh / 2, cw * 0.22, rh * 0.55, 0.5, 0, 7); g.fill();
  }
}, 6);

export const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
export const snowMat = M('#e9f0ff', { roughness: 0.85, bumpMap: snowBump, bumpScale: 2 });
export const knitM = (c) => M(c, { roughness: 0.95, map: knitTex, bumpMap: knitTex, bumpScale: 3 });
export const skinM = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color('#ffb59a'), clearcoat: 0.05 });

export function mesh(geo, mat, pos = [0, 0, 0], parent, opts = {}) {
  const m = new THREE.Mesh(geo, mat); m.position.set(...pos);
  m.castShadow = opts.cast !== false; m.receiveShadow = true;
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.scale) m.scale.set(...opts.scale);
  if (parent) parent.add(m);
  return m;
}

// Bosselle une sphère pour un aspect « neige tassée » (sans fissures).
export function lumpy(geo, amt) {
  const p = geo.attributes.position, n = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    n.fromBufferAttribute(p, i);
    const k = 1 + amt * (Math.sin(n.x * 9.1 + n.y * 3.3) * Math.cos(n.z * 7.7 - n.y * 5.1) + 0.4 * Math.sin(n.x * 23 - n.z * 19 + n.y * 17));
    p.setXYZ(i, n.x * k, n.y * k, n.z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
