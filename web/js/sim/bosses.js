// Boss behaviour: walk up, telegraph, attack, and after a few attacks get
// tired - which is when they take double damage.
import { BOSSES, DIFFS } from './data.js';
import { angDiff, turnTo, dist2, lerp, clamp, TAU } from './util.js';

export function spawnBoss(g, id) {
  const B = BOSSES[id], w = g.world, hp = B.hp * g.diff.hp * (g.players.length > 1 ? 1.5 : 1);
  const p = w.torus ? { x: -w.major, z: 0 } : { x: 0, z: 14 };
  return { id, kind: 'boss', B, x: p.x, z: p.z, y: w.height(p.x, p.z) + (B.fly || 0), a: Math.PI, r: B.r, h: B.h, hp, hpMax: hp, phase: 0, state: 'idle', t: 1.6, introT: 1.5, n: 0, ai: 0, hitT: 0, anim: 'idle', animT: 0, deadT: 0, under: false, speed: 0, jumpY: 0 };
}

export function stepBoss(g, b, dt) {
  const B = b.B, w = g.world; b.hitT = Math.max(0, b.hitT - dt); b.animT += dt; b.introT = Math.max(0, b.introT - dt);
  const ground = () => w.height(b.x, b.z) + (B.fly || 0);
  if (b.dead) { b.anim = 'dead'; b.y = lerp(b.y, w.height(b.x, b.z), dt * 2); return; }
  const ph = Math.min(B.phases.length - 1, Math.floor((1 - b.hp / b.hpMax) * B.phases.length));
  if (ph > b.phase) { b.phase = ph; b.stagger = false; end(g, b); b.state = 'idle'; b.t = 1.6; anim(b, 'roar'); g.emit('bossphase', { b }); g.hazards.push(ring(g, b, 12)); }
  if (b.stagger && b.state !== 'act') { b.stagger = false; tired(g, b, 3); }
  const p = g.nearestPlayer(b) || { x: 0, z: 0, y: 0, r: 1, fake: true }, ang = Math.atan2(p.x - b.x, p.z - b.z), d = dist2(b, p), sp = g.diff.spd * (1 + b.phase * 0.12);
  b.t -= dt; b.speed = 0;
  if (b.state === 'tired') { if (b.t <= 0) { b.state = 'idle'; b.t = 0.8; anim(b, 'idle'); } } else if (b.state === 'idle') {
    b.a = turnTo(b.a, ang, dt * 2.6); if (d > b.r + 3) { const v = B.spd * sp; b.x += Math.sin(b.a) * v * dt; b.z += Math.cos(b.a) * v * dt; b.speed = v; }
    if (b.t <= 0 && !p.fake) { const list = B.phases[b.phase]; b.atk = list[b.ai++ % list.length]; b.state = 'tele'; b.t = TELE[b.atk] / Math.sqrt(sp); b.aim = ang; anim(b, 'tele'); g.emit('bosstele', { b, atk: b.atk }); }
  } else if (b.state === 'tele') {
    if (b.atk !== 'charge' || b.t > 0.35) { b.a = turnTo(b.a, ang, dt * 4); b.aim = b.a; }
    if (b.t <= 0) { b.state = 'act'; b.t = 0; b.at = 0; b.k = 0; anim(b, b.atk); ATK[b.atk].start?.(g, b, p); g.emit('bossatk', { b, atk: b.atk }); }
  } else if (b.state === 'act') {
    b.at += dt;
    if (ATK[b.atk].step(g, b, p, dt, sp)) { end(g, b); b.n++; if (b.stagger || b.n >= 3) { b.n = 0; b.stagger = false; tired(g, b, 3.6); } else { b.state = 'idle'; b.t = 1.25 / sp; anim(b, 'idle'); } }
  }
  w.clamp(b, b.r * 0.6);
  b.y = lerp(b.y, ground() + b.jumpY, b.jumpY ? 1 : Math.min(1, dt * 6));
  // touching a boss hurts a bit, and pushes you out
  for (const q of g.players) if (!q.npc && !q.dead && !b.under) { const e = dist2(q, b), rr = b.r + q.r * 0.8; if (e < rr && e > 1e-3 && q.y < b.y + b.h * 0.8) { q.x = b.x + ((q.x - b.x) / e) * rr; q.z = b.z + ((q.z - b.z) / e) * rr; w.clamp(q, q.r); if (b.state === 'act' && ['charge', 'whirl', 'zap'].includes(b.atk)) g.hurtPlayer(q, B.dmg, b, 14); } }
}
const anim = (b, a) => { b.anim = a; b.animT = 0; };
const tired = (g, b, t) => { b.state = 'tired'; b.t = t; anim(b, 'tired'); g.emit('bosstired', { b }); };
const end = (g, b) => { b.under = false; b.jumpY = 0; b.breath = 0; };
const ring = (g, b, max) => ({ kind: 'ring', x: b.x, y: g.world.height(b.x, b.z), z: b.z, r: b.r, speed: 11 * g.diff.spd, max: max || 22, dmg: b.B.dmg * 0.8, t: 0 });
const circle = (g, x, z, r, delay, dmg, skin, then) => { const p = { x, z }; g.world.clamp(p, 0.5); g.hazards.push({ kind: 'circle', id: g.nid++, x: p.x, z: p.z, y: g.world.height(p.x, p.z), r, delay, dmg, skin, t: 0, then }); };

