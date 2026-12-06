// Point d'entrée : écrans, commandes, caméra et boucle de jeu.
import * as THREE from 'three';
import { createWorld } from './world.js';
import { createGame, LEVELS } from './game.js';
import { KIDS, SNOWMAN, buildCharacter, charInfo } from './characters.js';
import { play, unlockAudio, audio, setSound, setMusic } from './audio.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const lowPower = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;

const world = createWorld($('#scene'), lowPower);
const saved = JSON.parse(localStorage.getItem('ppn-cfg') || '{}');
const cfg = { mode: 'ai', level: saved.level || 'facile', rounds: saved.rounds || 3, p1: saved.p1 || 'lina', p2: saved.p2 || 'amara' };
const record = JSON.parse(localStorage.getItem('ppn-record') || '{"wins":0}');
let current = 'loading', prevScreen = 'menu', camMode = 'menu', focus = null;
const portraits = {};

// ---------- portraits (rendus une fois au démarrage) ----------
function renderPortraits() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight('#8fb0f0', '#f3d2c0', 1.1));
  const sun = new THREE.DirectionalLight('#ffbf80', 3); sun.position.set(-8, 7, 10); sc.add(sun);
  const rim = new THREE.DirectionalLight('#a9c6ff', 2.2); rim.position.set(7, 6, -9); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  for (const id of [...KIDS.map((k) => k.id), SNOWMAN.id]) {
    const c = buildCharacter(id); sc.add(c);
    const snow = id === SNOWMAN.id, hy = snow ? 2.75 : 2.05;
    c.rotation.y = 0.25;
    // tête
    r.setSize(200, 200); cam.aspect = 1; cam.fov = 22; cam.updateProjectionMatrix();
    cam.position.set(0, hy, 5.2); cam.lookAt(0, hy - 0.05, 0);
    r.render(sc, cam); const head = r.domElement.toDataURL('image/png');
    // en pied
    r.setSize(240, 300); cam.aspect = 240 / 300; cam.fov = 27; cam.updateProjectionMatrix();
    const top = snow ? 3.4 : 3.0;
    cam.position.set(0, top * 0.52, 6.4); cam.lookAt(0, top * 0.5, 0);
    r.render(sc, cam); const full = r.domElement.toDataURL('image/png');
    portraits[id] = { head, full };
    sc.remove(c);
  }
  r.dispose(); r.forceContextLoss?.();
}

// ---------- écrans ----------
function show(name) {
  if (name === 'back') name = prevScreen;
  else if (name === 'help' || name === 'pause') prevScreen = current;
  current = name;
  for (const s of $$('.screen')) s.classList.toggle('show', s.id === name || (name === 'pause' && s.id === 'hud'));
  document.body.classList.toggle('playing', name === 'hud');
  if (['menu', 'modes', 'select', 'help'].includes(name) && camMode !== 'menu') toMenuScene();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  unlockAudio(); play('click');
  if (b.dataset.go) { if (b.dataset.go === 'menu' || b.dataset.go === 'modes') game.stop(), toMenuScene(); show(b.dataset.go === 'help' ? 'help' : b.dataset.go); }
});

function toMenuScene() { game.showcase([cfg.p1, SNOWMAN.id]); camMode = 'menu'; }

// boutons du menu
const sndBtn = $('#btn-sound'), musBtn = $('#btn-music');
const refreshAudioBtns = () => { sndBtn.classList.toggle('muted', !audio.sound); musBtn.classList.toggle('muted', !audio.music); };
sndBtn.onclick = () => { setSound(!audio.sound); refreshAudioBtns(); };
musBtn.onclick = () => { setMusic(!audio.music); refreshAudioBtns(); };
$('#btn-fullscreen').onclick = () => { const d = document.documentElement; (document.fullscreenElement ? document.exitFullscreen() : (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d))?.catch?.(() => {}); try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch (e) { /* rien */ } };
const hints = { facile: 'Il vise doucement : parfait pour les petits.', moyen: 'Il vise bien et se cache parfois.', costaud: 'Rapide, précis, il esquive. Bonne chance !' };
function refreshModes() {
  for (const b of $$('[data-level]')) b.classList.toggle('on', b.dataset.level === cfg.level);
  for (const b of $$('[data-rounds]')) b.classList.toggle('on', +b.dataset.rounds === cfg.rounds);
  $('#level-hint').textContent = hints[cfg.level];
  localStorage.setItem('ppn-cfg', JSON.stringify(cfg));
}
for (const b of $$('[data-level]')) b.onclick = () => { cfg.level = b.dataset.level; refreshModes(); };
for (const b of $$('[data-rounds]')) b.onclick = () => { cfg.rounds = +b.dataset.rounds; refreshModes(); };
for (const b of $$('[data-mode]')) b.onclick = () => { cfg.mode = b.dataset.mode; pickStep = 1; buildGrid(); show('select'); };

