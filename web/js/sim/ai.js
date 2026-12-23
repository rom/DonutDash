// Plays the game by itself: demo mode, and the test that proves that every
// level can be won.
import { dist2, angDiff, clamp } from './util.js';
import { ROBOT_COST, TOOLS } from './data.js';

export function botInput(g, p) {
  const m = (p.ai = p.ai || { t: 0, stuck: 0, lx: p.x, lz: p.z, side: 1, tog: 0 });
  m.tog = !m.tog;
  const out = { mx: 0, mz: 0, steer: 0, brake: false, jump: false, dash: false, tool: false, laugh: false, next: false, prev: false };
  if (g.world.track) { const n = g.npcInput(p, 0); out.steer = n.steer; out.dash = n.dash || (m.tog && p.st > 70 && Math.abs(n.steer) < 0.25); const goo = g.goos.some((o) => { const d = dist2(o, p); return d < 5 && Math.abs(angDiff(p.a, Math.atan2(o.x - p.x, o.z - p.z))) < 0.5; }); out.jump = m.tog && goo; out.laugh = m.tog && p.laugh >= 100 && p.place > 1; return out; }
  if (p.dead) return out;
  let t = null, stop = 0; const near = (arr, f = () => true) => arr.reduce((b, o) => (f(o) && (!b || dist2(o, p) < dist2(b, p)) ? o : b), null);
  const mon = near(g.monsters), md = mon ? dist2(mon, p) : 1e9, b = g.boss && !g.boss.dead ? g.boss : null;
  const useTool = (kind) => { if (!p.tools.length) return; const best = p.tools.reduce((a, id) => { const T = TOOLS[id], v = (T.dmg * (T.vs[kind] || 1)) / T.time; return v > a.v ? { id, v } : a; }, { v: 0 }).id; if (p.tools[p.tool] !== best) out.next = m.tog; };
  if (p.parts >= ROBOT_COST && g.pad && g.robots.length < (g.goal === 'robots' ? 9 : 2)) { t = g.pad; stop = 0.5; } else if (g.goal === 'fight' && mon) { t = mon; stop = mon.r + 2; } else if (g.goal === 'smash') { t = near(g.props); stop = t ? t.r + 1.8 : 0; if (t) { useTool(t.kind); if (dist2(t, p) < t.r + 2.6) out.tool = true; } } else if (g.goal === 'robots') t = near(g.parts) || near(g.props); else if (g.goal === 'rescue') t = near(g.minis, (o) => !o.by);
  if (!t && b) {
    const d = dist2(b, p); useTool('');
    if (p.hp < p.hpMax * 0.45 && g.hearts.length) t = near(g.hearts); else if (b.state === 'tired' || (b.state !== 'act' && d < 13)) { t = b; stop = b.r + p.r + 0.6; } else if (d < b.r + 7) { t = { x: p.x * 2 - b.x + (p.z - b.z) * 0.8, z: p.z * 2 - b.z - (p.x - b.x) * 0.8 }; } else t = near(g.foods) || b;
    if (d < b.r + 3.2 && !b.under) out.tool = true;
  }
  if (!t) t = near(g.foods) || mon || { x: 0, z: 0 };
  if (mon && md < 3.6) out.tool = true; if (mon && md < 4.5 && !b && g.goal !== 'smash') { t = mon; stop = mon.r + 1.6; }
  let dx = t.x - p.x, dz = t.z - p.z; const d = Math.hypot(dx, dz) || 1;
  if (d > stop) { out.mx = dx / d; out.mz = dz / d; } else { out.mx = (dx / d) * 0.12; out.mz = (dz / d) * 0.12; }
  // dodge telegraphed impacts, shock waves, shots and breath
  for (const h of g.hazards) { const q = dist2(h, p); if (h.kind !== 'ring' && q < h.r + 1.8) { out.mx = (p.x - h.x) / (q || 1) || 1; out.mz = (p.z - h.z) / (q || 1); if (h.kind === 'circle' && h.delay - h.t < 0.3 && q < h.r) out.dash = m.tog; } if (h.kind === 'ring' && q - h.r < 3 && q > h.r) out.jump = m.tog && p.ground; }
  for (const s of g.shots) if (s.from === 'enemy') { const q = dist2(s, p); if (q < 5.5 && s.vx * (p.x - s.x) + s.vz * (p.z - s.z) > 0) { if (q < 3.4) out.tool = true; else { const k = Math.hypot(s.vx, s.vz); out.mx += (s.vz / k) * m.side; out.mz -= (s.vx / k) * m.side; } } }
  if (b && b.state === 'act' && (b.atk === 'charge' || b.atk === 'breath') && dist2(b, p) < 20) { const a = Math.atan2(p.x - b.x, p.z - b.z), s = angDiff(b.a, a) >= 0 ? 1 : -1; if (Math.abs(angDiff(b.a, a)) < 0.7) { out.mx = Math.cos(a) * s; out.mz = -Math.sin(a) * s; out.dash = m.tog && p.st > 40; } }
  const chasing = !b || b.state === 'tired'; if (chasing && d > 9 && p.st > p.stMax * 0.6) out.dash = out.dash || m.tog;
  if (p.laugh >= 100 && ((b && dist2(b, p) < 26 && !b.under) || g.goal === 'feast' || md < 14)) out.laugh = m.tog;
  // stuck on a tree? sidestep for a moment
  m.t++; if (m.t % 30 === 0) { const mv = Math.hypot(p.x - m.lx, p.z - m.lz); if (mv < 1.2 && d > stop + 1 && Math.hypot(out.mx, out.mz) > 0.5) { m.stuck = 34; m.side = -m.side; } m.lx = p.x; m.lz = p.z; }
  if (m.stuck > 0) { m.stuck--; const a = Math.atan2(out.mx, out.mz) + 1.25 * m.side; out.mx = Math.sin(a); out.mz = Math.cos(a); if (m.stuck === 20) out.jump = true; }
  const k = Math.hypot(out.mx, out.mz); if (k > 1) { out.mx /= k; out.mz /= k; }
  return out;
}
