// Film sequences: the opening, the introduction of every world, boss
// entrances and the ending. A film is a list of shots; a shot moves the
// camera, directs the actors and shows a subtitle (an i18n key).
import { lerp } from '../sim/util.js';

const ease = (u) => u * u * (3 - 2 * u);
export class Film {
  constructor(stage, shots, onSay, onEnd) { this.stage = stage; this.shots = shots; this.onSay = onSay; this.onEnd = onEnd; this.i = -1; this.next(); }
  next() { this.i++; const s = this.shots[this.i]; this.t = 0; if (!s) { this.done = true; this.onSay(null); this.onEnd(); return; } this.onSay(s.say, s.who); s.start?.(); }
  update(dt) {
    if (this.done) return; const s = this.shots[this.i]; this.t += dt; const u = Math.min(1, this.t / s.dur), k = s.linear ? u : ease(u), st = this.stage, w = st.game.world; s.act?.(this.t, dt); st.moveActors(dt);
    const o = s.on ? s.on() : { x: 0, y: 0, z: 0 }, mix = (a, b) => a.map((v, i) => lerp(v, (b || a)[i], k)), c = mix(s.from, s.to), l = mix(s.look, s.look2), y0 = s.on ? 0 : 0; const pos = [o.x + c[0], o.y + c[1] + y0, o.z + c[2]]; pos[1] = Math.max(pos[1], w.height(pos[0], pos[2]) + 0.9); st.shot(st.cams[0], pos, [o.x + l[0], o.y + l[1], o.z + l[2]], s.fov || 42); if (u >= 1) this.next();
  }
  skip() { if (this.done) return; this.done = true; this.onSay(null); this.onEnd(); }
}

