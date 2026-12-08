// Règles du jeu : lancers, collisions, vies, manches, ordinateur, cadeaux bonus, combos, ralenti.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ARENA } from './world.js';
import { buildCharacter, animateCharacter, charInfo, traitsOf } from './characters.js';
import { M, mesh, lumpy, snowMat } from './materials.js';

const G = 12;            // gravité (m/s²), un peu forte pour un jeu nerveux
const ROUND_TIME = 60;
const MIN_SPEED = 4, MAX_SPEED = 17;
const FREEZE_TIME = 2;   // boule glacée : l'adversaire est gelé 2 secondes
const GIFT_EVERY = [7, 11], GIFT_FALL = 0.75, GIFT_R = 0.45;

export const LEVELS = {
  facile: { every: [2.6, 3.6], err: 0.16, dodge: 0.15, wind: 0.5, preview: 18, gift: 0.12 },
  moyen: { every: [1.6, 2.5], err: 0.08, dodge: 0.45, wind: 1.0, preview: 12, gift: 0.3 },
  costaud: { every: [1.0, 1.6], err: 0.035, dodge: 0.75, wind: 1.4, preview: 9, gift: 0.45 },
};
export const GIFTS = ['triple', 'ice', 'heart'];
const EMPTY_CHANCE = 0.35; // un cadeau sur trois environ est vide : inutile de l'attendre sans arrêt

const iceMat = M('#9fd8ff', { roughness: 0.25, metalness: 0.1, emissive: '#2a7fd0', emissiveIntensity: 0.35 });

// Petit cadeau sous un parachute.
function makeGift(type) {
  const col = { triple: ['#E5484D', '#FFD34D'], ice: ['#4FA8F0', '#FFFFFF'], heart: ['#2FA85A', '#E5484D'] }[type];
  const g = new THREE.Group();
  const box = M(col[0], { roughness: 0.45 }), rib = M(col[1], { roughness: 0.35, metalness: 0.2 });
  mesh(new RoundedBoxGeometry(0.62, 0.52, 0.62, 3, 0.06), box, [0, 0, 0], g);
  mesh(new THREE.BoxGeometry(0.66, 0.54, 0.13), rib, [0, 0, 0], g, { cast: false });
  mesh(new THREE.BoxGeometry(0.13, 0.54, 0.66), rib, [0, 0, 0], g, { cast: false });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 16), rib, [s * 0.1, 0.33, 0], g, { rot: [0, 0, s * 0.6], cast: false });
  // parachute rayé
  const chute = new THREE.Group(); chute.position.y = 1.25; g.add(chute);
  const half = new THREE.SphereGeometry(0.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  mesh(half, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }), [0, 0, 0], chute, { scale: [1, 0.55, 1], cast: false });
  mesh(new THREE.SphereGeometry(0.76, 16, 8, 0, Math.PI * 2, 0, Math.PI / 4), new THREE.MeshStandardMaterial({ color: col[0], roughness: 0.7, side: THREE.DoubleSide }), [0, 0.005, 0], chute, { scale: [1, 0.55, 1], cast: false });
  // ficelles : des coins du cadeau jusqu'au bord de la toile (dans le groupe du parachute pour se replier avec lui)
  const line = new THREE.LineBasicMaterial({ color: '#5b6b8c' });
  const rim = 0.745 / Math.SQRT2;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(sx * 0.27, 0.26 - 1.25, sz * 0.27), new THREE.Vector3(sx * rim, 0, sz * rim)]);
    chute.add(new THREE.Line(geo, line));
  }
  return g;
}

