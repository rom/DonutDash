// A tiny composer. Every level number gives its own song: the world sets the
// style, the level number the key, tempo, chords, melody and arrangement.
import { rng } from '../sim/util.js';
import { LEVELS, WORLDS } from '../sim/data.js';

const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 4, 5, 7, 8, 10], minor: [0, 2, 3, 5, 7, 8, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], harmonic: [0, 2, 3, 5, 7, 8, 11] };
const PROG = [[0, 3, 4, 0], [0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 0, 4], [0, 2, 3, 4], [5, 3, 0, 4], [0, 6, 3, 4], [0, 1, 4, 0]];
// x = hit, X = accent, one character per sixteenth
const G = {
  folk: { kick: 'X...x...X...x...', snare: '....x.......x..x', shaker: 'x.xxx.xxx.xxx.xx', bass: [0, 4, 8, 12], lead: 'whistle', arp: 'pluck', chord: 'pluck', cp: '..x...x...x...x.' },
  samba: { kick: 'X..xX..xX..xX..x', conga: '1.2.12..1.2.12.2', shaker: 'xxxxxxxxxxxxxxxx', cow: 'x..x..x...x.x...', bass: [0, 3, 8, 11], lead: 'mallet', arp: 'mallet', chord: 'stab', cp: 'x..x..x...x.x...' },
  surf: { kick: 'X.....x.X.x.....', snare: '....X..x....X...', hat: 'x.x.x.x.x.x.x.x.', bass: [0, 6, 8, 14], lead: 'pluck', arp: 'pluck', chord: 'accordion', cp: 'x.....x.........' },
  tarantella: { kick: 'X.....X.....X...', snare: '...x.....x.....x', shaker: 'x..x..x..x..x..x', bass: [0, 6, 12], lead: 'accordion', arp: 'pluck', chord: 'accordion', cp: '...x.....x.....x' },
  shanty: { kick: 'X.......X.......', clap: '....x.......x...', snare: '..............xx', shaker: 'x...x...x...x...', bass: [0, 4, 8, 12], lead: 'accordion', arp: 'whistle', chord: 'accordion', cp: '....x.......x...' },
  synthwave: { kick: 'X...X...X...X...', snare: '....X.......X...', hat: '..x...x...x...x.', bass: [0, 2, 4, 6, 8, 10, 12, 14], lead: 'lead', arp: 'square', chord: 'pad', cp: 'x...............' },
  disco: { kick: 'X...X...X...X...', clap: '....x.......x...', ohat: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.', bass: [0, 3, 6, 8, 11, 14], lead: 'bell', arp: 'square', chord: 'stab', cp: '..x..x....x..x..' },
  metal: { kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X..x', hat: 'x...x...x...x...', bass: [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15], lead: 'lead', arp: 'square', chord: 'dist', cp: 'x..x..x.x..x..x.' },
};
export function compose(id, o = {}) {
  const lv = LEVELS[id - 1], menu = !lv, W = menu ? WORLDS.planet : WORLDS[lv.world], boss = lv?.goal === 'boss', race = lv?.goal === 'race', r = rng(9000 + (menu ? 77 : id * 131)), scale = SCALES[boss ? (W.scale === 'major' || W.scale === 'mixolydian' ? 'minor' : W.scale === 'lydian' ? 'harmonic' : W.scale) : W.scale], g = G[menu ? 'disco' : W.groove];
  const bpm = (menu ? 112 : W.bpm) + (boss ? 14 : 0) + (race ? 16 : 0) + r.int(-4, 4), root = 48 + r.int(-4, 5), deg = (d, oct = 0) => root + scale[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct), prA = r.pick(PROG), prB = r.pick(PROG), lead = r() < 0.6 ? g.lead : r.pick(['square', 'bell', 'lead', 'whistle', 'mallet']);
  const riff = () => { const out = []; let t = 0, d = r.pick([0, 2, 4]); while (t < 16) { const l = r.pick(race || boss ? [2, 2, 1, 3, 4] : [2, 2, 3, 4, 4, 6]), len = Math.min(l, 16 - t); if (r() < 0.84) out.push([t, len, d]); d += r.pick([-2, -1, -1, 1, 1, 2, 3, -3]); d = Math.max(-2, Math.min(8, d)); t += len; } return out; };
  const m1 = riff(), m2 = riff(), m3 = riff(), m4 = riff(), form = ['i', 'A', 'A', 'B', 'A', 'C', 'B', 'A'], steps = [];
  form.forEach((sec, si) => { const pr = sec === 'B' ? prB : prA; for (let bar = 0; bar < 4; bar++) { const ch = pr[bar], base = steps.length; for (let i = 0; i < 16; i++) steps.push([]); const put = (t, i, m, l, v) => steps[base + t].push({ i, m, l, v }); const thin = sec === 'i' && bar < 2, fill = bar === 3 && si % 2;
    for (const d of ['kick', 'snare', 'clap', 'hat', 'ohat', 'shaker', 'cow']) if (g[d] && !(thin && d !== 'shaker' && d !== 'hat')) [...g[d]].forEach((c, t) => { if (c !== '.' && !(fill && t > 11 && d === 'kick')) put(t, d, 0, 1, c === 'X' ? 1 : 0.7); }); if (g.conga && !thin) [...g.conga].forEach((c, t) => { if (c !== '.') put(t, 'conga', +c, 1, 0.9); }); if (fill) [12, 13, 14, 15].forEach((t, i) => put(t, 'snare', 0, 1, 0.5 + i * 0.15)); if (boss && !thin) [0, 4, 8, 12].forEach((t) => put(t, 'kick', 0, 1, 0.6));
    g.bass.forEach((t, i) => put(t, 'bass', deg(ch, -1) + (i % 4 === 3 ? 7 : i % 4 === 2 && g.bass.length > 5 ? 12 : 0), Math.max(1.5, ((g.bass[i + 1] ?? 16) - t) * 0.9), 0.9)); [...g.cp].forEach((c, t) => { if (c !== '.') for (const k of [0, 2, 4]) put(t, g.chord, deg(ch + k, g.chord === 'dist' ? -1 : 0), g.chord === 'pad' ? 15 : g.chord === 'dist' ? 2 : 2.5, 0.8); });
    if (sec === 'C' || sec === 'B' || race) for (let t = 0; t < 16; t += 2) put(t, g.arp, deg(ch + [0, 2, 4, 7, 4, 2, 4, 7][t / 2], 1), 1.8, 0.5); if (sec !== 'i') { const m = sec === 'C' ? [m3, m4, m3, m4][bar] : sec === 'B' ? [m2, m3, m2, m4][bar] : [m1, m2, m1, m3][bar]; m.forEach(([t, l, d]) => put(t, lead, deg(d + (t === 0 ? ch : Math.round(ch / 2)), 1), l, 1)); if (si > 4) m.forEach(([t, l, d]) => l > 2 && put(t, 'bell', deg(d + ch + 2, 1), l, 0.35)); } } });
  return { steps, spb: 60 / bpm / 4, swing: ['folk', 'shanty'].includes(g === G.folk ? 'folk' : g === G.shanty ? 'shanty' : '') ? 0.16 : 0, bpm };
}
