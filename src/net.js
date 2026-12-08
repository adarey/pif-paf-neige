// Connexion au serveur de salons (jeu à deux en ligne).
const native = !!window.Capacitor?.isNativePlatform?.();
const local = /^(localhost|127\.|192\.168\.)/.test(location.hostname);
export const WS_URL = native ? 'wss://pifpaf.lesrey.ch/ws'
  : local ? `ws://${location.hostname}:8787/ws`
  : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

export const net = {
  ws: null, role: null, code: null, onmsg: null, onclose: null,
  open() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === 1) return resolve();
      const ws = new WebSocket(WS_URL); this.ws = ws;
      const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, 7000);
      ws.onopen = () => { clearTimeout(timer); resolve(); };
      ws.onerror = () => { clearTimeout(timer); reject(new Error('net')); };
      ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } this.onmsg?.(m); };
      ws.onclose = () => { if (this.ws === ws) { this.ws = null; const was = this.role; this.role = null; if (was) this.onclose?.(); } };
    });
  },
  send(m) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); },
  leave() { const ws = this.ws; this.role = null; this.code = null; if (ws) { try { ws.send('{"t":"leave"}'); } catch { /* rien */ } ws.close(); } this.ws = null; },
};
