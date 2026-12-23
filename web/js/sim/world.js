// Terrain, obstacles, food placement and race tracks. Pure data: the view
// builds meshes from the same height grid the simulation walks on.
import { rng, noise2, clamp, lerp, smooth, TAU } from './util.js';
import { WORLDS } from './data.js';

export function makeWorld(level, seed) {
  const W = WORLDS[level.world], rnd = rng(seed), n = noise2(seed & 0xffff);
  const race = level.goal === 'race', boss = level.goal === 'boss', torus = !!W.torus;
  const R = race ? 112 : boss ? 38 : torus ? 70 : 62;
  const w = { id: level.world, race, boss, torus, R, seed, obstacles: [], decor: [], track: null };
  // the donut planet: you walk on top of a torus. major radius / tube radius
  if (torus) { w.major = race ? 78 : boss ? 27 : 44; w.tube = race ? 36 : boss ? 17 : 27; w.R = w.major + w.tube; }

  const size = w.size = 2 * (w.R + (torus ? 2 : 30));
  const N = w.N = race ? 260 : 220;
  const cell = w.cell = size / (N - 1);
  const base = (x, z) => {
    const d = Math.hypot(x, z);
    if (torus) {
      const q = (d - w.major) / w.tube, dome = Math.sqrt(Math.max(0, 1 - q * q));
      return dome * w.tube * 0.42 + n(x * W.freq * 2, z * W.freq * 2, 3) * W.amp * dome;
    }
    let h = n(x * W.freq, z * W.freq, 4) * W.amp * 2 + 2.6;
    if (boss) h = lerp(1.6 + n(x * 0.05, z * 0.05, 2) * 0.5, h + 2, smooth(w.R - 3, w.R + 12, d));
    else h = Math.max(h, 0.9 + n(x * 0.08, z * 0.08, 2) * 0.5);
    if (W.liquid === 'void') return h - Math.pow(smooth(w.R - 2, w.R + 22, d), 2) * 40;
    return h - smooth(w.R - (boss ? -8 : 4), w.R + 16, d) * (h + 7);
  };

  if (race) w.track = makeTrack(w, rnd, base);
  const H = w.H = new Float32Array(N * N);
  if (w.track) w.trackDist = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * cell - size / 2, z = j * cell - size / 2;
    let h = base(x, z);
    if (w.track) {
      const q = w.track.nearest(x, z);
      w.trackDist[j * N + i] = q.d;
      h = lerp(q.h, h, smooth(w.track.width + 1.5, w.track.width + 13, q.d));
    }
    H[j * N + i] = h;
  }
  w.height = (x, z) => {
    const fx = clamp((x + size / 2) / cell, 0, N - 1.001), fz = clamp((z + size / 2) / cell, 0, N - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
    return lerp(lerp(H[k], H[k + 1], u), lerp(H[k + N], H[k + N + 1], u), v);
  };
  w.slope = (x, z) => Math.hypot(w.height(x + 1, z) - w.height(x - 1, z), w.height(x, z + 1) - w.height(x, z - 1)) / 2;
  // keep a point on the playable area
  w.clamp = (p, r = 0) => {
    let d = Math.hypot(p.x, p.z);
    if (torus) {
      const lo = w.major - w.tube * 0.8 + r, hi = w.major + w.tube * 0.86 - r;
      if (d < 1e-3) { p.x = lo; return true; }
      if (d < lo || d > hi) { const s = clamp(d, lo, hi) / d; p.x *= s; p.z *= s; return true; }
      return false;
    }
    const max = w.R - 1 - r;
    if (d > max) { p.x *= max / d; p.z *= max / d; return true; }
    return false;
  };
  w.randomSpot = (rand, margin = 4, minCentre = 0) => {
    for (let t = 0; t < 60; t++) {
      const a = rand() * TAU;
      const d = torus ? w.major + (rand() * 2 - 1) * (w.tube * 0.78 - margin) : minCentre + Math.sqrt(rand()) * (w.R - margin - minCentre);
      const p = { x: Math.cos(a) * d, z: Math.sin(a) * d };
      if (w.obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + 1.4)) continue;
      if (w.track && w.track.nearest(p.x, p.z).d < w.track.width + 4) continue;
      if (w.slope(p.x, p.z) > 0.8 && t < 50) continue;
      return p;
    }
    return torus ? { x: w.major, z: 0 } : { x: 0, z: 0 };
  };
  w.start = torus ? { x: w.major, z: 0, a: 0 } : { x: 0, z: boss ? -20 : 0, a: 0 };
  if (w.track) { const s = w.track.at(0); w.start = { x: s.x, z: s.z, a: s.a }; }

  // trees and rocks (block movement) and small decorations (do not)
  const area = torus ? 2 * w.major * w.tube * 6 : w.R * w.R * Math.PI;
  const count = Math.round((boss ? 0 : area / 95) * W.dens);
  for (let i = 0; i < count; i++) {
    const p = w.randomSpot(rnd, 3, 0);
    if (Math.hypot(p.x - w.start.x, p.z - w.start.z) < 9) continue;
    const s = rnd.range(0.8, 1.5);
    w.obstacles.push({ x: p.x, z: p.z, r: 0.75 * s, s, a: rnd() * TAU, kind: rnd.pick(W.trees) });
  }
  if (boss) {
    // pillars around the arena: scenery, and something for bosses to crash into
    const k = torus ? 14 : 22;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU + rnd() * 0.15, d = torus ? w.major + w.tube * 0.93 : w.R + 1.5 + rnd() * 3, s = rnd.range(1.3, 2.1);
      w.obstacles.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.8 * s, s, a: rnd() * TAU, kind: rnd.pick(W.trees) });
    }
  }
  return w;
}

