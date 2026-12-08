// Point d'entrée : écrans, commandes, caméra et boucle de jeu.
// Polices intégrées (aucune connexion à Google : mieux pour la vie privée des enfants et hors ligne)
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import * as THREE from 'three';
import { createWorld } from './world.js';
import { createGame } from './game.js';
import { KIDS, XMAS, SNOWMAN, ALL_IDS, TRAITS, buildCharacter, charInfo, animateCharacter } from './characters.js';
import { play, unlockAudio, audio, setSound, setMusic } from './audio.js';
import { t, lang, setLang, applyI18n } from './i18n.js';
import { net } from './net.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const native = !!window.Capacitor?.isNativePlatform?.();
const standalone = native || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const canFullscreen = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && !isIOS;
const isPC = matchMedia('(pointer: fine)').matches && !matchMedia('(pointer: coarse)').matches;
const lowPower = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.hardwareConcurrency || 8) <= 4;

const world = createWorld($('#scene'), lowPower);
const saved = JSON.parse(localStorage.getItem('ppn-cfg') || '{}');
const validId = (id, def) => (ALL_IDS.includes(id) ? id : def);
const cfg = { mode: 'ai', level: saved.level || 'facile', rounds: saved.rounds || 3, p1: validId(saved.p1, 'lina'), p2: validId(saved.p2, 'amara') };
const record = JSON.parse(localStorage.getItem('ppn-record') || '{"wins":0}');
let current = 'loading', prevScreen = 'menu', camMode = 'menu', focus = null, paused = false;
let slowT = 0, slowFocus = null, celebrate = null, confT = 0;
const portraits = {};
const name = (id) => charInfo(id, lang).name;

// ---------- portraits (rendus une fois au démarrage) ----------
function renderPortraits() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
  const sc = new THREE.Scene();
  sc.add(new THREE.HemisphereLight('#8fb0f0', '#f3d2c0', 1.1));
  const sun = new THREE.DirectionalLight('#ffbf80', 3); sun.position.set(-8, 7, 10); sc.add(sun);
  const rim = new THREE.DirectionalLight('#a9c6ff', 2.2); rim.position.set(7, 6, -9); sc.add(rim);
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 100);
  const box = new THREE.Box3(), size = new THREE.Vector3(), mid = new THREE.Vector3();
  for (const id of [...ALL_IDS, SNOWMAN.id]) {
    const c = buildCharacter(id); sc.add(c);
    c.rotation.y = 0.25; c.updateMatrixWorld(true);
    const hy = c.userData.headY;
    // tête
    r.setSize(160, 160); cam.aspect = 1; cam.fov = 22; cam.updateProjectionMatrix();
    cam.position.set(0, hy + 0.05, 5.2); cam.lookAt(0, hy, 0);
    r.render(sc, cam); const head = r.domElement.toDataURL('image/png');
    // en pied, cadré sur la boîte englobante
    box.setFromObject(c); box.getSize(size); box.getCenter(mid);
    const w = 240, h = 300; r.setSize(w, h); cam.aspect = w / h; cam.fov = 27; cam.updateProjectionMatrix();
    const fitH = size.y * 1.08 / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
    const fitW = Math.max(size.x, size.z * 0.6) * 1.08 / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect);
    const d = Math.max(fitH, fitW) + size.z / 2;
    cam.position.set(mid.x, mid.y + size.y * 0.04, mid.z + d); cam.lookAt(mid.x, mid.y, mid.z);
    r.render(sc, cam); const full = r.domElement.toDataURL('image/png');
    portraits[id] = { head, full };
    sc.remove(c);
  }
  r.dispose(); r.forceContextLoss?.();
}

// ---------- écrans ----------
const OVERLAYS = ['pause', 'quit'];
function show(scr) {
  if (scr === 'back') scr = prevScreen;
  else if (scr === 'help' || scr === 'ios') prevScreen = current;
  current = scr;
  for (const s of $$('.screen')) s.classList.toggle('show', s.id === scr || (OVERLAYS.includes(scr) && s.id === 'hud'));
  document.body.classList.toggle('playing', scr === 'hud');
  if (['menu', 'modes', 'select', 'help', 'ios'].includes(scr) && camMode !== 'menu' && game.state !== 'play' && game.state !== 'paused') toMenuScene();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  unlockAudio(); play('click');
  const go = b.dataset.go;
  if (go) { if (go === 'menu' || go === 'modes') { leaveOnline(); paused = false; celebrate = null; game.stop(); toMenuScene(); } show(go); }
});
function toMenuScene() { game.showcase([cfg.p1, SNOWMAN.id]); camMode = 'menu'; }