const TELE = { slam: 0.7, volley: 0.6, rain: 0.8, charge: 0.95, spiral: 0.8, zap: 0.7, summon: 0.8, breath: 0.9, whirl: 0.9, burrow: 0.7, puddles: 0.7 };

const ATK = {
  // leap onto the player and send out a shock wave
  slam: {
    start(g, b, p) { b.sx = b.x; b.sz = b.z; const d = Math.max(0.1, dist2(b, p)), k = Math.min(1, 16 / d); b.tx = b.x + (p.x - b.x) * k; b.tz = b.z + (p.z - b.z) * k; circle(g, b.tx, b.tz, b.r + 1.2, 0.95, b.B.dmg * 1.2, null, () => g.hazards.push(ring(g, b))); },
    step(g, b) { const t = Math.min(1, b.at / 0.95); b.x = lerp(b.sx, b.tx, t); b.z = lerp(b.sz, b.tz, t); b.jumpY = Math.sin(t * Math.PI) * 8 + 0.01; return b.at > 1.3 ? ((b.jumpY = 0), true) : t >= 1 ? ((b.jumpY = 0), false) : false; },
  },
  volley: {
    step(g, b, p, dt, sp) { b.a = turnTo(b.a, Math.atan2(p.x - b.x, p.z - b.z), dt * 3); const n = 3 + b.phase; if (b.at > b.k * 0.42 + 0.1) { const fan = 1 + (b.k % 2 ? 2 : 0) + b.phase * 2; for (let i = 0; i < fan; i++) g.shoot(b, b.a + (i - (fan - 1) / 2) * 0.24, 14 * sp, b.B.shot, b.B.dmg * 0.8, g.world.height(b.x, b.z) + 1.7, null, 0.75); b.k++; } return b.k >= n; },
  },
  rain: {
    step(g, b, p) { const n = 7 + b.phase * 4; while (b.k < n && b.at > b.k * 0.17) { const on = b.k % 3 === 0; const a = g.rnd() * TAU, d = on ? 0.5 : g.rnd.range(3, 11); circle(g, p.x + Math.sin(a) * d + (p.vx || 0) * 0.4, p.z + Math.cos(a) * d + (p.vz || 0) * 0.4, 2.3, 1.15, b.B.dmg, b.B.rain); b.k++; } return b.k >= n && b.at > n * 0.17 + 0.9; },
  },
  charge: {
    start(g, b) { b.dir = b.aim; b.a = b.aim; },
    step(g, b, p, dt, sp) { const v = 25 * Math.min(1.2, sp); b.x += Math.sin(b.dir) * v * dt; b.z += Math.cos(b.dir) * v * dt; b.speed = v; if (g.world.clamp(b, b.r * 0.6) && b.at > 0.2) { g.emit('bosscrash', { b }); b.n = 9; return true; } return b.at > 1.35; },
  },
  spiral: {
    step(g, b, p, dt, sp) { b.a += dt * 5; const T = 2.2 + b.phase * 0.5, arms = 2 + b.phase; while (b.k * 0.13 < b.at) { for (let i = 0; i < arms; i++) g.shoot(b, b.k * 0.29 + (i / arms) * TAU, 10 * sp, b.B.shot, b.B.dmg * 0.7, g.world.height(b.x, b.z) + 1.2, null, 0.6); b.k++; } return b.at > T; },
  },
  // three quick strikes from above, tracking the player
  zap: { step(g, b, p, dt) { b.x += (p.x - b.x) * dt * 0.9; b.z += (p.z - b.z) * dt * 0.9; if (b.k < 4 && b.at > b.k * 0.5) { circle(g, p.x, p.z, 2.7, 0.62, b.B.dmg, 'zap'); b.k++; } return b.at > 2.7; } },
  summon: { step(g, b) { if (b.k < 2 + b.phase && b.at > b.k * 0.4 && g.monsters.length < 6) { const a = g.rnd() * TAU; const m = g.spawnMonster(b.B.minion, b.x + Math.sin(a) * 5, b.z + Math.cos(a) * 5); g.emit('poof', { x: m.x, y: m.y + 1, z: m.z }); b.k++; } return b.at > 1.4; } },
  // a sweeping cone in front of the boss
  breath: {
    start(g, b) { b.base = b.aim; b.sweep = g.rnd() < 0.5 ? 1 : -1; },
    step(g, b, p, dt) { const T = 2.3, u = b.at / T; b.a = b.base + b.sweep * (-0.95 + 1.9 * u); b.breath = b.at > 0.15 ? 1 : 0; const len = 15 + b.phase; for (const q of g.players) if (!q.npc && !q.dead) { const d = dist2(b, q); if (d < b.r + len && Math.abs(angDiff(b.a, Math.atan2(q.x - b.x, q.z - b.z))) < 0.21 && q.y < b.y + 3.4) g.hurtPlayer(q, b.B.dmg, b, 10); } return b.at > T; },
  },
  // pull everybody in, then explode in a ring
  whirl: {
    step(g, b, p, dt) { b.a += dt * 11; for (const q of g.players) if (!q.npc && !q.dead) { const d = dist2(b, q); if (d > b.r + 1) { const f = 5.2 * g.diff.spd; q.x += ((b.x - q.x) / d) * f * dt; q.z += ((b.z - q.z) / d) * f * dt; } } if (b.at > 2.6) { g.hazards.push(ring(g, b, 18)); return true; } return false; },
  },
  burrow: {
    start(g, b) { b.under = true; g.emit('dig', { x: b.x, y: b.y, z: b.z }); },
    step(g, b, p, dt, sp) {
      const cyc = 1.55; if (b.at < b.k * cyc + 0.95) { b.under = true; b.jumpY = -7; const k = Math.min(1, dt * 3.2 * sp); b.x += (p.x - b.x) * k; b.z += (p.z - b.z) * k; b.marked = false; } else if (!b.marked) { b.marked = true; circle(g, b.x, b.z, b.r + 0.8, 0.5, b.B.dmg * 1.2, 'dig', () => { b.under = false; b.up = b.at; g.hazards.push(ring(g, b, 12)); }); }
      if (!b.under) b.jumpY = Math.max(0, Math.sin(clamp((b.at - b.up) / 0.7, 0, 1) * Math.PI) * 4);
      if (b.at > (b.k + 1) * cyc + 0.6) { b.k++; if (b.k >= 2) { b.jumpY = 0; return true; } b.at = b.k * cyc; g.emit('dig', { x: b.x, y: b.y, z: b.z }); } return false;
    },
  },
  puddles: { step(g, b, p) { while (b.k < 5 + b.phase && b.at > b.k * 0.2) { const a = g.rnd() * TAU, d = b.k ? g.rnd.range(3, 12) : 0, q = { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }; g.world.clamp(q, 1); g.hazards.push({ kind: 'puddle', id: g.nid++, x: q.x, z: q.z, y: g.world.height(q.x, q.z), r: 2.6, t: 0, dur: 6, dmg: b.B.dmg * 0.7, skin: b.id }); b.k++; } return b.at > 1.6; } },
};
