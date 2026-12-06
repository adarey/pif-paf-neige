// Sons fabriqués en direct (aucun fichier audio) + petite musique de fond.
let ctx = null, master = null, musicGain = null, musicTimer = null;
export const audio = { sound: localStorage.getItem('ppn-sound') !== 'off', music: localStorage.getItem('ppn-music') !== 'off' };

function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = audio.music ? 0.12 : 0; musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function unlockAudio() { ensure(); startMusic(); }

function noise(dur) {
  const b = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = b; return s;
}
function env(node, t, a, peak, dur) {
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  node.connect(g); g.connect(master); return g;
}
function tone(freq, t, dur, type = 'sine', peak = 0.3, slide) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  env(o, t, 0.01, peak, dur); o.start(t); o.stop(t + dur + 0.05);
}

export function play(name) {
  if (!audio.sound) return;
  ensure(); const t = ctx.currentTime;
  if (name === 'throw') {
    const n = noise(0.25), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2500, t + 0.2);
    n.connect(f); env(f, t, 0.03, 0.35, 0.25); n.start(t);
  } else if (name === 'hit') {
    const n = noise(0.35), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    n.connect(f); env(f, t, 0.005, 0.9, 0.3); n.start(t);
    tone(220, t, 0.25, 'triangle', 0.4, 90);
    tone(880, t + 0.08, 0.12, 'square', 0.06, 1300);
  } else if (name === 'splat') {
    const n = noise(0.2), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
    n.connect(f); env(f, t, 0.005, 0.45, 0.18); n.start(t);
  } else if (name === 'reload') {
    tone(1200, t, 0.06, 'sine', 0.08, 1600);
  } else if (name === 'tick') {
    tone(660, t, 0.12, 'triangle', 0.25);
  } else if (name === 'go') {
    tone(990, t, 0.3, 'triangle', 0.3);
  } else if (name === 'roundWin') {
    [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.1, 0.25, 'triangle', 0.25));
  } else if (name === 'tie') {
    tone(440, t, 0.3, 'triangle', 0.2, 330);
  } else if (name === 'victory') {
    [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, t + i * 0.12, 0.3, 'triangle', 0.25));
  } else if (name === 'click') {
    tone(800, t, 0.05, 'sine', 0.15);
  }
}

// Mélodie de boîte à musique en boucle, très douce.
const MELODY = [659, 784, 880, 784, 659, 587, 523, 587, 659, 659, 587, 523, 494, 523, 587, 0];
const BASS = [131, 131, 175, 175, 196, 196, 131, 131];
function startMusic() {
  if (musicTimer || !ctx) return;
  let step = 0;
  musicTimer = setInterval(() => {
    if (!audio.music || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.05, f = MELODY[step % MELODY.length];
    const o = ctx.createOscillator(), g = ctx.createGain();
    if (f) { o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + 0.7); }
    if (step % 2 === 0) { const b = ctx.createOscillator(), bg = ctx.createGain(); b.type = 'triangle'; b.frequency.value = BASS[(step / 2) % BASS.length]; bg.gain.setValueAtTime(0.0001, t); bg.gain.exponentialRampToValueAtTime(0.35, t + 0.02); bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); b.connect(bg); bg.connect(musicGain); b.start(t); b.stop(t + 0.6); }
    step++;
  }, 280);
}
export function setSound(v) { audio.sound = v; localStorage.setItem('ppn-sound', v ? 'on' : 'off'); }
export function setMusic(v) { audio.music = v; localStorage.setItem('ppn-music', v ? 'on' : 'off'); if (musicGain) musicGain.gain.value = v ? 0.12 : 0; }
