// Règles du jeu : lancers, collisions, vies, manches, ordinateur.
import * as THREE from 'three';
import { ARENA } from './world.js';
import { buildCharacter, animateCharacter, charInfo } from './characters.js';
import { mesh, lumpy, snowMat } from './materials.js';

const G = 12;            // gravité (m/s²), un peu forte pour un jeu nerveux
const MAX_AMMO = 5;
const LIVES = 3;
const ROUND_TIME = 60;
const RELOAD_TIME = 0.6; // une boule toutes les 0,6 s quand on est caché
const MIN_SPEED = 4, MAX_SPEED = 17;

export const LEVELS = {
  facile: { every: [2.6, 3.6], err: 0.16, dodge: 0.15, wind: 0.5, preview: 18 },
  moyen: { every: [1.6, 2.5], err: 0.08, dodge: 0.45, wind: 1.0, preview: 12 },
  costaud: { every: [1.0, 1.6], err: 0.035, dodge: 0.75, wind: 1.4, preview: 9 },
};

export function createGame(world, events) {
  const { scene } = world;
  const ballGeo = lumpy(new THREE.SphereGeometry(0.2, 20, 14), 0.03);
  let players = [], balls = [], cfg = null, state = 'idle', timer = 0, wind = 0, round = 1, wins = [0, 0];
  let countdown = 0, shake = 0, sudden = false, roundPause = 0;

  function makePlayer(side, id, isAI) {
    const obj = buildCharacter(id);
    obj.position.set(side * ARENA.px, 0, -0.45);
    obj.rotation.y = side < 0 ? 0.8 : -0.8;
    scene.add(obj);
    return { side, id, info: charInfo(id), obj, isAI, st: { hidden: false, ammo: MAX_AMMO, lives: LIVES, throwT: 0, hitT: 0, aiming: false, cheer: false, phase: Math.random() * 6, reload: 0, cool: 0 }, aim: null, ai: { next: 1.5, hideT: 0 }, stats: { thrown: 0, hits: 0, dodges: 0 } };
  }

  function clearScene() {
    for (const p of players) scene.remove(p.obj);
    for (const b of balls) scene.remove(b.mesh);
    players = []; balls = [];
    world.setAim([]);
  }

  function origin(p) {
    return new THREE.Vector3(p.side * (ARENA.px - 0.45), p.obj.userData.handHeight, 0);
  }

  function simulate(p0, v0, steps = 18, dt = 0.04) {
    const pts = [], p = p0.clone(), v = v0.clone();
    for (let i = 0; i < steps; i++) { v.x += wind * dt; v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < 0) break; pts.push(p.clone()); }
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
      for (let k = 0; k < 400; k++) { v.x += wind * 0.01; v.y -= G * 0.01; pos.addScaledVector(v, 0.01); if ((pos.x - tx) * dir >= 0) { reached = true; yAt = pos.y; break; } if (pos.y < -1) break; }
      if (!reached || yAt < ty) lo = s; else hi = s;
    }
    const s = (lo + hi) / 2;
    return new THREE.Vector3(Math.cos(angle) * s * dir, Math.sin(angle) * s, 0);
  }

  function throwBall(p, vel) {
    if (p.st.ammo <= 0 || p.st.hidden || p.st.cool > 0 || state !== 'play') return false;
    const m = mesh(ballGeo, snowMat, [0, 0, 0], scene);
    const o = origin(p); m.position.copy(o);
    balls.push({ mesh: m, pos: o, vel: vel.clone(), owner: p, prevX: o.x });
    p.st.ammo--; p.st.throwT = 0.25; p.st.cool = 0.45; p.stats.thrown++;
    events.sound('throw');
    return true;
  }

  function startRound() {
    for (const b of balls) scene.remove(b.mesh);
    balls = [];
    for (const p of players) Object.assign(p.st, { hidden: false, ammo: MAX_AMMO, lives: LIVES, hitT: 0, aiming: false, cheer: false, cool: 0 });
    wind = (Math.random() * 2 - 1) * (cfg.mode === 'ai' ? LEVELS[cfg.level].wind : 1.0);
    timer = ROUND_TIME; sudden = false; countdown = 3.2; state = 'countdown';
    events.round(round, wind);
  }

  function endRound(winner) {
    state = 'roundEnd'; roundPause = 2.2;
    for (const p of players) { p.st.aiming = false; p.aim = null; }
    world.setAim([]);
    if (winner) { wins[winner.side < 0 ? 0 : 1]++; winner.st.cheer = true; }
    events.sound(winner ? 'roundWin' : 'tie');
    events.roundEnd(winner);
  }

  function hitPlayer(p, ball) {
    p.st.lives--; p.st.hitT = 1; ball.owner.stats.hits++;
    shake = 0.35;
    world.burst(ball.pos, 26, 5);
    events.sound('hit');
    if (p.st.lives <= 0 || sudden) endRound(ball.owner);
  }

  function updateAI(p, dt) {
    const lvl = LEVELS[cfg.level], foe = players.find((q) => q !== p), ai = p.ai;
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
    if (p.st.ammo === 0 && ai.hideT <= 0) ai.hideT = RELOAD_TIME * (2 + Math.floor(Math.random() * 3)) + 0.1;
    if (ai.hideT > 0) { ai.hideT -= dt; p.st.hidden = ai.hideT > 0; return; }
    p.st.hidden = false;
    ai.next -= dt;
    if (ai.next <= 0 && p.st.cool <= 0) {
      if (foe.st.hidden && Math.random() < 0.6) { ai.next = 0.4; return; }
      const angle = 0.55 + Math.random() * 0.45;
      const target = solveThrow(p, foe.obj.position.x, foe.obj.userData.headY, angle);
      const e = 1 + (Math.random() * 2 - 1) * lvl.err;
      target.multiplyScalar(e);
      p.st.aiming = true;
      setTimeout(() => { p.st.aiming = false; throwBall(p, target); }, 260);
      ai.next = lvl.every[0] + Math.random() * (lvl.every[1] - lvl.every[0]);
      if (Math.random() < 0.15 && cfg.level !== 'facile') ai.hideT = 0.6;
    }
  }

  function update(dt, t) {
    for (const p of players) animateCharacter(p.obj, p.st, t, dt);
    if (shake > 0) shake = Math.max(0, shake - dt);
    if (state === 'showcase' || state === 'idle' || !cfg) return 0;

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
        if (p.isAI) updateAI(p, dt);
        if (p.st.hidden) {
          p.st.reload += dt;
          if (p.st.reload >= RELOAD_TIME && p.st.ammo < MAX_AMMO) { p.st.ammo++; p.st.reload = 0; events.sound('reload'); }
        } else p.st.reload = 0;
      }
    }

    // boules
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vel.x += wind * dt; b.vel.y -= G * dt;
      const prevX = b.pos.x;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      b.mesh.rotation.z -= dt * 8;
      let gone = false;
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
        for (const p of players) {
          if (p === b.owner) continue;
          const dx = b.pos.x - p.obj.position.x;
          if (Math.abs(dx) > 1) continue;
          if (p.st.hidden) { if (!b.dodged) { b.dodged = true; p.stats.dodges++; } continue; }
          const u = p.obj.userData, kid = u.kind === 'kid', yOff = u.body.position.y;
          const parts = kid ? [[u.headY + yOff, 0.68], [1.15 + yOff, 0.55]] : [[u.headY + yOff, 0.55], [1.7 + yOff, 0.62]];
          for (const [cy, r] of parts) {
            if (dx * dx + (b.pos.y - cy) ** 2 < r * r) { hitPlayer(p, b); gone = true; break; }
          }
          if (gone) break;
        }
      }
      if (!gone && b.pos.y < 0.08) { world.burst(b.pos, 12, 2.5); events.sound('splat'); gone = true; }
      if (!gone && Math.abs(b.pos.x) > 14) gone = true;
      if (gone) { scene.remove(b.mesh); balls.splice(i, 1); }
    }

    // visée en cours (humains)
    const pts = [];
    for (const p of players) if (p.aim && p.aim.vel) pts.push(...simulate(origin(p), p.aim.vel, cfg.mode === 'ai' ? LEVELS[cfg.level].preview : 12));
    world.setAim(pts);

    events.hud({ players, timer: Math.max(0, timer), round, rounds: cfg.rounds, wins, wind, sudden, state });
    return shake;
  }

  // --- commandes des joueurs humains ---
  function playerOf(side) { return players.find((p) => p.side === side && !p.isAI); }
  const api = {
    get state() { return state; },
    get players() { return players; },
    start(config) {
      clearScene(); cfg = config; round = 1; wins = [0, 0];
      players = [makePlayer(-1, config.p1, false), makePlayer(1, config.p2, config.mode === 'ai')];
      startRound();
    },
    stop() { clearScene(); state = 'idle'; },
    setPaused(v) { if (v && state === 'play') state = 'paused'; else if (!v && state === 'paused') state = 'play'; },
    showcase(ids) { clearScene(); players = [makePlayer(-1, ids[0], true), makePlayer(1, ids[1], true)]; state = 'showcase'; },
    aimStart(side) { const p = playerOf(side); if (!p || state !== 'play' || p.st.hidden || p.st.ammo <= 0) return false; p.aim = { vel: null }; p.st.aiming = true; return true; },
    aimMove(side, dx, dy, scale) {
      const p = playerOf(side); if (!p || !p.aim) return;
      const len = Math.hypot(dx, dy);
      if (len < 12) { p.aim.vel = null; return; }
      let vx = -dx * scale, vy = dy * scale;
      if (vx * -side < 0.5) vx = -side * 0.5; // toujours vers l'adversaire
      if (vy < 0.3) vy = 0.3;
      const v = new THREE.Vector3(vx, vy, 0);
      const s = THREE.MathUtils.clamp(v.length(), MIN_SPEED, MAX_SPEED); v.setLength(s);
      p.aim.vel = v; p.aim.power = (s - MIN_SPEED) / (MAX_SPEED - MIN_SPEED);
    },
    aimEnd(side) {
      const p = playerOf(side); if (!p || !p.aim) return;
      const v = p.aim.vel; p.aim = null; p.st.aiming = false;
      if (v) throwBall(p, v);
    },
    aimCancel(side) { const p = playerOf(side); if (p) { p.aim = null; p.st.aiming = false; } },
    setHidden(side, v) { const p = playerOf(side); if (!p || state !== 'play') return; p.st.hidden = v; if (v) { p.aim = null; p.st.aiming = false; } },
    update,
  };
  return api;
}
