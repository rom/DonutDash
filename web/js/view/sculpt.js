// Sculpting with signed distance fields. A character is a list of soft
// primitives, each tied to a bone. They melt together with a smooth minimum
// and are meshed once with surface nets. The same field gives smooth
// normals, blended colours, skin weights and baked ambient occlusion.
import * as THREE from '../../vendor/three/three.module.min.js';

const col = new THREE.Color();
function prep(list) {
  const out = [];
  for (const p of list) {
    out.push(one(p, 1));
    if (p.mx) out.push(one(p, -1));
  }
  return out;
}
function one(p, s) {
  const o = { t: p.t || 'e', op: p.op || 'add', k: p.k ?? 0.15, soft: p.soft ?? 0.03, det: p.det, bone: s < 0 && p.b ? p.b.replace(/L$/, 'R') : p.b };
  o.x = p.p[0] * s; o.y = p.p[1]; o.z = p.p[2];
  const r = Array.isArray(p.r) ? p.r : [p.r, p.r, p.r]; o.r = r; o.r2 = p.r2 ?? r[0];
  if (p.q) { o.bx = p.q[0] * s - o.x; o.by = p.q[1] - o.y; o.bz = p.q[2] - o.z; o.bb = o.bx * o.bx + o.by * o.by + o.bz * o.bz || 1e-6; }
  if (p.rot) { const e = new THREE.Euler(p.rot[0], p.rot[1] * s, p.rot[2] * s, 'YXZ'); o.m = new THREE.Matrix4().makeRotationFromEuler(e).invert().elements; }
  if (o.t === 'e') o.ir = r.map((v) => 1 / v);
  col.set(p.c ?? '#ffffff'); o.c = [col.r, col.g, col.b];
  o.br = o.t === 'c' ? Math.sqrt(o.bb) + Math.max(r[0], o.r2) : o.t === 't' ? r[0] + r[1] : o.t === 'b' ? Math.hypot(...r) + o.r2 : Math.max(...r);
  return o;
}
function pd(o, x, y, z) {
  x -= o.x; y -= o.y; z -= o.z;
  if (o.m) { const m = o.m, a = m[0] * x + m[4] * y + m[8] * z, b = m[1] * x + m[5] * y + m[9] * z; z = m[2] * x + m[6] * y + m[10] * z; x = a; y = b; }
  switch (o.t) {
    case 'e': { const i = o.ir, a = x * i[0], b = y * i[1], c = z * i[2], k0 = Math.sqrt(a * a + b * b + c * c), d = a * i[0], e = b * i[1], f = c * i[2], k1 = Math.sqrt(d * d + e * e + f * f); return k1 < 1e-9 ? -Math.min(...o.r) : (k0 * (k0 - 1)) / k1; }
    case 'c': { let t = (x * o.bx + y * o.by + z * o.bz) / o.bb; t = t < 0 ? 0 : t > 1 ? 1 : t; const a = x - o.bx * t, b = y - o.by * t, c = z - o.bz * t; return Math.sqrt(a * a + b * b + c * c) - (o.r[0] + (o.r2 - o.r[0]) * t); }
    case 't': { const q = Math.sqrt(x * x + z * z) - o.r[0]; return Math.sqrt(q * q + y * y) - o.r[1]; }
    case 'b': { const rr = o.r2, a = Math.abs(x) - o.r[0], b = Math.abs(y) - o.r[1], c = Math.abs(z) - o.r[2], A = Math.max(a, 0), B = Math.max(b, 0), C = Math.max(c, 0); return Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - rr; }
  }
}
function field(ps, x, y, z) {
  let d = 1e9;
  for (let i = 0; i < ps.length; i++) {
    const o = ps[i]; let e = pd(o, x, y, z);
    if (o.op === 'sub') { e = -e; const k = o.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.max(d, e) + h * h * k * 0.25; } else { const k = o.k, h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; }
  }
  return d;
}