function makeTrack(w, rnd, base) {
  const pts = [], k = 11, R0 = w.torus ? w.major : 78;
  for (let i = 0; i < k; i++) {
    const a = (i / k) * TAU, r = w.torus ? R0 + rnd.range(-13, 13) : R0 * rnd.range(0.55, 1.16);
    pts.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  const M = 440, S = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  // sample densely, then resample to equal arc length
  const raw = [];
  for (let i = 0; i < k; i++) for (let j = 0; j < 80; j++) {
    const p = [0, 1, 2, 3].map((o) => pts[(i + o - 1 + k) % k]);
    raw.push({ x: cr(p[0].x, p[1].x, p[2].x, p[3].x, j / 80), z: cr(p[0].z, p[1].z, p[2].z, p[3].z, j / 80) });
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) cum.push(cum[i - 1] + Math.hypot(raw[i % raw.length].x - raw[i - 1].x, raw[i % raw.length].z - raw[i - 1].z));
  const len = cum[raw.length];
  for (let i = 0, j = 0; i < M; i++) {
    const s = (i / M) * len; while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    S.push({ x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) });
  }
  let hs = S.map((p) => Math.max(w.torus ? -99 : 1.8, base(p.x, p.z)));
  for (let it = 0; it < 14; it++) hs = hs.map((h, i) => (hs[(i + M - 1) % M] + h * 2 + hs[(i + 1) % M]) / 4);
  S.forEach((p, i) => { p.h = hs[i]; const q = S[(i + 1) % M], o = S[(i + M - 1) % M]; p.a = Math.atan2(q.x - o.x, q.z - o.z); });
  const track = { pts: S, len, width: 7.5, M };
  track.nearest = (x, z, hint = -1, span = 26) => {
    let bi = 0, bd = 1e9;
    const lo = hint < 0 ? 0 : hint - span, hi = hint < 0 ? M : hint + span;
    for (let i = lo; i < hi; i += hint < 0 ? 4 : 1) { const p = S[(i + M) % M], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    if (hint < 0) for (let i = bi - 4, c = bi; i <= c + 4; i++) { const p = S[(i + M) % M], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
    bi = (bi + M) % M;
    return { i: bi, d: Math.sqrt(bd), h: S[bi].h };
  };
  track.at = (s) => S[((Math.round(s) % M) + M) % M];
  return track;
}