// choix du personnage
let pickStep = 1;
function buildGrid() {
  const grid = $('#kid-grid'); grid.innerHTML = '';
  $('#select-title').textContent = cfg.mode === 'duo' ? `Joueur ${pickStep}, choisis ton personnage` : 'Choisis ton personnage';
  for (const k of KIDS) {
    const b = document.createElement('button'); b.className = 'kid';
    const taken = cfg.mode === 'duo' && pickStep === 2 && k.id === cfg.p1;
    if (taken) b.classList.add('taken');
    b.innerHTML = `<span class="tag">Joueur 1</span><img alt="" src="${portraits[k.id].full}"><b>${k.name}</b>`;
    b.style.borderColor = '#fff';
    b.onclick = () => {
      if (taken) return;
      if (pickStep === 1) {
        cfg.p1 = k.id;
        if (cfg.mode === 'duo') { pickStep = 2; if (cfg.p2 === cfg.p1) cfg.p2 = KIDS.find((x) => x.id !== cfg.p1).id; buildGrid(); return; }
        cfg.p2 = SNOWMAN.id;
      } else cfg.p2 = k.id;
      startMatch();
    };
    grid.appendChild(b);
  }
}

// ---------- partie ----------
const heart = (full, color) => `<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z" fill="${full ? color : 'none'}" stroke="${full ? 'rgba(0,0,0,.25)' : '#B7C4DE'}" stroke-width="${full ? 1.2 : 2.2}"/></svg>`;
let hintTimer = 0, lastHud = '';

function startMatch() {
  localStorage.setItem('ppn-cfg', JSON.stringify({ ...cfg, p2: cfg.mode === 'duo' ? cfg.p2 : saved.p2 }));
  game.start({ mode: cfg.mode, level: cfg.level, rounds: cfg.rounds, p1: cfg.p1, p2: cfg.mode === 'ai' ? SNOWMAN.id : cfg.p2 });
  camMode = 'game';
  for (const [sel, id] of [['#p1card', cfg.p1], ['#p2card', cfg.mode === 'ai' ? SNOWMAN.id : cfg.p2]]) {
    const card = $(sel), info = charInfo(id);
    card.querySelector('.avatar').src = portraits[id].head;
    card.querySelector('.pname').textContent = info.name;
    card.style.setProperty('--team', info.team);
  }
  $('#ctrl2').style.display = cfg.mode === 'duo' ? 'flex' : 'none';
  $('#hint').classList.remove('gone'); hintTimer = 6;
  $('#hint').textContent = cfg.mode === 'duo' ? 'Chacun sa moitié d\'écran : tire ton doigt en arrière pour viser, lâche pour lancer !' : 'Tire ton doigt en arrière pour viser, lâche pour lancer !';
  show('hud');
}
$('#btn-pause').onclick = () => { if (game.state === 'play' || game.state === 'countdown') { game.setPaused(true); paused = true; show('pause'); } };
$('#btn-resume').onclick = () => { paused = false; game.setPaused(false); show('hud'); };
$('#btn-restart').onclick = () => { paused = false; startMatch(); };
$('#btn-quit').onclick = () => { paused = false; game.stop(); toMenuScene(); show('menu'); };
$('#btn-again').onclick = () => startMatch();
let paused = false;

function banner(html, ms) {
  const b = $('#banner'); b.innerHTML = html; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(banner.t); if (ms) banner.t = setTimeout(() => b.classList.remove('show'), ms);
}

