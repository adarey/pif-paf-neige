// Serveur de salons de Pif Paf Neige : relie deux joueurs grâce à un code à 4 chiffres.
// Il ne garde rien : il transmet seulement les messages entre l'hôte et son invité.
import { WebSocketServer } from 'ws';
import http from 'node:http';

const PORT = +process.env.PORT || 8787;
const CODE_TTL = 10 * 60 * 1000;       // un code non utilisé expire après 10 minutes
const MAX_ROOMS_PER_IP = 5, MAX_MSG = 8000, MAX_RATE = 80; // messages par seconde et par joueur
const rooms = new Map();               // code -> { host, guest, created }

const server = http.createServer((req, res) => {
  if (req.url === '/ws/sante') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ ok: true, salons: rooms.size })); return; }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG });

const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
function newCode() {
  for (let i = 0; i < 50; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if (!rooms.has(c)) return c; }
  return null;
}
function closeRoom(code, reason) {
  const r = rooms.get(code); if (!r) return;
  rooms.delete(code);
  for (const ws of [r.host, r.guest]) if (ws) { ws.room = null; send(ws, { t: 'bye', why: reason }); }
}

wss.on('connection', (ws, req) => {
  ws.ip = (req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
  ws.alive = true; ws.room = null; ws.count = 0; ws.tick = Date.now();
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (data) => {
    const now = Date.now();
    if (now - ws.tick > 1000) { ws.tick = now; ws.count = 0; }
    if (++ws.count > MAX_RATE) return;
    const raw = data.toString();
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'create') {
      if (ws.room) closeRoom(ws.room, 'left');
      const mine = [...rooms.values()].filter((r) => r.host?.ip === ws.ip).length;
      if (mine >= MAX_ROOMS_PER_IP) return send(ws, { t: 'error', e: 'busy' });
      // l'hôte qui revient (ex. après être allé envoyer le code) récupère son code s'il est libre
      const want = /^\d{4}$/.test(String(m.code || '')) && !rooms.has(String(m.code)) ? String(m.code) : null;
      const code = want || newCode(); if (!code) return send(ws, { t: 'error', e: 'busy' });
      rooms.set(code, { host: ws, guest: null, created: now });
      ws.room = code; ws.role = 'host';
      return send(ws, { t: 'created', code });
    }
    if (m.t === 'join') {
      const code = String(m.code || '').replace(/\D/g, '').slice(0, 4);
      const r = rooms.get(code);
      if (!r) return send(ws, { t: 'error', e: 'nocode' });
      if (r.guest) return send(ws, { t: 'error', e: 'full' });
      if (ws.room) closeRoom(ws.room, 'left');
      r.guest = ws; ws.room = code; ws.role = 'guest';
      send(ws, { t: 'joined', code }); send(r.host, { t: 'peer' });
      return;
    }
    if (m.t === 'leave') { if (ws.room) closeRoom(ws.room, 'left'); return; }
    // tout le reste est transmis à l'autre joueur
    const r = ws.room && rooms.get(ws.room); if (!r) return;
    send(ws === r.host ? r.guest : r.host, raw);
  });
  ws.on('close', () => { if (ws.room) closeRoom(ws.room, 'left'); });
});

// ménage : connexions mortes et codes expirés
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  const now = Date.now();
  for (const [code, r] of rooms) if (!r.guest && now - r.created > CODE_TTL) closeRoom(code, 'expired');
}, 15000);

server.listen(PORT, () => console.log(`Salons Pif Paf Neige sur le port ${PORT}`));
