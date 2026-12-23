// The connection to an online room. See docs/DESIGN.md for the messages.
export class Net {
  constructor(on) { this.on = on; this.open = false; this.queue = []; const u = new URL('ws', location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.search = u.hash = ''; const s = (this.sock = new WebSocket(u)); s.onopen = () => { this.open = true; this.queue.splice(0).forEach((m) => s.send(m)); }; s.onmessage = (e) => { if (!this.closed) { let m; try { m = JSON.parse(e.data); } catch { return; } on(m); } }; s.onclose = () => { if (!this.closed) { this.closed = true; on({ t: 'lost' }); } }; }
  send(t, o = {}) { const m = JSON.stringify({ t, ...o }); if (this.open) { if (this.sock.readyState === 1) this.sock.send(m); } else this.queue.push(m); }
  close() { this.closed = true; this.sock.close(); }
  // what the simulation calls
  hooks() { return { eat: (id) => this.send('eat', { food: id }), bonk: (id) => this.send('bonk', { id }), laugh: () => this.send('laugh'), finish: () => this.send('finish') }; }
  state(p) { const r = (v, k = 100) => Math.round(v * k) / k || 0; this.send('s', { s: [r(p.x), r(p.y), r(p.z), r(p.a, 1000), r(p.vx, 10), r(p.vz, 10), Math.round(p.prog) || 0, p.ti, p.lap, (p.swing > 0 ? 1 : 0) + (p.dashT > 0 || p.boost > 0.3 ? 2 : 0) + (p.stun > 0 ? 4 : 0) + p.tool * 8] }); }
}
export function applyState(p, s) {
  p.net = { x: s[0], y: s[1], z: s[2], a: s[3], vx: s[4], vz: s[5], prog: s[6], ti: s[7], lap: s[8] }; const f = s[9]; if (f & 1 && p.swing <= 0) { p.swing = p.swingLen = 0.36; } if (f & 2) p.dashT = 0.15; if (f & 4) p.stun = Math.max(p.stun, 0.2); if (p.tools.length) p.tool = (f >> 3) % p.tools.length;
}