const game = window.__game = createGame(world, {
  sound: play,
  round(n, wind) { banner(`Manche ${n}`, 1100); },
  countdown(txt) { if (txt) { if (txt !== banner.last) banner(txt, 0); } else $('#banner').classList.remove('show'); banner.last = txt; },
  sudden() { banner('Mort subite !<small>Le prochain touché gagne</small>', 1800); },
  roundEnd(w) { banner(w ? `Manche pour ${w.info.name} !` : 'Égalité !', 2000); },
  matchEnd(w, players, wins) {
    $('#banner').classList.remove('show');
    focus = w; camMode = 'end';
    const human = players[0], solo = cfg.mode === 'ai', lost = solo && w.isAI;
    $('#end-ribbon').textContent = lost ? 'Presque !' : 'Victoire !';
    $('#end-title').textContent = lost ? 'Bonhomme Givré gagne… cette fois !' : `${w.info.name} gagne la bataille !`;
    $('#end-a1').src = portraits[players[0].id].head; $('#end-a2').src = portraits[players[1].id].head;
    $('#end-score').textContent = `${wins[0]} – ${wins[1]}`;
    const who = solo ? human : w;
    $('#end-sub').textContent = solo ? (lost ? 'Retente ta chance, tu vas y arriver !' : `Bravo ! Niveau ${cfg.level}.`) : `Les chiffres de ${w.info.name} :`;
    $('#end-stats').innerHTML = `<div><b>${who.stats.thrown}</b><span>boules lancées</span></div><div><b>${who.stats.hits}</b><span>touchés</span></div><div><b>${who.stats.dodges}</b><span>esquives</span></div>`;
    if (solo && !lost) { record.wins++; localStorage.setItem('ppn-record', JSON.stringify(record)); refreshRecord(); }
    setTimeout(() => show('end'), 900);
  },
  hud(h) {
    const [a, b] = h.players;
    const key = [a.st.lives, b.st.lives, a.st.ammo, b.st.ammo, h.wins.join(), Math.ceil(h.timer), h.round, h.sudden, a.st.hidden, b.st.hidden, a.aim?.power?.toFixed(2), b.aim?.power?.toFixed(2)].join('|');
    if (key === lastHud) return; lastHud = key;
    const need = Math.ceil(h.rounds / 2);
    for (const [card, p, w] of [[$('#p1card'), a, h.wins[0]], [$('#p2card'), b, h.wins[1]]]) {
      card.querySelector('.hearts').innerHTML = [0, 1, 2].map((i) => heart(i < p.st.lives, p.info.team)).join('');
      card.querySelector('.wins').textContent = w;
    }
    $('#round-label').textContent = `Manche ${h.round} · ${need} pour gagner`;
    const clock = $('.clock'); clock.classList.toggle('sudden', h.sudden);
    $('#clock').textContent = h.sudden ? 'Mort subite' : `${Math.floor(Math.ceil(h.timer) / 60)}:${String(Math.ceil(h.timer) % 60).padStart(2, '0')}`;
    const ws = Math.abs(h.wind), dir = h.wind > 0 ? 'vers la droite' : 'vers la gauche';
    $('#wind').textContent = ws < 0.25 ? 'Pas de vent' : `Vent ${ws < 0.7 ? 'léger' : ws < 1.1 ? 'moyen' : 'fort'} ${dir} ${h.wind > 0 ? '→' : '←'}`;
    for (const [ctrl, p] of [[$('#ctrl1'), a], [$('#ctrl2'), b]]) {
      ctrl.querySelector('.ammo').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${i < p.st.ammo ? 'full' : ''}"></i>`).join('');
      ctrl.querySelector('.power i').style.width = `${Math.round((p.aim?.power ?? 0) * 100)}%`;
      ctrl.querySelector('.hide-btn').classList.toggle('on', p.st.hidden);
    }
  },
});

function refreshRecord() { $('#record').textContent = record.wins ? `${record.wins} victoire${record.wins > 1 ? 's' : ''} contre l'ordi` : 'Prêt pour la bataille ?'; }