// opening film, played on a world without monsters
export function openingFilm(st) {
  const h = (x, z) => st.game.world.height(x, z), a = {}; const at = (n) => () => ({ x: a[n].x, y: h(a[n].x, a[n].z), z: a[n].z });
  a.meg = st.addActor('meg', 0, 0, 0.5); a.bob = st.addActor('bob', 5, 5.5, -2.4); a.bob.yo = -3; a.boss = st.addActor('lavaum', -8, 30, 2.9); a.boss.group.visible = false; a.duo = st.addActor('duo', 0, 0, 0.2); a.duo.group.visible = false; const fx = st.fx;
  return [
    { dur: 5.5, from: [38, 24, -46], to: [16, 9, -20], look: [0, 4, 0], say: 'film.o1', fov: 50 },
    { dur: 5, from: [4, 2.2, 8], to: [5.5, 2.6, 6], look: [0, 1.7, 0.6], on: at('meg'), say: 'film.o2', act: (t) => { a.meg.st.ko = t < 2.8; a.meg.yo = t < 2.8 ? -0.35 : 0; a.meg.st.chomp = t > 3 && t < 4.4 ? 0.3 : 0; } },
    { dur: 5, from: [-3.4, 2.2, -2.5], to: [-2.6, 1.6, -4.2], look: [0, 1.1, 0], on: at('bob'), say: 'film.o3', start: () => { a.dug = false; }, act: (t, dt) => { if (t < 1 && Math.random() < dt * 40) fx.burst(a.bob.x, h(a.bob.x, a.bob.z) + 0.2, a.bob.z, { n: 3, v: 5, c: ['#8a5a34', '#6b4526'], size: 0.4, up: 4 }); if (t > 1 && !a.dug) { a.dug = true; st.event({ t: 'dig', x: a.bob.x, y: h(a.bob.x, a.bob.z), z: a.bob.z }); } const u = Math.min(1, Math.max(0, (t - 1) / 0.5)); a.bob.yo = lerp(-3, 0, u) + Math.sin(u * Math.PI) * 2; a.bob.st.ground = u >= 1; a.bob.st.hurt = t > 2.4 && t < 3.4; } },
    { dur: 6, from: [3, 3.2, -15], to: [-3, 2.2, -13], look: [0, 6.8, 0], on: at('boss'), say: 'film.o4', start: () => { a.boss.group.visible = true; a.boss.st.anim = 'idle'; fx.shake = 0.8; }, act: (t, dt) => { if (t > 1.6 && a.boss.st.anim !== 'roar') { a.boss.st.anim = 'roar'; a.boss.st.animT = 0; fx.shake = 1.2; } if (Math.random() < dt * 20) fx.burst(a.boss.x + (Math.random() - 0.5) * 7, 2 + Math.random() * 7, a.boss.z + (Math.random() - 0.5) * 6, { n: 2, v: 2, c: '#ff8a2f', size: 0.5, spr: 0, add: true, g: -4, life: 1.2, hdr: 1.6 }); } },
    { dur: 5.5, from: [5.2, 2.4, 7.5], to: [-3.6, 2.8, 8], look: [0, 2.6, 0], on: at('duo'), say: 'film.o5', start: () => { a.meg.group.visible = a.bob.group.visible = a.boss.group.visible = false; a.duo.group.visible = true; a.duo.x = 0; a.duo.z = 0; a.duo.v = 1; a.duo.bob.setTool('hammer'); }, act: (t) => { a.duo.st.laugh = t > 2.4 && t < 4.8; if (t > 2.4 && !a.l) { a.l = 1; st.say?.('laugh'); fx.laugh(a.duo.x, h(a.duo.x, a.duo.z), a.duo.z); } } },
  ];
}
export function levelFilm(st, no) { // a short flight over the level
  const g = st.game, s = g.world.start, y = g.world.height(s.x, s.z), R = g.world.R, w = g.world.torus ? 0.8 : 1; return [{ dur: 3.6, from: [s.x + R * 0.75 * w, y + 24, s.z - R * 0.6 * w], to: [s.x + 7, y + 4.5, s.z + 9], look: [s.x, y + 3, s.z], look2: [s.x, y + 2, s.z], fov: 50, say: (no - 1) % 5 === 0 ? 'story.' + g.world.id : null }];
}
export function bossFilm(st) {
  const b = st.game.boss, v = st.views.get(b), W = st.game.world, h = v.rig.height, f = [Math.sin(b.a), Math.cos(b.a)], y = W.height(b.x, b.z), r = [f[1], -f[0]], P = (d, s, u) => [f[0] * d + r[0] * s, u, f[1] * d + r[1] * s]; const on = () => ({ x: b.x, y, z: b.z }); const an = (n) => { b.anim = n; b.animT = 0; };
  return [
    { dur: 2.4, from: P(9, 7, 1.2), to: P(12, 3, 1.6), look: [0, h * 0.3, 0], look2: [0, h * 0.75, 0], on, start: () => { an('idle'); st.bossName?.(b.id); }, act: (t, dt) => { b.animT += dt; } },
    { dur: 3.4, from: P(13, -4, h * 0.55), to: P(17, -1, h * 0.5), look: [0, h * 0.55, 0], on, say: 'boss.' + b.id + '.say', start: () => { an('roar'); st.fx.shake = 1.1; st.say?.('roar'); }, act: (t, dt) => { b.animT += dt; if (t > 1.7 && b.anim === 'roar') an('idle'); }, },
  ];
}
export function endingFilm(st) {
  const h = (x, z) => st.game.world.height(x, z), a = {}, fx = st.fx, M = st.game.world.major || 0; a.duo = st.addActor('duo', M, 0, 0.3); a.duo.bob.setTool('spatula'); a.m = [-3, 3, -5, 5].map((x, i) => { const m = st.addActor('mini', M + x, -2 - (i % 2) * 2, 0.2); m.st.dance = true; return m; }); a.r = ['chompo', 'hugbot'].map((k, i) => st.addActor(k, M + (i ? 7 : -7), -1.5, 0)); a.d = ['lavaum'].map((k) => { const v = st.addActor(k, M + 1, -13, 0.1); v.st.anim = 'idle'; return v; }); const on = () => ({ x: M, y: h(M, 0), z: 0 }); const party = (t, dt) => { if (Math.random() < dt * 5) fx.sparkle(M + (Math.random() - 0.5) * 16, h(M, 0) + 5 + Math.random() * 5, (Math.random() - 0.5) * 12, ['#ffe23f', '#ff6fb0', '#59e0ff', '#7ae04b'][Math.floor(Math.random() * 4)], 26, 9); };
  return [{ dur: 6, from: [26, 18, 30], to: [9, 5, 17], look: [0, 3, 0], on, say: 'film.e1', act: party }, { dur: 6, from: [-7, 3, 15], to: [-2, 4, 14], look: [0, 6, -8], look2: [1, 7, -13], on, say: 'film.e2', act: party }, { dur: 7, from: [5, 2.6, 9], to: [-5, 3, 9], look: [0, 2.4, 0], on, say: 'film.e3', act: (t, dt) => { party(t, dt); a.duo.st.laugh = t > 2 && t < 5.5; if (t > 2 && !a.l) { a.l = 1; st.say?.('laugh'); fx.laugh(M, h(M, 0), 0); } } }];
}