// boutons du menu
const sndBtn = $('#btn-sound'), musBtn = $('#btn-music');
const refreshAudioBtns = () => { sndBtn.classList.toggle('muted', !audio.sound); musBtn.classList.toggle('muted', !audio.music); };
sndBtn.onclick = () => { setSound(!audio.sound); refreshAudioBtns(); };
musBtn.onclick = () => { setMusic(!audio.music); refreshAudioBtns(); };
const fsBtn = $('#btn-fullscreen');
if (standalone) fsBtn.style.display = 'none';
else if (!canFullscreen) fsBtn.dataset.i18n = 'install';
fsBtn.onclick = () => {
  if (!canFullscreen) { show('ios'); return; }
  const d = document.documentElement;
  const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
  try { const p = fsEl ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' }); p?.catch?.(() => show('ios')); } catch (e) { show('ios'); }
  try { screen.orientation?.lock?.('landscape').catch(() => {}); } catch (e) { /* rien */ }
};
$('#btn-lang').onclick = () => { setLang(lang === 'fr' ? 'en' : 'fr'); refreshTexts(); };

function refreshModes() {
  for (const b of $$('[data-level]')) b.classList.toggle('on', b.dataset.level === cfg.level);
  for (const b of $$('[data-rounds]')) b.classList.toggle('on', +b.dataset.rounds === cfg.rounds);
  $('#level-hint').textContent = t('hint_' + cfg.level);
  localStorage.setItem('ppn-cfg', JSON.stringify(cfg));
}
for (const b of $$('[data-level]')) b.onclick = () => { cfg.level = b.dataset.level; refreshModes(); };
for (const b of $$('[data-rounds]')) b.onclick = () => { cfg.rounds = +b.dataset.rounds; refreshModes(); };
for (const b of $$('[data-mode]')) b.onclick = () => { cfg.mode = b.dataset.mode; pickStep = 1; selected = cfg.p1; buildRoster(); show('select'); };

// ---------- choix du personnage ----------
let pickStep = 1, selected = cfg.p1;
const STAR = '<span class="star"><svg viewBox="0 0 24 24"><path d="M12 2l3 7 7 .6-5.3 4.7 1.6 7.2L12 17.8 5.7 21.5l1.6-7.2L2 9.6 9 9z"/></svg></span>';
function buildRoster() {
  $('#select-title').textContent = cfg.mode === 'duo' ? t('pickP', pickStep) : t('pick');
  $('#btn-pick').disabled = false;
  for (const [grid, list, star] of [[$('#grid-kids'), KIDS, false], [$('#grid-xmas'), XMAS, true]]) {
    grid.innerHTML = '';
    for (const k of list) {
      const b = document.createElement('button'); b.className = 'chip'; b.dataset.id = k.id;
      const taken = cfg.mode === 'duo' && pickStep === 2 && k.id === cfg.p1;
      b.classList.toggle('taken', taken); b.classList.toggle('on', k.id === selected);
      b.innerHTML = `${star ? STAR : ''}<img alt="" src="${portraits[k.id].head}"><span>${name(k.id)}</span>`;
      b.onclick = () => { if (taken) return; selected = k.id; buildRoster(); };
      grid.appendChild(b);
    }
  }
  const info = charInfo(selected, lang), tr = TRAITS[selected];
  $('#hero-img').src = portraits[selected].full;
  hero3d.show(selected);
  $('#hero-name').textContent = info.name;
  $('.hero-card').style.setProperty('--team', info.team);
  $('#hero-traits').innerHTML = tr
    ? `<div class="pw"><b>${t('power')} :</b> ${tr.power[lang]}</div><div class="wk"><b>${t('weak')} :</b> ${tr.weak[lang]}</div>`
    : `<div>${t('balanced')}</div>`;
}
// Perso choisi en 3D : il saute de joie (petit rendu à part, seulement sur l'écran de choix)
const hero3d = (() => {
  const canvas = $('#hero-3d');
  let r = null, sc = null, cam = null, char = null, id = null, t = 0, st = null, failed = false;
  function init() {
    try {
      r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
      r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
      sc = new THREE.Scene();
      sc.add(new THREE.HemisphereLight('#8fb0f0', '#f3d2c0', 1.1));
      const sun = new THREE.DirectionalLight('#ffbf80', 3); sun.position.set(-8, 7, 10); sc.add(sun);
      const rim = new THREE.DirectionalLight('#a9c6ff', 2.2); rim.position.set(7, 6, -9); sc.add(rim);
      cam = new THREE.PerspectiveCamera(26, 1, 0.1, 100);
      document.body.classList.add('hero3d');
    } catch (e) { failed = true; }
  }
  function frame() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (canvas.width !== Math.round(w * r.getPixelRatio()) || canvas.height !== Math.round(h * r.getPixelRatio())) r.setSize(w, h, false);
    const box = new THREE.Box3().setFromObject(char), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const H = size.y * 1.32; // place pour le saut
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const d = Math.max(H / (2 * tan), (size.x * 1.25) / (2 * tan * cam.aspect)) + size.z / 2;
    cam.position.set(mid.x, mid.y + size.y * 0.2, mid.z + d); cam.lookAt(mid.x, mid.y + size.y * 0.2, mid.z);
    return true;
  }
  return {
    show(newId) {
      if (failed) return; if (!r) init(); if (failed) return;
      if (newId === id && char) return;
      if (char) sc.remove(char);
      id = newId; char = buildCharacter(id); char.rotation.y = 0.35; sc.add(char); char.updateMatrixWorld(true);
      st = { hidden: false, ammo: 0, aiming: false, throwT: 0, hitT: 0, cheer: true, phase: 0 }; t = 0;
      frame();
    },
    update(dt) {
      if (failed || !r || !char) return;
      t += dt;
      frame();
      const jump = Math.abs(Math.sin(t * 4.2));
      char.position.y = jump * 0.45;
      char.scale.set(1 + (1 - jump) * 0.04, 1 - (1 - jump) * 0.05, 1);
      animateCharacter(char, st, t, dt);
      r.render(sc, cam);
    },
  };
})();
$('#btn-pick').onclick = () => {
  if (online()) { onlPicked(selected); return; }
  if (pickStep === 1) {
    cfg.p1 = selected;
    if (cfg.mode === 'duo') { pickStep = 2; selected = cfg.p2 !== cfg.p1 ? cfg.p2 : ALL_IDS.find((x) => x !== cfg.p1); buildRoster(); return; }
  } else cfg.p2 = selected;
  startMatch();
};