export function createGame(world, events) {
  const { scene } = world;
  const ballGeo = lumpy(new THREE.SphereGeometry(0.2, 20, 14), 0.03);
  let players = [], balls = [], gifts = [], cfg = null, state = 'idle', timer = 0, wind = 0, round = 1, wins = [0, 0];
  let countdown = 0, shake = 0, sudden = false, roundPause = 0, giftT = 8, nextId = 1;

  function makePlayer(side, id, isAI) {
    const obj = buildCharacter(id);
    const tr = traitsOf(id);
    obj.position.set(side * ARENA.px, 0, -0.45);
    obj.rotation.y = side < 0 ? 0.8 : -0.8;
    scene.add(obj);
    return {
      side, id, tr, info: charInfo(id, events.lang()), obj, isAI, combo: 0,
      st: { hidden: false, ammo: tr.maxAmmo, lives: tr.lives, shield: tr.shield, throwT: 0, hitT: 0, aiming: false, cheer: false, phase: Math.random() * 6, reload: 0, cool: 0, ballScale: tr.ballScale, bonus: null, frozen: 0 },
      aim: null, ai: { next: 1.5, hideT: 0 }, stats: { thrown: 0, hits: 0, dodges: 0, bestCombo: 0, gifts: 0 },
    };
  }

  function clearScene() {
    for (const p of players) scene.remove(p.obj);
    for (const b of balls) scene.remove(b.mesh);
    for (const g of gifts) scene.remove(g.obj);
    for (const b of gBalls.values()) scene.remove(b.mesh);
    for (const g of gGifts.values()) scene.remove(g.obj);
    gBalls.clear(); gGifts.clear(); me = null; localHide = null;
    players = []; balls = []; gifts = [];
    world.setAim([]);
  }

  function origin(p) {
    return new THREE.Vector3(p.side * (ARENA.px - 0.45), p.obj.userData.handHeight, 0);
  }

  function simulate(p0, v0, steps = 18, dt = 0.04, windMul = 1) {
    const pts = [], p = p0.clone(), v = v0.clone();
    for (let i = 0; i < steps; i++) { v.x += wind * windMul * dt; v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < 0) break; pts.push(p.clone()); }
    return pts;
  }

  // Vitesse à donner pour toucher (tx, ty) avec un angle donné (calcul approché puis ajusté avec le vent).
  function solveThrow(p, tx, ty, angle) {
    const o = origin(p), dir = Math.sign(tx - o.x);
    let lo = MIN_SPEED, hi = MAX_SPEED + 4;
    for (let i = 0; i < 22; i++) {
      const s = (lo + hi) / 2;
      const v = new THREE.Vector3(Math.cos(angle) * s * dir, Math.sin(angle) * s, 0);
      const pos = o.clone(); let reached = false, yAt = -99;
      for (let k = 0; k < 400; k++) { v.x += wind * p.tr.windMul * 0.01; v.y -= G * 0.01; pos.addScaledVector(v, 0.01); if ((pos.x - tx) * dir >= 0) { reached = true; yAt = pos.y; break; } if (pos.y < -1) break; }
      if (!reached || yAt < ty) lo = s; else hi = s;
    }
    const s = (lo + hi) / 2;
    return new THREE.Vector3(Math.cos(angle) * s * dir, Math.sin(angle) * s, 0);
  }

  function setBonus(p, b) {
    p.st.bonus = b;
    p.obj.userData.ball.material = b === 'ice' ? iceMat : snowMat;
  }

  function spawnBall(p, vel, kind, extra) {
    const m = mesh(ballGeo, kind === 'ice' ? iceMat : snowMat, [0, 0, 0], scene);
    m.scale.setScalar(p.tr.ballScale);
    const o = origin(p); m.position.copy(o);
    balls.push({ id: nextId++, mesh: m, pos: o, vel: vel.clone(), owner: p, r: 0.2 * p.tr.ballScale, windMul: p.tr.windMul, ice: kind === 'ice', extra });
  }

  function throwBall(p, vel) {
    if (p.st.ammo <= 0 || p.st.hidden || p.st.cool > 0 || p.st.frozen > 0 || state !== 'play') return false;
    const bonus = p.st.bonus;
    if (bonus === 'triple') {
      spawnBall(p, vel, 'snow', false);
      for (const a of [-0.13, 0.13]) spawnBall(p, vel.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), a).multiplyScalar(1 + a * 0.4), 'snow', true);
      setBonus(p, null);
    } else if (bonus === 'ice') {
      spawnBall(p, vel, 'ice', false); setBonus(p, null);
    } else spawnBall(p, vel, 'snow', false);
    p.st.ammo--; p.st.throwT = 0.25; p.st.cool = 0.45; p.stats.thrown++;
    events.sound('throw');
    return true;
  }

  function startRound() {
    for (const b of balls) scene.remove(b.mesh);
    for (const g of gifts) scene.remove(g.obj);
    balls = []; gifts = []; giftT = 6 + Math.random() * 3;
    for (const p of players) { Object.assign(p.st, { hidden: false, ammo: p.tr.maxAmmo, lives: p.tr.lives, shield: p.tr.shield, hitT: 0, aiming: false, cheer: false, cool: 0, frozen: 0 }); setBonus(p, null); }
    wind = (Math.random() * 2 - 1) * (cfg.mode === 'ai' ? LEVELS[cfg.level].wind : 1.0);
    timer = ROUND_TIME; sudden = false; countdown = 3.2; state = 'countdown';
    events.round(round, wind);
  }

  function endRound(winner) {
    state = 'roundEnd'; roundPause = 2.2;
    for (const p of players) { p.st.aiming = false; p.aim = null; p.st.frozen = 0; }
    world.setAim([]);
    if (winner) { wins[winner.side < 0 ? 0 : 1]++; winner.st.cheer = true; }
    events.sound(winner ? 'roundWin' : 'tie');
    events.roundEnd(winner);
  }

  // Ce touché ferait-il gagner toute la partie ?
  function decisive(owner, target) {
    if (state !== 'play' || target.st.hidden || target.st.shield > 0) return false;
    if (target.st.lives > 1 && !sudden) return false;
    return wins[owner.side < 0 ? 0 : 1] + 1 >= Math.ceil(cfg.rounds / 2);
  }

  function hitTest(p, pos, r) {
    const dx = pos.x - p.obj.position.x;
    if (Math.abs(dx) > 1.2) return false;
    const u = p.obj.userData, yOff = u.body.position.y * p.obj.scale.y, hs = p.tr.hitScale;
    for (const [cy, r0] of u.hit) { const rr = r0 * hs + (r - 0.2); if (dx * dx + (pos.y - (cy + yOff)) ** 2 < rr * rr) return true; }
    return false;
  }

  function addCombo(p) {
    p.combo++; p.stats.bestCombo = Math.max(p.stats.bestCombo, p.combo);
    if (p.combo < 2) return;
    let reward = null;
    if (p.combo % 3 === 0) { reward = GIFTS[Math.floor(Math.random() * 2)]; setBonus(p, reward); }
    else { p.st.ammo = Math.min(p.tr.maxAmmo, p.st.ammo + 2); reward = 'ammo'; }
    events.sound('combo'); events.combo(p, p.combo, reward);
  }

  function hitPlayer(p, ball) {
    if (p.st.shield > 0) {
      p.st.shield--; p.st.hitT = 0.4; shake = 0.15;
      world.burst(ball.pos, 30, 6); events.sound('shield'); events.shield(p);
      return;
    }
    const decide = decisive(ball.owner, p);
    p.st.lives--; p.st.hitT = 1; ball.owner.stats.hits++; p.combo = 0;
    shake = 0.35;
    world.burst(ball.pos, 26, 5);
    events.sound('hit');
    if (ball.ice && p.st.lives > 0 && !sudden) {
      p.st.frozen = FREEZE_TIME; p.st.hidden = false; p.aim = null; p.st.aiming = false;
      world.burst(ball.pos, 20, 4, ['#9fd8ff', '#ffffff']); events.sound('freeze'); events.freeze(p);
    }
    addCombo(ball.owner);
    if (p.st.lives <= 0 || sudden) {
      if (decide) { world.confetti(ball.pos, 160); events.winningHit(p, ball.pos); }
      endRound(ball.owner);
    }
  }

  function catchGift(g, ball) {
    const p = ball.owner;
    scene.remove(g.obj); gifts.splice(gifts.indexOf(g), 1);
    if (g.type === 'empty') { world.burst(g.pos, 14, 2.2); events.sound('splat'); events.gift(p, 'empty'); return; }
    world.confetti(g.pos, 60);
    p.stats.gifts++;
    if (g.type === 'heart') { p.st.lives = Math.min(p.tr.lives + 1, p.st.lives + 1); }
    else setBonus(p, g.type);
    events.sound('gift'); events.gift(p, g.type);
  }

  function updateGifts(dt, t) {
    if (state === 'play') {
      giftT -= dt;
      if (giftT <= 0 && gifts.length === 0) {
        const look = GIFTS[Math.floor(Math.random() * GIFTS.length)];
        const type = Math.random() < EMPTY_CHANCE ? 'empty' : look;
        const obj = makeGift(look); scene.add(obj);
        const x0 = (Math.random() * 2 - 1) * 2.6;
        gifts.push({ id: nextId++, type, look, obj, x0, pos: new THREE.Vector3(x0, 6.8, 0), life: 0, landed: 0 });
        giftT = GIFT_EVERY[0] + Math.random() * (GIFT_EVERY[1] - GIFT_EVERY[0]);
        events.sound('giftDrop');
      }
    }
    for (let i = gifts.length - 1; i >= 0; i--) {
      const g = gifts[i]; g.life += dt;
      if (g.pos.y > 0.32) { g.pos.y = Math.max(0.32, g.pos.y - GIFT_FALL * dt); g.pos.x = g.x0 + Math.sin(g.life * 1.3) * 0.35 + wind * g.life * 0.03; }
      else g.landed += dt;
      g.obj.position.copy(g.pos);
      g.obj.rotation.y = g.life * 0.8;
      g.obj.rotation.z = Math.sin(g.life * 1.3) * 0.12;
      const chute = g.obj.children.find((c) => c.isGroup);
      if (g.landed > 0 && chute) chute.scale.setScalar(Math.max(0.01, 1 - g.landed * 2));
      if (g.landed > 2.5) { world.burst(g.pos, 10, 2); scene.remove(g.obj); gifts.splice(i, 1); }
    }
  }

  function updateAI(p, dt) {
    const lvl = LEVELS[cfg.level], foe = players.find((q) => q !== p), ai = p.ai;
    if (p.st.frozen > 0) return;
    // danger : une boule arrive sur moi ?
    if (!p.st.hidden) {
      for (const b of balls) {
        if (b.owner === p || b.dodgeChecked) continue;
        const t = (p.obj.position.x - b.pos.x) / (b.vel.x || 1e-3);
        if (t > 0 && t < 0.55) {
          b.dodgeChecked = true;
          const yAt = b.pos.y + b.vel.y * t - 0.5 * G * t * t;
          if (yAt > 0.9 && yAt < 3.4 && Math.random() < lvl.dodge) { ai.hideT = 0.7 + Math.random() * 0.4; }
        }
      }
    }
    if (p.st.ammo === 0 && ai.hideT <= 0) ai.hideT = p.tr.reload * (2 + Math.floor(Math.random() * 3)) + 0.1;
    if (ai.hideT > 0) { ai.hideT -= dt; p.st.hidden = ai.hideT > 0; return; }
    p.st.hidden = false;
    ai.next -= dt;
    if (ai.next <= 0 && p.st.cool <= 0) {
      const gift = gifts.find((g) => g.pos.y > 1.2);
      let tx = foe.obj.position.x, ty = foe.obj.userData.headY;
      if (gift && !p.st.bonus && Math.random() < lvl.gift) { tx = gift.pos.x; ty = gift.pos.y - GIFT_FALL * 0.6; }
      else if (foe.st.hidden && Math.random() < 0.6) { ai.next = 0.4; return; }
      const angle = 0.55 + Math.random() * 0.45;
      const target = solveThrow(p, tx, ty, angle);
      const e = 1 + (Math.random() * 2 - 1) * lvl.err;
      target.multiplyScalar(e);
      p.st.aiming = true;
      ai.pending = { v: target, t: 0.26 };
      ai.next = lvl.every[0] + Math.random() * (lvl.every[1] - lvl.every[0]);
      if (Math.random() < 0.15 && cfg.level !== 'facile') ai.hideT = 0.6;
    }
  }


  // ---------- en ligne : l'invité affiche ce que l'hôte calcule ----------
  const r1 = (v) => Math.round(v * 100) / 100;
  function snapshot() {
    return {
      s: state, ti: r1(timer), w: r1(wind), r: round, wi: wins, su: sudden ? 1 : 0, cd: r1(countdown), sk: r1(shake),
      p: players.map((p) => { const t = p.st; return [t.lives, t.ammo, t.hidden ? 1 : 0, t.aiming ? 1 : 0, r1(t.throwT), t.bonus, r1(t.frozen), t.shield, t.cheer ? 1 : 0, r1(t.hitT), p.combo, p.stats]; }),
      b: balls.map((b) => [b.id, r1(b.pos.x), r1(b.pos.y), r1(b.vel.x), r1(b.vel.y), b.r, b.ice ? 1 : 0, b.windMul]),
      g: gifts.map((g) => [g.id, g.look || g.type, g.x0, r1(g.life)]),
    };
  }
  const gBalls = new Map(), gGifts = new Map();
  function applySnapshot(sn) {
    state = sn.s; timer = sn.ti; wind = sn.w; round = sn.r; wins = sn.wi; sudden = !!sn.su; if (sn.sk > shake) shake = sn.sk;
    sn.p.forEach((a, i) => {
      const p = players[i]; if (!p) return; const t = p.st;
      const local = p === me && localHide !== null;
      Object.assign(t, { lives: a[0], ammo: a[1], throwT: Math.max(t.throwT, a[4]), frozen: a[6], shield: a[7], cheer: !!a[8], hitT: Math.max(t.hitT, a[9]) });
      if (!local) t.hidden = !!a[2];
      if (p !== me) t.aiming = !!a[3];
      if (t.bonus !== a[5]) setBonus(p, a[5]);
      p.combo = a[10]; p.stats = a[11];
    });
    const seen = new Set();
    for (const [id, x, y, vx, vy, r, ice, wm] of sn.b) {
      seen.add(id); let b = gBalls.get(id);
      if (!b) { const m = mesh(ballGeo, ice ? iceMat : snowMat, [x, y, 0], scene); m.scale.setScalar(r / 0.2); b = { mesh: m, pos: new THREE.Vector3(), vel: new THREE.Vector3(), wm }; gBalls.set(id, b); }
      b.pos.set(x, y, 0); b.vel.set(vx, vy, 0);
    }
    for (const [id, b] of gBalls) if (!seen.has(id)) { scene.remove(b.mesh); gBalls.delete(id); }
    seen.clear();
    // cadeaux : l'invité les fait tomber lui-même (même calcul que l'hôte), l'instantané ne sert qu'à recaler
    for (const [id, look, x0, life] of sn.g) {
      seen.add(id); let g = gGifts.get(id);
      if (!g) { const obj = makeGift(GIFTS.includes(look) ? look : 'triple'); scene.add(obj); g = { obj, x0, life }; gGifts.set(id, g); placeGift(g); }
      g.x0 = x0;
      if (Math.abs(g.life - life) > 0.25) g.life = life; else g.life += (life - g.life) * 0.1;
    }
    for (const [id, g] of gGifts) if (!seen.has(id)) { scene.remove(g.obj); gGifts.delete(id); }
  }
  const GIFT_TOP = 6.8, GIFT_LOW = 0.32;
  function placeGift(g) {
    const fall = (GIFT_TOP - GIFT_LOW) / GIFT_FALL, l = Math.min(g.life, fall), landed = g.life - fall;
    g.obj.position.set(g.x0 + Math.sin(l * 1.3) * 0.35 + wind * l * 0.03, Math.max(GIFT_LOW, GIFT_TOP - GIFT_FALL * g.life), 0);
    g.obj.rotation.y = g.life * 0.8; g.obj.rotation.z = Math.sin(g.life * 1.3) * 0.12;
    const chute = g.obj.children.find((c) => c.isGroup); if (chute) chute.scale.setScalar(landed > 0 ? Math.max(0.01, 1 - landed * 2) : 1);
  }
  let me = null, localHide = null;
  function updateGuest(dt) {
    for (const g of gGifts.values()) { g.life += dt; placeGift(g); }
    for (const b of gBalls.values()) { b.vel.x += wind * b.wm * dt; b.vel.y -= G * dt; b.pos.addScaledVector(b.vel, dt); b.mesh.position.copy(b.pos); b.mesh.rotation.z -= dt * 8; }
    for (const p of players) { p.st.throwT = Math.max(0, p.st.throwT - dt); p.st.hitT = Math.max(0, p.st.hitT - dt * 1.6); }
    const pts = [];
    if (me && me.aim && me.aim.vel) pts.push(...simulate(origin(me), me.aim.vel, me.tr.preview, 0.04, me.tr.windMul));
    world.setAim(pts);
    events.hud({ players, timer: Math.max(0, timer), round, rounds: cfg.rounds, wins, wind, sudden, state });
    return shake;
  }

  function update(dt, t) {
    for (const p of players) animateCharacter(p.obj, p.st, t, dt);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (state === 'showcase' || state === 'idle' || !cfg) return 0;
    if (cfg.mode === 'guest') return updateGuest(dt);

    if (state === 'countdown') {
      const before = Math.ceil(countdown);
      countdown -= dt;
      const now = Math.ceil(countdown);
      if (now !== before && now > 0) events.sound('tick');
      events.countdown(now > 0 ? String(now) : 'Go !');
      if (countdown <= -0.5) { state = 'play'; events.countdown(null); events.sound('go'); }
    } else if (state === 'roundEnd') {
      roundPause -= dt;
      if (roundPause <= 0) {
        const need = Math.ceil(cfg.rounds / 2);
        const winner = wins[0] >= need ? players[0] : wins[1] >= need ? players[1] : null;
        if (winner) { state = 'matchEnd'; winner.st.cheer = true; events.sound('victory'); events.matchEnd(winner, players, wins); }
        else { round++; for (const p of players) p.st.cheer = false; startRound(); }
      }
    }

    if (state === 'play') {
      timer -= dt;
      if (timer <= 0 && !sudden) {
        const [a, b] = players;
        if (a.st.lives !== b.st.lives) endRound(a.st.lives > b.st.lives ? a : b);
        else { sudden = true; timer = 0; events.sudden(); events.sound('tick'); }
      }
      for (const p of players) {
        p.st.cool = Math.max(0, p.st.cool - dt);
        p.st.throwT = Math.max(0, p.st.throwT - dt);
        p.st.hitT = Math.max(0, p.st.hitT - dt * 1.6);
        if (p.st.frozen > 0) { p.st.frozen = Math.max(0, p.st.frozen - dt); p.st.hidden = false; }
        if (p.isAI) {
          if (p.ai.pending) { p.ai.pending.t -= dt; if (p.ai.pending.t <= 0) { p.st.aiming = false; throwBall(p, p.ai.pending.v); p.ai.pending = null; } }
          updateAI(p, dt);
        }
        if (p.st.hidden) {
          p.st.reload += dt;
          if (p.st.reload >= p.tr.reload && p.st.ammo < p.tr.maxAmmo) { p.st.ammo++; p.st.reload = 0; events.sound('reload'); }
        } else p.st.reload = 0;
      }
    }
    if (state === 'play' || state === 'roundEnd') updateGifts(dt, t);

    // boules
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vel.x += wind * b.windMul * dt; b.vel.y -= G * dt;
      const prevX = b.pos.x;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.z -= dt * 8;
      let gone = false, hit = false;
      for (const s of [-1, 1]) {
        const wx = s * ARENA.wallX;
        if ((prevX - wx) * (b.pos.x - wx) <= 0 && b.pos.y < ARENA.wallTop && b.pos.y > 0) {
          world.burst(new THREE.Vector3(wx, b.pos.y, 0.6), 16, 3.5); events.sound('splat');
          const target = players.find((p) => p.side === s);
          if (target && target !== b.owner) target.stats.dodges++;
          gone = true;
        }
      }
      if (!gone && state === 'play') {
        for (const g of gifts) {
          if (g.pos.distanceTo(b.pos) < GIFT_R + b.r) { catchGift(g, b); gone = true; hit = true; break; }
        }
      }
      if (!gone && state === 'play') {
        for (const p of players) {
          if (p === b.owner) continue;
          if (Math.abs(b.pos.x - p.obj.position.x) > 1.2) continue;
          if (p.st.hidden) { if (!b.dodged) { b.dodged = true; p.stats.dodges++; } continue; }
          // coup gagnant en approche : ralenti juste avant l'impact
          if (!b.slowChecked && decisive(b.owner, p)) {
            const q = b.pos.clone(), v = b.vel.clone();
            for (let k = 0; k < 14; k++) { v.y -= G * 0.02; q.addScaledVector(v, 0.02); if (hitTest(p, q, b.r)) { b.slowChecked = true; events.slowmo(p); break; } }
          }
          if (hitTest(p, b.pos, b.r)) { hitPlayer(p, b); gone = true; hit = true; break; }
        }
      }
      if (!gone && b.pos.y < 0.08) { world.burst(b.pos, 12, 2.5); events.sound('splat'); gone = true; }
      if (!gone && Math.abs(b.pos.x) > 14) gone = true;
      if (gone) {
        if (!hit && !b.extra && state === 'play') b.owner.combo = 0;
        scene.remove(b.mesh); balls.splice(i, 1);
      }
    }

    // visée en cours (humains)
    const pts = [];
    for (const p of players) if (p.aim && p.aim.vel) pts.push(...simulate(origin(p), p.aim.vel, cfg.mode === 'ai' ? Math.max(p.tr.preview, LEVELS[cfg.level].preview) : p.tr.preview, 0.04, p.tr.windMul));
    world.setAim(pts);

    events.hud({ players, timer: Math.max(0, timer), round, rounds: cfg.rounds, wins, wind, sudden, state });
    return shake;
  }

  // --- commandes des joueurs humains ---
  function playerOf(side) { return players.find((p) => p.side === side && !p.isAI); }
  const api = {
    get state() { return state; },
    get players() { return players; },
    get gifts() { return gifts; },
    get guestGifts() { return [...gGifts.values()].map((g) => [g.life, g.obj.position.x, g.obj.position.y]); },
    quit() { clearScene(); state = 'idle'; },
    start(config) {
      clearScene(); cfg = config; round = 1; wins = [0, 0];
      players = [makePlayer(-1, config.p1, false), makePlayer(1, config.p2, config.mode === 'ai')];
      if (config.mode === 'guest') { me = players[1]; state = 'countdown'; for (const p of players) Object.assign(p.st, { ammo: p.tr.maxAmmo, lives: p.tr.lives, shield: p.tr.shield }); return; }
      startRound();
    },
    stop() { clearScene(); state = 'idle'; },
    setPaused(v) { if (v && state === 'play') state = 'paused'; else if (!v && state === 'paused') state = 'play'; },
    showcase(ids) { clearScene(); players = [makePlayer(-1, ids[0], true), makePlayer(1, ids[1], true)]; state = 'showcase'; },
    snapshot, applySnapshot,
    // commandes reçues de l'invité (côté hôte)
    remoteAim(side, on) { const p = playerOf(side); if (p && state === 'play' && !p.st.hidden && p.st.frozen <= 0) p.st.aiming = !!on; },
    remoteThrow(side, vx, vy) {
      const p = playerOf(side); if (!p) return;
      p.st.aiming = false;
      const v = new THREE.Vector3(+vx || 0, +vy || 0, 0);
      if (v.x * -side < 0.3) v.x = -side * 0.5;
      const max = MAX_SPEED * p.tr.speedMul; if (v.length() > max) v.setLength(max);
      throwBall(p, v);
    },
    shake(v) { shake = Math.max(shake, v); },
    // réaction (emote) : le personnage lève les bras un instant
    emote(side, cheer) { const p = players.find((q) => q.side === side); if (!p || !cheer || state !== 'play') return; p.st.cheer = true; clearTimeout(p._em); p._em = setTimeout(() => { if (state === 'play' || state === 'paused' || state === 'countdown') p.st.cheer = false; }, 1300); },
    aimStart(side) { const p = playerOf(side); if (!p || state !== 'play' || p.st.hidden || p.st.ammo <= 0 || p.st.frozen > 0) return false; p.aim = { vel: null }; p.st.aiming = true; return true; },
    aimMove(side, dx, dy, scale) {
      const p = playerOf(side); if (!p || !p.aim) return false;
      const len = Math.hypot(dx, dy);
      if (len < 12) { p.aim.vel = null; return true; }
      let vx = -dx * scale, vy = dy * scale;
      if (vx * -side < 0.5) vx = -side * 0.5; // toujours vers l'adversaire
      if (vy < 0.3) vy = 0.3;
      const v = new THREE.Vector3(vx, vy, 0);
      const s = THREE.MathUtils.clamp(v.length(), MIN_SPEED, MAX_SPEED); v.setLength(s * p.tr.speedMul);
      p.aim.vel = v; p.aim.power = (s - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
      return true;
    },
    aimEnd(side) {
      const p = playerOf(side); if (!p || !p.aim) return;
      const v = p.aim.vel; p.aim = null; p.st.aiming = false;
      if (v && cfg.mode !== 'guest') throwBall(p, v);
      return v;
    },
    aimCancel(side) { const p = playerOf(side); if (p) { p.aim = null; p.st.aiming = false; } },
    setHidden(side, v) {
      const p = playerOf(side); if (!p || state !== 'play' || p.st.frozen > 0) return false;
      p.st.hidden = v; if (v) { p.aim = null; p.st.aiming = false; }
      if (p === me) { localHide = v; clearTimeout(api._lh); api._lh = setTimeout(() => { localHide = null; }, 400); }
      return true;
    },
    // pour les tests
    _spawnGift(type, x = 0, y = 3) { const obj = makeGift(type); scene.add(obj); gifts.push({ type, obj, x0: x, pos: new THREE.Vector3(x, y, 0), life: 0, landed: 0 }); },
    update,
  };
  return api;
}