// spec: {bones:{name:[parent,x,y,z]}, prims:[...], cell}
export function sculpt(spec) {
  const all = prep(spec.prims), shape = all.filter((o) => o.op !== 'paint'), paint = all.filter((o) => o.op === 'paint'), adds = shape.filter((o) => o.op === 'add');
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const o of adds) { const P = [o.x, o.y, o.z], E = [0, 0, 0]; if (o.bx !== undefined) { E[0] = o.bx; E[1] = o.by; E[2] = o.bz; } const rr = o.t === 'c' ? Math.max(o.r[0], o.r2) : o.br; for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], P[a] - rr, P[a] + E[a] - rr); hi[a] = Math.max(hi[a], P[a] + rr, P[a] + E[a] + rr); } }
  const h = spec.cell || 0.05, pad = h * 2.5, n = [0, 1, 2].map((a) => { lo[a] -= pad; return Math.ceil((hi[a] + pad - lo[a]) / h) + 1; });
  const [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(1), B = 8;
  // evaluate only the blocks that the surface can pass through
  for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
    const cx = lo[0] + (bx + B / 2) * h, cy = lo[1] + (by + B / 2) * h, cz = lo[2] + (bz + B / 2) * h, rad = B * h * 0.87;
    const near = shape.filter((o) => { const bbx = o.bx || 0, mx = o.x + bbx / 2 - cx, my = o.y + (o.by || 0) / 2 - cy, mz = o.z + (o.bz || 0) / 2 - cz; const r = o.t === 'c' ? Math.sqrt(o.bb) / 2 + Math.max(o.r[0], o.r2) : o.br; return Math.sqrt(mx * mx + my * my + mz * mz) < r + rad + o.k + h; });
    if (!near.some((o) => o.op === 'add')) continue;
    for (let k = bz; k < Math.min(nz, bz + B); k++) for (let j = by; j < Math.min(ny, by + B); j++) for (let i = bx; i < Math.min(nx, bx + B); i++) F[(k * ny + j) * nx + i] = field(near, lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  // naive surface nets
  const pos = [], idx = [], id = new Int32Array(nx * ny * nz).fill(-1), sx = 1, sy = nx, sz = nx * ny, cor = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = k * sz + j * sy + i; let mask = 0; for (let q = 0; q < 8; q++) if (F[c + cor[q]] < 0) mask |= 1 << q; if (mask === 0 || mask === 255) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of ED) { if (((mask >> a) & 1) === ((mask >> b) & 1)) continue; const fa = F[c + cor[a]], fb = F[c + cor[b]], t = fa / (fa - fb); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    id[c] = pos.length / 3; pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (f) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c = k * sz + j * sy + i, s = F[c] < 0;
    if (s !== F[c + sx] < 0) quad(id[c - sy - sz], id[c - sz], id[c], id[c - sy], s);
    if (s !== F[c + sy] < 0) quad(id[c - sx - sz], id[c - sx], id[c], id[c - sz], s);
    if (s !== F[c + sz] < 0) quad(id[c - sx - sy], id[c - sy], id[c], id[c - sx], s);
  }
  // per vertex: project onto the surface, normal, colour, occlusion, weights
  const V = pos.length / 3, nor = new Float32Array(V * 3), color = new Float32Array(V * 3), det = new Float32Array(V), si = new Uint16Array(V * 4), sw = new Float32Array(V * 4);
  const names = Object.keys(spec.bones || { root: [null, 0, 0, 0] }), bi = Object.fromEntries(names.map((b, i) => [b, i]));
  const CS = spec.colorSoft || 0.02, WS = spec.weightSoft || 0.07, acc = new Float32Array(names.length), aoR = spec.ao || h * 7;
  for (let v = 0; v < V; v++) {
    let x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; const e = h * 0.5; let gx, gy, gz;
    for (let it = 0; it < 2; it++) { gx = field(shape, x + e, y, z) - field(shape, x - e, y, z); gy = field(shape, x, y + e, z) - field(shape, x, y - e, z); gz = field(shape, x, y, z + e) - field(shape, x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (it === 0) { const d = Math.max(-h, Math.min(h, field(shape, x, y, z))); x -= gx * d * 0.8; y -= gy * d * 0.8; z -= gz * d * 0.8; } }
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor.set([gx, gy, gz], v * 3);
    let r = 0, g = 0, b = 0, w = 0, dt = 0; acc.fill(0); let md = 1e9; const ds = adds.map((o) => { const d = pd(o, x, y, z); if (d < md) md = d; return d; });
    adds.forEach((o, i) => { const q = ds[i] - md, a = Math.exp(-q / CS); r += o.c[0] * a; g += o.c[1] * a; b += o.c[2] * a; dt += (o.det ?? 1) * a; w += a; acc[bi[o.bone] ?? 0] += Math.exp(-q / WS); });
    r /= w; g /= w; b /= w; dt /= w;
    for (const o of paint) { const d = pd(o, x, y, z); if (d > o.soft) continue; const a = d <= -o.soft ? 1 : 0.5 - d / (2 * o.soft); r += (o.c[0] - r) * a; g += (o.c[1] - g) * a; b += (o.c[2] - b) * a; if (o.det !== undefined) dt += (o.det - dt) * a; }
    const ao = 0.5 + 0.5 * Math.max(0, Math.min(1, (field(shape, x + gx * aoR, y + gy * aoR, z + gz * aoR) / aoR) * 1.05)); color.set([r * ao, g * ao, b * ao], v * 3); det[v] = dt;
    const top = [...acc.keys()].sort((p, q) => acc[q] - acc[p]).slice(0, 4), sum = top.reduce((s, t) => s + acc[t], 0) || 1; top.forEach((t, i) => { si[v * 4 + i] = t; sw[v * 4 + i] = acc[t] / sum; });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(color, 3)); geo.setAttribute('aDet', new THREE.BufferAttribute(det, 1));
  if (spec.bones) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
  geo.setIndex(idx); geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}