// ---------- partie ----------
const heart = (full, color) => `<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z" fill="${full ? color : 'none'}" stroke="${full ? 'rgba(0,0,0,.25)' : '#B7C4DE'}" stroke-width="${full ? 1.2 : 2.2}"/></svg>`;
const shieldIcon = '<svg class="shield" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/></svg>';
const ICONS = {
  triple: '<svg viewBox="0 0 24 24"><circle cx="6" cy="14" r="4"/><circle cx="12" cy="8" r="4"/><circle cx="18" cy="14" r="4"/></svg>',
  ice: '<svg viewBox="0 0 24 24"><path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-4.5-9.5-9A5 5 0 0 1 12 6a5 5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z"/></svg>',
  combo: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  empty: '<svg viewBox="0 0 24 24"><path d="M4 10h16v10H4zM3 6h18v4H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 14h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
let hintTimer = 0, lastHud = '';
const p2id = () => (cfg.mode === 'ai' ? SNOWMAN.id : cfg.p2);

// ---------- guide animé (au premier match, et depuis « Comment jouer ») ----------
const TUTO_DUR = [0, 3.4, 3.4, 4];
let tutoStep = 1, tutoFrom = 'menu', tutoStart = 0, tutoPrev = 0;
function openTuto(from) {
  tutoFrom = from; camMode = 'game';
  game.showcase([cfg.p1, from === 'first' ? p2id() : SNOWMAN.id]);
  show('tuto'); setTutoStep(1);
}
function setTutoStep(n) {
  tutoStep = n; tutoStart = performance.now(); tutoPrev = 0;
  const el = $('#tuto');
  el.className = 'screen show'; void el.offsetWidth; el.className = `screen show s${n}${isPC ? ' pc' : ''}`;
  $('#tuto-text').innerHTML = t(n === 1 ? (isPC ? 't1pc' : 't1') : n === 2 ? (isPC ? 't2pc' : 't2') : 't3');
  $$('.tuto-dots i').forEach((d, i) => d.classList.toggle('on', i === n - 1));
  const last = n === 3;
  $('#tuto-next').textContent = last ? (tutoFrom === 'first' ? t('go') : t('understood')) : t('next');
  $('#tuto-skip').textContent = last && tutoFrom === 'menu' ? t('allRules') : t('skip');
  $('#tuto-skip').style.visibility = last && tutoFrom === 'first' ? 'hidden' : 'visible';
}
function endTuto() {
  localStorage.setItem('ppn-tuto', '1');
  const p = game.players[0]; if (p) Object.assign(p.st, { aiming: false, hidden: false });
  if (tutoFrom === 'first') startMatch(); else { toMenuScene(); show('menu'); }
}
$('#btn-howto').onclick = () => openTuto('menu');
$('#tuto-next').onclick = () => (tutoStep < 3 ? setTutoStep(tutoStep + 1) : endTuto());
$('#tuto-skip').onclick = () => {
  if (tutoStep === 3 && tutoFrom === 'menu') { localStorage.setItem('ppn-tuto', '1'); toMenuScene(); prevScreen = 'menu'; show('help'); prevScreen = 'menu'; }
  else endTuto();
};
// Le personnage 3D fait le même geste que la main du guide.
function driveTuto() {
  const p = game.players[0]; if (!p) return;
  const ph = ((performance.now() - tutoStart) / 1000 / TUTO_DUR[tutoStep]) % 1;
  const st = p.st;
  if (tutoStep === 1) { st.hidden = false; st.aiming = ph > 0.16 && ph < 0.57; if (tutoPrev < 0.57 && ph >= 0.57) st.throwT = 0.25; }
  else if (tutoStep === 2) { st.aiming = false; st.hidden = ph > 0.3 && ph < 0.76; }
  else { st.hidden = false; st.aiming = ph > 0.12 && ph < 0.41; if (tutoPrev < 0.41 && ph >= 0.41) st.throwT = 0.25; }
  st.throwT = Math.max(0, st.throwT - 1 / 60);
  tutoPrev = ph;
}

function startMatch() {
  const net2 = online();
  if (!net2 && !localStorage.getItem('ppn-tuto')) { openTuto('first'); return; }
  if (!net2) localStorage.setItem('ppn-cfg', JSON.stringify(cfg));
  const ids = net2 ? [onl.p1, onl.p2] : [cfg.p1, p2id()];
  paused = false; slowT = 0; celebrate = null; lastHud = ''; focus = null;
  game.start({ mode: cfg.mode, level: cfg.level, rounds: cfg.rounds, p1: ids[0], p2: ids[1] });
  onl.inMatch = net2; onl.snapT = 0; fwdLast = null;
  camMode = 'game';
  for (const [i, sel, id] of [[0, '#p1card', ids[0]], [1, '#p2card', ids[1]]]) {
    const card = $(sel), info = charInfo(id, lang);
    card.querySelector('.avatar').src = portraits[id].head;
    card.querySelector('.pname').textContent = (net2 && onl.names[i]) || info.name;
    card.style.setProperty('--team', info.team);
    card.querySelector('.pop').classList.remove('show');
  }
  $('#ctrl1').style.display = cfg.mode === 'guest' ? 'none' : 'flex';
  $('#ctrl2').style.display = cfg.mode === 'duo' || cfg.mode === 'guest' ? 'flex' : 'none';
  $('#btn-pause').style.display = net2 ? 'none' : '';
  for (const w of $$('.emote-wrap')) w.classList.remove('open');
  $('#ctrl1 .emote-wrap').style.display = cfg.mode === 'duo' ? 'none' : '';
  $('#ctrl2 .emote-wrap').style.display = cfg.mode === 'guest' ? '' : 'none';
  for (const b of Object.values(bubbles)) { b.t = 0; b.el.classList.remove('show'); }
  $('#hint').classList.remove('gone'); hintTimer = 6;
  $('#hint').textContent = t({ duo: 'hintDuo', online: 'hintHost', guest: 'hintGuest' }[cfg.mode] || 'hint');
  show('hud');
}
function openOverlay(o) {
  if (!online() && game.state === 'play' || game.state === 'countdown' || game.state === 'paused') { game.setPaused(true); paused = true; }
  show(o);
}
function resume() { paused = false; game.setPaused(false); show('hud'); }
function quitToMenu() { leaveOnline(); paused = false; slowT = 0; game.stop(); toMenuScene(); show('menu'); }
$('#btn-pause').onclick = () => openOverlay('pause');
$('#btn-quit-x').onclick = () => openOverlay('quit');
$('#btn-resume').onclick = resume;
$('#btn-restart').onclick = () => startMatch();
$('#btn-quit').onclick = () => show('quit');
$('#btn-quit-no').onclick = resume;
$('#btn-quit-yes').onclick = quitToMenu;
$('#btn-again').onclick = () => (online() ? onlAgain() : startMatch());

function banner(html, ms) {
  const b = $('#banner'); b.innerHTML = html; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  clearTimeout(banner.t); if (ms) banner.t = setTimeout(() => b.classList.remove('show'), ms);
}
function pop(p, html, kind) {
  const el = $(p.side < 0 ? '#p1card .pop' : '#p2card .pop');
  el.className = 'pop ' + (kind || ''); el.innerHTML = html; void el.offsetWidth; el.classList.add('show');
  clearTimeout(el.t); el.t = setTimeout(() => el.classList.remove('show'), 1900);
}

// En ligne : l'hôte transmet à l'invité les effets et les événements de la partie.
const online = () => cfg.mode === 'online' || cfg.mode === 'guest';
const isHost = () => cfg.mode === 'online' && net.role === 'host';
const enc = (a) => (a && a.obj && a.side ? { side: a.side } : a && a.isVector3 ? { v: [a.x, a.y, a.z] } : Array.isArray(a) ? a.map(enc) : a);
const dec = (a) => (a && a.side ? game.players.find((p) => p.side === a.side) : a && a.v ? new THREE.Vector3(...a.v) : Array.isArray(a) ? a.map(dec) : a);
const netWorld = Object.create(world);
netWorld.burst = (pos, n, power, colors) => { world.burst(pos, n, power, colors); if (isHost()) net.send({ t: 'fx', k: 'b', a: [[pos.x, pos.y, pos.z], n, power, colors] }); };
netWorld.confetti = (pos, n, spread) => { world.confetti(pos, n, spread); if (isHost()) net.send({ t: 'fx', k: 'c', a: [[pos.x, pos.y, pos.z], n, spread] }); };
let fwdLast = null;
const FORWARD = ['sound', 'round', 'countdown', 'sudden', 'shield', 'gift', 'combo', 'freeze', 'slowmo', 'winningHit', 'roundEnd', 'matchEnd'];
function withForward(h) {
  for (const k of FORWARD) {
    const f = h[k];
    h[k] = (...a) => {
      if (isHost() && !(k === 'countdown' && a[0] === fwdLast)) { net.send({ t: 'ev', n: k, a: enc(a) }); if (k === 'countdown') fwdLast = a[0]; }
      return f(...a);
    };
  }
  return h;
}
const handlers = {
  lang: () => lang,
  sound: play,
  round(n) { banner(t('round', n), 1100); },
  countdown(txt) { if (txt) { if (txt !== banner.last) banner(txt, 0); } else $('#banner').classList.remove('show'); banner.last = txt; },
  sudden() { banner(`${t('sudden')} !<small>${t('suddenSub')}</small>`, 1800); },
  shield(p) { pop(p, `${shieldIcon} ${t('shieldUp')}`, 'gold'); },
  gift(p, type) { pop(p, `${ICONS[type]} ${t('g_' + type)}`, type); },
  combo(p, n, reward) { pop(p, `${ICONS.combo} ${t('combo', n)}<small>${t('r_' + reward)}</small>`, 'combo'); },
  freeze(p) { pop(p, `${ICONS.ice} ${t('frozen')}`, 'ice'); },
  slowmo(p) { if (slowT <= 0) { slowT = 1.5; slowFocus = p.obj.position.clone(); play('slowmo'); } },
  winningHit(p, pos) { slowFocus = pos.clone(); slowT = Math.max(slowT, 0.9); },
  roundEnd(w) { banner(w ? t('roundFor', dispName(w)) : t('tie'), 2000); },
  matchEnd(w, players, wins) {
    $('#banner').classList.remove('show');
    focus = w; camMode = 'end'; slowT = 0;
    const human = players[0], solo = cfg.mode === 'ai', net2 = online();
    const mine = net2 ? players.find((p) => p.side === mySide()) : null;
    const lost = solo ? w.isAI : net2 ? w !== mine : false;
    celebrate = lost ? null : w;
    $('#end-ribbon').textContent = lost ? t('almost') : t('victory');
    $('#end-title').textContent = net2 ? (lost ? t('friendWins', dispName(w)) : t('youWin')) : lost ? t('aiWins') : t('wins', w.info.name);
    $('#end').classList.toggle('online', net2);
    $('#btn-again').disabled = false;
    $('#end-a1').src = portraits[players[0].id].head; $('#end-a2').src = portraits[players[1].id].head;
    $('#end-score').textContent = `${wins[0]} – ${wins[1]}`;
    const who = solo ? human : mine || w;
    const lvl = { facile: t('easy'), moyen: t('medium'), costaud: t('hard') }[cfg.level];
    $('#end-sub').textContent = solo ? (lost ? t('tryAgain') : t('bravo', lvl)) : t('statsOf', dispName(who));
    $('#end-stats').innerHTML = [[who.stats.thrown, t('thrown')], [who.stats.hits, t('hits')], [who.stats.dodges, t('dodges')], [who.stats.bestCombo, t('bestCombo')]]
      .map(([v, l]) => `<div><b>${v}</b><span>${l}</span></div>`).join('');
    if (solo && !lost) { record.wins++; localStorage.setItem('ppn-record', JSON.stringify(record)); refreshRecord(); }
    setTimeout(() => show('end'), 900);
  },
  hud(h) {
    const [a, b] = h.players;
    const key = [a.st.lives, b.st.lives, a.st.shield, b.st.shield, a.st.ammo, b.st.ammo, a.st.bonus, b.st.bonus, a.st.frozen > 0, b.st.frozen > 0, h.wins.join(), Math.ceil(h.timer), h.round, h.sudden, a.st.hidden, b.st.hidden, a.aim?.power?.toFixed(2), b.aim?.power?.toFixed(2), lang].join('|');
    if (key === lastHud) return; lastHud = key;
    const need = Math.ceil(h.rounds / 2);
    for (const [card, p, w] of [[$('#p1card'), a, h.wins[0]], [$('#p2card'), b, h.wins[1]]]) {
      const max = Math.max(p.tr.lives, p.st.lives);
      card.querySelector('.hearts').innerHTML = Array.from({ length: max }, (_, i) => heart(i < p.st.lives, p.info.team)).join('') + shieldIcon.repeat(Math.max(0, p.st.shield));
      card.querySelector('.wins').textContent = w;
      const bon = card.querySelector('.pbonus');
      const txt = p.st.frozen > 0 ? `${ICONS.ice} ${t('frozen')}` : p.st.bonus ? `${ICONS[p.st.bonus]} ${t('next_' + p.st.bonus)}` : '';
      bon.innerHTML = txt; bon.className = 'pbonus' + (txt ? ' show ' + (p.st.frozen > 0 ? 'ice' : p.st.bonus) : '');
    }
    $('#round-label').textContent = t('round', h.round);
    const clock = $('.clock'); clock.classList.toggle('sudden', h.sudden);
    $('#clock').textContent = h.sudden ? t('sudden') : `${Math.floor(Math.ceil(h.timer) / 60)}:${String(Math.ceil(h.timer) % 60).padStart(2, '0')}`;
    const ws = Math.abs(h.wind);
    $('#wind').textContent = ws < 0.25 ? t('noWind') : t('wind', t(ws < 0.7 ? 'light' : ws < 1.1 ? 'mid' : 'strong'), t(h.wind > 0 ? 'toRight' : 'toLeft'));
    for (const [ctrl, p] of [[$('#ctrl1'), a], [$('#ctrl2'), b]]) {
      ctrl.querySelector('.ammo').innerHTML = Array.from({ length: p.tr.maxAmmo }, (_, i) => `<i class="${i < p.st.ammo ? 'full' : ''}${p.st.bonus === 'ice' && i === p.st.ammo - 1 ? ' ice' : ''}"></i>`).join('');
      ctrl.querySelector('.power i').style.width = `${Math.round((p.aim?.power ?? 0) * 100)}%`;
      ctrl.querySelector('.hide-btn').classList.toggle('on', p.st.hidden);
      ctrl.querySelector('.hide-btn').classList.toggle('frozen', p.st.frozen > 0);
    }
  },
};

const game = window.__game = createGame(netWorld, withForward(handlers));

// ---------- jeu à deux en ligne (code à 4 chiffres) ----------
const onl = { names: ['', ''], otherName: '', p1: null, p2: null, mine: null, other: null, code: '', typed: '', snapT: 0, inMatch: false, phase: 'home', retry: null, timer: 0 };
const mySide = () => (cfg.mode === 'guest' ? 1 : -1);
// prénom du joueur (en ligne) : lettres seulement, 12 au plus
const cleanName = (s) => String(s || '').normalize('NFC').replace(/[^\p{L}\p{M} '-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12);
const myName = () => cleanName(localStorage.getItem('ppn-name'));
const dispName = (p) => (online() && onl.names[p.side < 0 ? 0 : 1]) || p.info.name;
const nameInput = $('#onl-name');
nameInput.value = myName();
nameInput.addEventListener('input', () => { const c = cleanName(nameInput.value); if (c !== nameInput.value.trim()) nameInput.value = c; localStorage.setItem('ppn-name', c); });
nameInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') nameInput.blur(); });
const onlScreen = $('#online');
function onlStep(phase, msg, retry) {
  onl.phase = phase;
  onlScreen.dataset.step = phase === 'picking' ? 'wait' : phase;
  onlScreen.classList.toggle('picking', phase === 'picking');
  onlScreen.classList.remove('connecting');
  if (phase === 'msg') { $('#onl-msg').textContent = msg; onl.retry = retry || null; $('#onl-retry').style.display = retry ? '' : 'none'; }
  if (phase === 'join') drawCode();
  $('#onl-wait-txt').textContent = t(phase === 'picking' ? 'friendPicks' : 'waitFriend');
  if (current !== 'online') show('online');
}
function leaveOnline() {
  clearTimeout(onl.timer);
  if (net.ws || net.role) net.leave();
  onl.inMatch = false; onl.code = '';
  if (online()) cfg.mode = 'duo';
}
async function connect() {
  onlScreen.classList.add('connecting');
  try { await net.open(); return true; } catch (e) { return false; } finally { onlScreen.classList.remove('connecting'); }
}
async function createRoom() {
  if (!(await connect())) return onlStep('msg', t('noNet'), createRoom);
  net.send({ t: 'create' });
}
async function joinRoom() {
  if (onl.typed.length < 4) { badCode(''); return; }
  if (!(await connect())) return onlStep('msg', t('noNet'), () => onlStep('join'));
  net.send({ t: 'join', code: onl.typed });
}
// L'hôte part envoyer le code (WhatsApp…) : si le téléphone coupe la connexion, on la reprend au retour avec le même code.
function rejoinWait() {
  clearTimeout(onl.timer);
  if (onl.phase !== 'wait' || current !== 'online' || !onl.code) return;
  if (document.hidden) { onl.timer = setTimeout(rejoinWait, 1000); return; }
  net.open().then(() => net.send({ t: 'create', code: onl.code })).catch(() => { onl.timer = setTimeout(rejoinWait, 2500); });
}
function peerGone(txt) {
  const was = current;
  leaveOnline();
  paused = false; slowT = 0; celebrate = null; game.stop(); toMenuScene();
  if (was !== 'menu' && was !== 'modes') onlStep('msg', txt, null);
}
function goPick() { pickStep = 1; selected = cfg.p1; onl.mine = null; onl.other = null; buildRoster(); show('select'); }
function onlPicked(id) {
  cfg.p1 = id; localStorage.setItem('ppn-cfg', JSON.stringify({ ...cfg, mode: 'ai' }));
  onl.mine = id; net.send({ t: 'pick', id, name: myName() });
  if (isHost()) maybeStart(); else onlStep('picking');
}
function maybeStart() {
  if (!onl.mine || !onl.other) { onlStep('picking'); return; }
  onl.p1 = onl.mine; onl.p2 = onl.other; onl.names = [myName(), onl.otherName];
  net.send({ t: 'start', p1: onl.p1, p2: onl.p2, n1: onl.names[0], n2: onl.names[1], rounds: cfg.rounds });
  startMatch();
}
function onlAgain() {
  $('#btn-again').disabled = true;
  if (isHost()) maybeStart(); else net.send({ t: 'again' });
}
net.onmsg = (m) => {
  switch (m.t) {
    case 'created':
      net.role = 'host'; net.code = onl.code = m.code;
      $('#onl-code').textContent = m.code;
      if (onl.phase !== 'wait' || current !== 'online') onlStep('wait');
      break;
    case 'joined': net.role = 'guest'; net.code = m.code; cfg.mode = 'guest'; play('go'); goPick(); break;
    case 'peer': cfg.mode = 'online'; clearTimeout(onl.timer); play('go'); goPick(); break;
    case 'error':
      if (m.e === 'nocode' || m.e === 'full') { net.leave(); badCode(t(m.e === 'full' ? 'fullCode' : 'badCode')); }
      else onlStep('msg', t('busy'), () => onlStep('home'));
      break;
    case 'pick': if (ALL_IDS.includes(m.id)) { onl.other = m.id; onl.otherName = cleanName(m.name); if (isHost() && onl.mine && current === 'online') maybeStart(); } break;
    case 'start':
      if (cfg.mode !== 'guest' || !ALL_IDS.includes(m.p1) || !ALL_IDS.includes(m.p2)) break;
      onl.p1 = m.p1; onl.p2 = m.p2; onl.names = [cleanName(m.n1), cleanName(m.n2)]; cfg.rounds = [1, 3, 5].includes(m.rounds) ? m.rounds : 3;
      startMatch(); break;
    case 'again': if (isHost() && current === 'end') maybeStart(); break;
    case 'snap': if (cfg.mode === 'guest' && onl.inMatch && m.s) game.applySnapshot(m.s); break;
    case 'ev': if (cfg.mode === 'guest' && onl.inMatch && FORWARD.includes(m.n)) handlers[m.n](...dec(m.a || [])); break;
    case 'fx':
      if (cfg.mode !== 'guest' || !onl.inMatch || !Array.isArray(m.a)) break;
      if (m.k === 'b') world.burst(new THREE.Vector3(...m.a[0]), m.a[1], m.a[2], m.a[3]);
      else world.confetti(new THREE.Vector3(...m.a[0]), m.a[1], m.a[2]);
      break;
    case 'in':
      if (!isHost() || !onl.inMatch) break;
      if (m.a === 'aim') game.remoteAim(1, m.on);
      else if (m.a === 'throw' && Array.isArray(m.v)) game.remoteThrow(1, m.v[0], m.v[1]);
      else if (m.a === 'hide') game.setHidden(1, !!m.on);
      break;
    case 'emote':
      if (online() && onl.inMatch && EMOTES[m.k] && performance.now() - emoteIn > 800) { emoteIn = performance.now(); showEmote(mySide() < 0 ? 1 : -1, m.k); }
      break;
    case 'emo':
      if (online() && current === 'end' && EMO[m.e] && performance.now() - emoIn > 300) { emoIn = performance.now(); flyEmo(m.e, false); }
      break;
    case 'bye':
      if (m.why === 'expired' && onl.phase === 'wait') { leaveOnline(); onlStep('msg', t('badCode'), createRoom); }
      else peerGone(t('friendLeft'));
      break;
  }
};
net.onclose = () => {
  if (onl.phase === 'wait' && current === 'online' && onl.code) { rejoinWait(); return; }
  peerGone(t('lostNet'));
};
// emojis en fin de partie (liste fixe : pas de texte libre entre joueurs)
const EMO = ['👏', '😂', '😮', '😭', '🔥', '❤️'];
let emoOut = 0, emoIn = 0;
$('#emo-bar').innerHTML = EMO.map((e, i) => `<button class="emo" data-e="${i}">${e}</button>`).join('');
for (const b of $$('#emo-bar .emo')) b.onclick = () => {
  if (performance.now() - emoOut < 450) return;
  emoOut = performance.now(); const i = +b.dataset.e;
  flyEmo(i, true); net.send({ t: 'emo', e: i });
};
function flyEmo(i, mine) {
  const el = document.createElement('div');
  el.className = 'fly ' + (mine ? 'me' : 'friend');
  el.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 80)}px`);
  el.innerHTML = `<span>${EMO[i]}</span><small></small>`;
  const other = mySide() < 0 ? 1 : 0;
  el.querySelector('small').textContent = mine ? t('you') : onl.names[other] || charInfo(other ? onl.p2 : onl.p1, lang).name;
  $('#emo-fly').appendChild(el);
  if (!mine) play('click');
  setTimeout(() => el.parentNode && el.parentNode.removeChild(el), 2300);
}
// réactions pendant la partie : 4 bulles au-dessus de la tête de son personnage
const EMOTES = { laugh: { e: '😂', cheer: true }, cry: { e: '😭' }, angry: { e: '😡' }, gg: { e: '👍', cheer: true } };
let emoteOut = 0, emoteIn = 0;
const bubbles = { '-1': { el: $('#bubble-1'), t: 0 }, 1: { el: $('#bubble2'), t: 0 } };
function showEmote(side, k) {
  const b = bubbles[side], em = EMOTES[k]; if (!b || !em) return;
  b.el.innerHTML = `<span class="e">${em.e}</span><span>${t('e_' + k)}</span>`;
  b.el.classList.remove('show'); void b.el.offsetWidth; b.el.classList.add('show'); b.t = 2.2;
  if (!online() || isHost()) game.emote(side, em.cheer);
  play('click');
}
for (const w of $$('.emote-wrap')) {
  const menu = w.querySelector('.emote-menu');
  menu.innerHTML = Object.entries(EMOTES).map(([k, v]) => `<button class="emote-pick" data-k="${k}" aria-label="${k}">${v.e}</button>`).join('');
  w.querySelector('.emote-btn').addEventListener('pointerdown', (e) => { e.stopPropagation(); w.classList.toggle('open'); });
  for (const b of menu.querySelectorAll('.emote-pick')) b.addEventListener('pointerdown', (e) => {
    e.stopPropagation(); w.classList.remove('open');
    if (performance.now() - emoteOut < 2500) return;
    emoteOut = performance.now();
    showEmote(mySide(), b.dataset.k);
    if (online()) net.send({ t: 'emote', k: b.dataset.k });
  });
}
function updateBubbles(dt) {
  for (const [side, b] of Object.entries(bubbles)) {
    if (b.t <= 0) continue;
    b.t -= dt;
    const p = game.players.find((q) => q.side === +side);
    if (b.t <= 0 || !p || current !== 'hud') { b.t = 0; b.el.classList.remove('show'); continue; }
    const v = p.obj.position.clone(); v.y += (p.obj.userData.headY || 1.6) + 0.75; v.project(world.camera);
    b.el.style.left = `${((v.x + 1) / 2) * innerWidth}px`; b.el.style.top = `${((1 - v.y) / 2) * innerHeight}px`;
  }
}
// saisie du code
function drawCode() {
  $$('#onl-boxes i').forEach((b, i) => { b.textContent = onl.typed[i] || ''; b.classList.toggle('cur', i === onl.typed.length); });
}
function badCode(txt) {
  if (onl.phase !== 'join') onlStep('join');
  $('#onl-err').textContent = txt;
  const bx = $('#onl-boxes'); bx.classList.remove('shake'); void bx.offsetWidth; bx.classList.add('shake');
}
function typeKey(k) {
  $('#onl-err').textContent = '';
  if (k === 'del') onl.typed = onl.typed.slice(0, -1);
  else if (onl.typed.length < 4) onl.typed += k;
  drawCode();
  if (onl.typed.length === 4 && k !== 'del') joinRoom();
}
for (const b of $$('#online .key')) b.onclick = () => typeKey(b.dataset.k);
$('#btn-online').onclick = () => { leaveOnline(); onlStep('home'); };
$('#onl-create').onclick = createRoom;
$('#onl-join').onclick = () => { onl.typed = ''; $('#onl-err').textContent = ''; onlStep('join'); };
$('#onl-go').onclick = joinRoom;
$('#onl-back').onclick = () => { const was = onl.phase; leaveOnline(); if (was === 'home') show('modes'); else onlStep('home'); };
$('#onl-msg-back').onclick = () => { leaveOnline(); onlStep('home'); };
$('#onl-retry').onclick = () => onl.retry?.();
$('#onl-share').onclick = async () => {
  const url = `https://pifpaf.lesrey.ch/?code=${onl.code}`, text = t('shareText', onl.code);
  try { if (navigator.share) { await navigator.share({ title: 'Pif Paf Neige', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch (e) { /* rien */ }
  const sp = $('#onl-share span'); sp.textContent = t('copied'); setTimeout(() => { sp.textContent = t('sendCode'); }, 1800);
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && onl.phase === 'wait' && current === 'online' && !net.ws) rejoinWait(); });
addEventListener('keydown', (e) => {
  if (current !== 'online' || onl.phase !== 'join') return;
  if (/^\d$/.test(e.key)) typeKey(e.key);
  else if (e.key === 'Backspace') typeKey('del');
  else if (e.key === 'Enter') joinRoom();
});

function refreshRecord() { $('#record').textContent = record.wins ? t('winsAi', record.wins) : t('ready'); }
function refreshTexts() {
  applyI18n(); refreshModes(); refreshRecord(); lastHud = '';
  if (current === 'select') buildRoster();
}

// ---------- commandes tactiles / souris ----------
const touches = new Map();
const touch = $('#touch');
touch.addEventListener('pointerdown', (e) => {
  unlockAudio();
  const side = cfg.mode === 'duo' ? (e.clientX < innerWidth / 2 ? -1 : 1) : mySide();
  if ([...touches.values()].some((tt) => tt.side === side)) return;
  if (!game.aimStart(side)) return;
  if (cfg.mode === 'guest') net.send({ t: 'in', a: 'aim', on: 1 });
  touches.set(e.pointerId, { side, x: e.clientX, y: e.clientY, aiming: true });
  touch.setPointerCapture?.(e.pointerId);
  if (hintTimer > 0) hintTimer = Math.min(hintTimer, 1.5);
});
touch.addEventListener('pointermove', (e) => {
  const tt = touches.get(e.pointerId); if (!tt) return;
  // après s'être caché (doigt toujours posé) : on reprend la visée depuis la position actuelle
  if (!tt.aiming) { if (!game.aimStart(tt.side)) return; tt.aiming = true; tt.x = e.clientX; tt.y = e.clientY; if (cfg.mode === 'guest') net.send({ t: 'in', a: 'aim', on: 1 }); }
  if (!game.aimMove(tt.side, e.clientX - tt.x, e.clientY - tt.y, 30 / innerHeight)) tt.aiming = false;
});
const endTouch = (e) => {
  const tt = touches.get(e.pointerId); if (!tt) return;
  touches.delete(e.pointerId);
  const v = game.aimEnd(tt.side);
  if (cfg.mode === 'guest') net.send(v ? { t: 'in', a: 'throw', v: [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000] } : { t: 'in', a: 'aim', on: 0 });
};
touch.addEventListener('pointerup', endTouch);
touch.addEventListener('pointercancel', (e) => { const tt = touches.get(e.pointerId); if (tt) { touches.delete(e.pointerId); game.aimCancel(tt.side); if (cfg.mode === 'guest') net.send({ t: 'in', a: 'aim', on: 0 }); } });
// se cacher (en ligne, l'invité prévient aussi l'hôte)
function hideInput(side, v) {
  const ok = game.setHidden(side, v);
  if (cfg.mode === 'guest' && side === 1 && (ok || !v)) net.send({ t: 'in', a: 'hide', on: v ? 1 : 0 });
}
// Bouton « Se cacher » : il doit marcher même quand l'autre doigt vise ou vient de lancer.
// Sur téléphone on écoute les événements « touch » (pas annulés par les gestes à deux doigts d'iOS).
for (const b of $$('.hide-btn')) {
  const side = +b.dataset.side;
  const on = (e) => { if (e.cancelable) e.preventDefault(); unlockAudio(); hideInput(side, true); };
  const off = (e) => { if (e.targetTouches && e.targetTouches.length) return; hideInput(side, false); };
  b.addEventListener('touchstart', on, { passive: false });
  b.addEventListener('touchend', off); b.addEventListener('touchcancel', off);
  b.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') on(e); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, (e) => { if (e.pointerType !== 'touch') off(e); });
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}
// Pendant la partie : pas de zoom ni de geste système à deux doigts (sinon iOS annule les appuis).
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => e.preventDefault());
document.addEventListener('touchmove', (e) => { if (document.body.classList.contains('playing')) e.preventDefault(); }, { passive: false });
// Clavier : Espace ou S = se cacher (joueur 1), flèche du bas = se cacher (joueur 2), Échap = pause.
const HIDE1 = (e) => e.code === 'Space' || e.key === 's' || e.key === 'S';
addEventListener('keydown', (e) => {
  if (current === 'hud' && (HIDE1(e) || e.key === 'ArrowDown')) e.preventDefault(); // l'espace ne doit pas cliquer un bouton
  if (e.repeat) return;
  if (current === 'hud' && HIDE1(e)) hideInput(mySide(), true);
  if (current === 'hud' && e.key === 'ArrowDown' && cfg.mode === 'duo') game.setHidden(1, true);
  if (current === 'tuto' && e.key === 'Enter') { e.preventDefault(); $('#tuto-next').click(); }
  if (e.key === 'Escape') { if (current === 'hud') openOverlay(online() ? 'quit' : 'pause'); else if (current === 'pause' || current === 'quit') resume(); }
});
addEventListener('keyup', (e) => {
  if (current === 'hud' && HIDE1(e)) e.preventDefault();
  if (HIDE1(e) && current === 'hud') hideInput(mySide(), false);
  if (e.key === 'ArrowDown') game.setHidden(1, false);
});
const autoPause = () => { if (!online() && current === 'hud' && (game.state === 'play' || game.state === 'countdown')) openOverlay('pause'); };
addEventListener('blur', autoPause);
document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause(); });