// ---------- commandes tactiles / souris ----------
const touches = new Map();
const touch = $('#touch');
touch.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const side = cfg.mode === 'duo' ? (e.clientX < innerWidth / 2 ? -1 : 1) : -1;
  if ([...touches.values()].some((t) => t.side === side)) return;
  if (!game.aimStart(side)) return;
  touches.set(e.pointerId, { side, x: e.clientX, y: e.clientY });
  touch.setPointerCapture?.(e.pointerId);
  if (hintTimer > 0) hintTimer = Math.min(hintTimer, 1.5);
});
touch.addEventListener('pointermove', (e) => { const t = touches.get(e.pointerId); if (t) game.aimMove(t.side, e.clientX - t.x, e.clientY - t.y, 30 / innerHeight); });
const endTouch = (e) => { const t = touches.get(e.pointerId); if (t) { touches.delete(e.pointerId); game.aimEnd(t.side); } };
touch.addEventListener('pointerup', endTouch);
touch.addEventListener('pointercancel', (e) => { const t = touches.get(e.pointerId); if (t) { touches.delete(e.pointerId); game.aimCancel(t.side); } });
for (const b of $$('.hide-btn')) {
  const side = +b.dataset.side;
  const on = (e) => { e.preventDefault(); unlockAudio(); game.setHidden(side, true); };
  const off = () => game.setHidden(side, false);
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (current === 'hud' && (e.key === 's' || e.key === 'S' || (cfg.mode === 'ai' && e.key === ' '))) game.setHidden(-1, true);
  if (current === 'hud' && e.key === 'ArrowDown' && cfg.mode === 'duo') game.setHidden(1, true);
  if (e.key === 'Escape') { if (current === 'hud') $('#btn-pause').click(); else if (current === 'pause') $('#btn-resume').click(); }
});
addEventListener('keyup', (e) => {
  if (e.key === 's' || e.key === 'S' || e.key === ' ') game.setHidden(-1, false);
  if (e.key === 'ArrowDown') game.setHidden(1, false);
});
addEventListener('blur', () => { if (current === 'hud' && game.state === 'play') $('#btn-pause').click(); });

// ---------- caméra ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), curPos = new THREE.Vector3(0, 3, 14), curLook = new THREE.Vector3(0, 2, 0);
function cameraTarget(t) {
  const cam = world.camera, aspect = cam.aspect, halfW = 7.6;
  if (camMode === 'game') {
    const fov = 34, d = Math.max(10.5, halfW / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect));
    cam.fov = fov; camPos.set(0, 2.2 + d * 0.02, d); camLook.set(0, 2.0, 0);
  } else if (camMode === 'end' && focus) {
    cam.fov = 30; const x = focus.obj.position.x;
    camPos.set(x + 2.6, 2.5, 7.2); camLook.set(x + 2.6, 1.9, 0);
  } else {
    cam.fov = 32;
    camPos.set(-1.4 + Math.sin(t * 0.15) * 0.5, 2.7, 9.5); camLook.set(-8.2, 2.1, -1.5);
  }
}

// ---------- boucle ----------
function resize() { world.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);
const clock = new THREE.Clock();
let t = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05); t += dt;
  let shake = 0;
  if (!paused) shake = game.update(dt, t) || 0;
  world.update(dt, t);
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) $('#hint').classList.add('gone'); }
  cameraTarget(t);
  const k = Math.min(1, dt * 3);
  curPos.lerp(camPos, k); curLook.lerp(camLook, k);
  const cam = world.camera;
  cam.position.copy(curPos);
  if (shake > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * shake * 0.5, (Math.random() - 0.5) * shake * 0.5, 0));
  cam.lookAt(curLook); cam.updateProjectionMatrix();
  world.renderer.render(world.scene, cam);
  requestAnimationFrame(loop);
}

// ---------- démarrage ----------
resize();
setTimeout(() => {
  renderPortraits();
  $('#img-givre').src = portraits[SNOWMAN.id].full;
  $('#img-duo').src = portraits[cfg.p1 === 'amara' ? 'lina' : 'amara'].full;
  refreshModes(); refreshAudioBtns(); refreshRecord();
  toMenuScene();
  cameraTarget(0); curPos.copy(camPos); curLook.copy(camLook);
  show('menu');
  loop();
}, 30);
