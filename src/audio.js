// Sons fabriqués en direct (aucun fichier audio) + petite musique de fond.
let ctx = null, master = null, musicGain = null, musicTimer = null;
const MUSIC_VOL = 0.09;
export const audio = { sound: localStorage.getItem('ppn-sound') !== 'off', music: localStorage.getItem('ppn-music') !== 'off' };

function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = audio.music ? MUSIC_VOL : 0;
    // filtre : enlève les aigus qui piquent les oreilles
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1800; soft.Q.value = 0.5;
    musicGain.connect(soft); soft.connect(master);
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
  } else if (name === 'shield') {
    [1318, 1568, 2093].forEach((f, i) => tone(f, t + i * 0.05, 0.4, 'sine', 0.18));
  } else if (name === 'gift') {
    [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.07, 0.3, 'triangle', 0.22));
  } else if (name === 'giftDrop') {
    [1568, 1318].forEach((f, i) => tone(f, t + i * 0.12, 0.35, 'sine', 0.12));
  } else if (name === 'combo') {
    tone(660, t, 0.15, 'square', 0.08, 990); tone(990, t + 0.1, 0.25, 'triangle', 0.22, 1320);
  } else if (name === 'freeze') {
    const n = noise(0.6), f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 3000;
    n.connect(f); env(f, t, 0.02, 0.25, 0.6); n.start(t);
    [2093, 2637, 3136].forEach((fq, i) => tone(fq, t + i * 0.06, 0.5, 'sine', 0.08));
  } else if (name === 'slowmo') {
    tone(300, t, 1.2, 'sine', 0.25, 90);
    const n = noise(1.2), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1200, t); f.frequency.exponentialRampToValueAtTime(200, t + 1.1);
    n.connect(f); env(f, t, 0.1, 0.2, 1.2); n.start(t);
  } else if (name === 'click') {
    tone(800, t, 0.05, 'sine', 0.15);
  }
}

// Musique de fond : 4 petits morceaux originaux qui s'enchaînent, avec variations (jamais deux fois pareil de suite).
// Notes en MIDI (60 = do), 0 = silence, '-' = note tenue.
const TUNES = [
  { name: 'valse', step: 0.24, wave: 'sine', len: 0.7,
    mel: '76 - 79 | 81 - 79 | 76 - 74 | 72 - - | 74 - 76 | 77 - 76 | 74 - 71 | 72 - - | 79 - 81 | 83 - 81 | 79 - 76 | 77 - 79 | 76 - 74 | 72 - 74 | 76 - 74 | 72 - 0',
    bass: [48, 0, 55, 53, 0, 57, 43, 0, 55, 48, 0, 52, 41, 0, 48, 43, 0, 55, 48, 0, 55, 48, 0, 0] },
  { name: 'marche', step: 0.2, wave: 'triangle', len: 0.35,
    mel: '67 67 71 74 | 72 - 71 - | 69 71 72 69 | 67 - 0 0 | 71 71 74 79 | 78 - 76 - | 74 76 78 74 | 79 - 0 0 | 76 76 74 72 | 71 - 72 - | 74 72 71 69 | 67 - - 0',
    bass: [43, 50, 43, 50, 48, 52, 50, 54, 43, 50, 47, 50, 48, 50, 43, 0] },
  { name: 'flocons', step: 0.26, wave: 'sine', len: 0.9,
    mel: '69 72 76 72 | 74 77 81 77 | 76 - 72 - | 71 - - 0 | 69 72 76 79 | 77 76 74 72 | 71 72 74 71 | 69 - - 0',
    bass: [45, 0, 52, 0, 50, 0, 53, 0, 48, 0, 52, 0, 52, 0, 56, 0, 45, 0, 52, 0, 41, 0, 50, 0, 52, 0, 47, 0, 45, 0, 0, 0] },
  { name: 'grelots', step: 0.17, wave: 'square', len: 0.22,
    mel: '72 74 76 72 | 77 - 76 - | 74 76 77 74 | 79 - 0 0 | 81 79 77 76 | 74 76 77 79 | 76 - 74 - | 72 - 0 0 | 72 72 79 79 | 81 81 79 - | 77 77 76 76 | 74 74 72 -',
    bass: [48, 55, 48, 55, 53, 60, 55, 59, 53, 57, 50, 55, 48, 55, 48, 0] },
];
const parse = (m) => m.replace(/\|/g, ' ').trim().split(/\s+/).map((x) => (x === '-' ? -1 : +x));
for (const tu of TUNES) tu.notes = parse(tu.mel);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);

function note(freq, t, dur, wave, peak) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = wave === 'square' ? 'triangle' : wave; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(musicGain); o.start(t); o.stop(t + dur + 0.05);
}
// note de boîte à musique : son rond, une petite harmonie très discrète
function box(freq, t, dur, peak) { note(freq, t, dur, 'sine', peak); note(freq * 2, t, dur * 0.4, 'sine', peak * 0.08); }
function bell(freq, t) { note(freq, t, 1.4, 'sine', 0.1); note(freq * 2.01, t, 0.4, 'sine', 0.02); }

let tuneIdx = Math.floor(Math.random() * TUNES.length), pass = 0, pos = 0, nextAt = 0, lastTune = -1;
function pickNext() {
  pass++;
  if (pass >= 2) { pass = 0; let n; do n = Math.floor(Math.random() * TUNES.length); while (n === tuneIdx && TUNES.length > 1); lastTune = tuneIdx; tuneIdx = n; }
  pos = 0;
}
function startMusic() {
  if (musicTimer || !ctx) return;
  nextAt = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!audio.music || ctx.state !== 'running') { nextAt = ctx.currentTime + 0.1; return; }
    while (nextAt < ctx.currentTime + 0.3) {
      const tu = TUNES[tuneIdx], n = tu.notes[pos], t = nextAt;
      // tout est joué une octave plus bas qu'écrit (plus doux) ; variation : 2e passage avec une harmonie grave
      const DOWN = -12;
      if (n > 0) {
        let held = 1; while (tu.notes[pos + held] === -1) held++;
        const dur = Math.max(tu.len, held * tu.step * 0.95);
        box(hz(n + DOWN), t, dur, 0.4);
        if (pass === 1 && pos % 4 === 0) note(hz(n + DOWN - 5), t, dur, 'sine', 0.15);
      }
      const b = tu.bass[pos % tu.bass.length];
      if (b) note(hz(b), t, tu.step * 1.8, 'sine', 0.32);
      if (pos === 0 && pass === 0) bell(hz(72), t);
      nextAt += tu.step; pos++;
      if (pos >= tu.notes.length) { pickNext(); nextAt += tu.step * 3; }
    }
  }, 100);
}
export function setSound(v) { audio.sound = v; localStorage.setItem('ppn-sound', v ? 'on' : 'off'); }
export function setMusic(v) { audio.music = v; localStorage.setItem('ppn-music', v ? 'on' : 'off'); if (musicGain) musicGain.gain.value = v ? MUSIC_VOL : 0; }