// ---------- caméra ----------
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), curPos = new THREE.Vector3(0, 3, 14), curLook = new THREE.Vector3(0, 2, 0);
let curFov = 34;
function cameraTarget(time) {
  const cam = world.camera, aspect = cam.aspect, halfW = 7.6;
  if (slowT > 0 && slowFocus && camMode === 'game') {
    cam.fov = 28; camPos.set(slowFocus.x * 0.75, 2.6, 8.5); camLook.set(slowFocus.x * 0.9, 2.1, 0);
  } else if (camMode === 'game') {
    const fov = 34, d = Math.max(10.5, halfW / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect));
    cam.fov = fov; camPos.set(0, 2.2 + d * 0.02, d); camLook.set(0, 2.0, 0);
  } else if (camMode === 'end' && focus) {
    cam.fov = 30; const x = focus.obj.position.x;
    camPos.set(x + 2.6, 2.5, 7.2); camLook.set(x + 2.6, 1.9, 0);
  } else {
    cam.fov = 32;
    camPos.set(-1.4 + Math.sin(time * 0.15) * 0.5, 2.7, 9.5); camLook.set(-8.2, 2.1, -1.5);
  }
}

// ---------- boucle ----------
function resize() { world.resize(innerWidth, innerHeight); }
addEventListener('resize', resize);
const clock = new THREE.Clock();
let time = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const scale = slowT > 0 ? 0.2 : 1;
  if (slowT > 0) slowT -= dt;
  const gdt = dt * scale; time += gdt;
  let shake = 0;
  if (!paused) shake = game.update(gdt, time) || 0;
  if (onl.inMatch && isHost()) { onl.snapT -= dt; if (onl.snapT <= 0) { onl.snapT = 0.05; net.send({ t: 'snap', s: game.snapshot() }); } }
  world.update(gdt, time);
  if (current === 'tuto') driveTuto();
  if (current === 'select') hero3d.update(dt);
  updateBubbles(dt);
  if (hintTimer > 0) { hintTimer -= dt; if (hintTimer <= 0) $('#hint').classList.add('gone'); }
  if (celebrate && (current === 'end' || camMode === 'end')) {
    confT -= dt;
    if (confT <= 0) { confT = 0.45; world.confetti(new THREE.Vector3(celebrate.obj.position.x + (Math.random() - 0.5) * 3, 4.5, -0.5), 18, 0.6); }
  }
  cameraTarget(time);
  const k = Math.min(1, dt * (slowT > 0 ? 5 : 3));
  curPos.lerp(camPos, k); curLook.lerp(camLook, k);
  const cam = world.camera;
  curFov += (cam.fov - curFov) * k; cam.fov = curFov;
  cam.position.copy(curPos);
  if (shake > 0) cam.position.add(new THREE.Vector3((Math.random() - 0.5) * shake * 0.5, (Math.random() - 0.5) * shake * 0.5, 0));
  cam.lookAt(curLook); cam.updateProjectionMatrix();
  world.renderer.render(world.scene, cam);
  requestAnimationFrame(loop);
}

// ---------- démarrage ----------
applyI18n();
resize();
setTimeout(() => {
  renderPortraits();
  $('#img-givre').src = portraits[SNOWMAN.id].full;
  $('#img-duo').src = portraits['pere-noel'].full;
  refreshModes(); refreshAudioBtns(); refreshRecord();
  toMenuScene();
  cameraTarget(0); curPos.copy(camPos); curLook.copy(camLook); curFov = world.camera.fov;
  show('menu');
  // lien reçu d'un ami : pifpaf.lesrey.ch/?code=1234
  const code = new URLSearchParams(location.search).get('code');
  if (code && /^\d{4}$/.test(code)) { history.replaceState(null, '', location.pathname); onl.typed = code; onlStep('join'); if (myName()) joinRoom(); else nameInput.focus(); }
  loop();
}, 30);

// Hors ligne + mises à jour : petit service worker (seulement en https).
if (!native && 'serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
