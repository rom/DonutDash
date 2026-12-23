// The heroes: Meg the megalodon (with sneakers, because land), Bob the mole,
// Mini Bob and Puff the blue pufferfish. Plus Bob's tools.
import * as THREE from '../../vendor/three/three.module.min.js';
import { Rig, mesh, lathe, tube } from './rig.js';
import { skin, plain, det, furShells } from './materials.js';

export const gfx = { fur: true };
export const metal = (c = '#c9d2de', o = {}) => det('metal', c, { metalness: 0.85, roughness: 0.3, scale: 3, ...o });

// ---------------------------------------------------------------- Meg
const MEG = {
  cell: 0.056, colorSoft: 0.03, weightSoft: 0.13,
  bones: { root: [null, 0, 1.55, 0], body: ['root', 0, 1.55, 0.1], head: ['body', 0, 1.6, 1.0], jaw: ['head', 0, 1.3, 1.0], sp1: ['body', 0, 1.6, -1.0], sp2: ['sp1', 0, 1.72, -1.9], tail: ['sp2', 0, 1.88, -2.75], finL: ['body', 0.75, 1.35, 0.5], finR: ['body', -0.75, 1.35, 0.5], legL: ['body', 0.44, 0.95, -0.1], legR: ['body', -0.44, 0.95, -0.1], footL: ['legL', 0.46, 0.34, -0.08], footR: ['legR', -0.46, 0.34, -0.08] },
  prims: [
    { b: 'body', p: [0, 1.58, 0.05], r: [0.98, 0.9, 1.5], c: '#5b83a8' },
    { b: 'head', p: [0, 1.72, 1.3], r: [0.86, 0.7, 1.05], c: '#5b83a8', k: 0.4 },
    { b: 'head', p: [0, 1.82, 2.1], r: [0.56, 0.38, 0.6], c: '#5b83a8', k: 0.4 },
    { b: 'jaw', p: [0, 1.12, 1.62], r: [0.68, 0.24, 0.88], c: '#f3f1e8', k: 0.22 },
    { b: 'sp1', t: 'c', p: [0, 1.6, -0.9], q: [0, 1.74, -2.1], r: 0.74, r2: 0.34, c: '#5b83a8', k: 0.4 },
    { b: 'sp2', t: 'c', p: [0, 1.74, -2.0], q: [0, 1.9, -2.9], r: 0.34, r2: 0.17, c: '#5b83a8', k: 0.25 },
    { b: 'tail', p: [0, 2.62, -3.3], r: [0.085, 0.92, 0.3], rot: [-0.5, 0, 0], c: '#48698a', k: 0.18 },
    { b: 'tail', p: [0, 1.36, -3.05], r: [0.075, 0.6, 0.23], rot: [0.55, 0, 0], c: '#48698a', k: 0.16 },
    { b: 'body', p: [0, 2.72, -0.72], r: [0.12, 0.72, 0.42], rot: [-0.5, 0, 0], c: '#48698a', k: 0.24 },
    { b: 'finL', p: [1.38, 1.12, 0.3], r: [0.78, 0.09, 0.33], rot: [0, 0.4, -0.45], c: '#4d7092', k: 0.22, mx: 1 },
    { b: 'sp1', p: [0.45, 1.2, -1.45], r: [0.34, 0.06, 0.18], rot: [0, 0.5, -0.6], c: '#4d7092', k: 0.14, mx: 1 },
    { b: 'legL', t: 'c', p: [0.42, 1.0, -0.1], q: [0.46, 0.34, -0.08], r: 0.25, r2: 0.17, c: '#5b83a8', k: 0.2, mx: 1 },
    { b: 'head', p: [0.5, 2.16, 1.56], r: [0.3, 0.12, 0.26], rot: [0.2, 0.4, -0.35], c: '#537899', k: 0.14, mx: 1 },
    { b: 'head', p: [0.62, 1.5, 1.72], r: [0.22, 0.2, 0.3], c: '#6c93b5', k: 0.2, mx: 1 },
    { op: 'sub', p: [0, 1.36, 2.18], r: [0.64, 0.2, 0.98], k: 0.06 },
    { op: 'sub', p: [0.23, 1.98, 2.58], r: 0.055, k: 0.05, mx: 1 },
    { op: 'paint', p: [0, 0.82, 0.55], r: [1.02, 0.66, 2.3], c: '#f3f1e8', soft: 0.09 },
    { op: 'paint', p: [0, 1.2, -1.7], r: [0.4, 0.26, 1.2], c: '#f3f1e8', soft: 0.08 },
    { op: 'paint', p: [0, 1.36, 2.1], r: [0.61, 0.22, 0.98], c: '#a3243c', soft: 0.03 },
    ...[0, 1, 2, 3].map((i) => ({ op: 'paint', t: 'c', p: [0.9, 1.78, 0.62 - i * 0.17], q: [0.96, 1.38, 0.56 - i * 0.17], r: 0.12, r2: 0.12, c: '#2c4560', soft: 0.025, mx: 1 })).map((o) => ({ ...o, r: 0.045, r2: 0.045 })),
    { op: 'paint', t: 'c', p: [-0.5, 2.38, 0.5], q: [-0.82, 2.0, 0.95], r: 0.06, r2: 0.05, c: '#8fb0cc', soft: 0.03 },
    { op: 'paint', t: 'c', p: [-0.44, 2.3, 0.85], q: [-0.72, 2.28, 0.55], r: 0.05, r2: 0.04, c: '#8fb0cc', soft: 0.03 },
    ...[[0.5, 2.3, -0.3, 0.13], [0.62, 2.18, -0.05, 0.09], [0.4, 2.36, 0.1, 0.07], [0.3, 2.2, -1.0, 0.11], [0.42, 2.02, -1.3, 0.08]].map(([x, y, z, r]) => ({ op: 'paint', p: [x, y, z], r, c: '#44648a', soft: 0.04, mx: 1 })),
  ],
};
const SNEAKER = {
  cell: 0.034, colorSoft: 0.008,
  prims: [
    { p: [0, 0.17, 0.12], r: [0.2, 0.15, 0.3], c: '#e8273f' }, { p: [0, 0.29, -0.06], r: [0.17, 0.18, 0.19], c: '#e8273f', k: 0.1 },
    { t: 'c', p: [0, 0.07, -0.16], q: [0, 0.07, 0.24], r: 0.17, r2: 0.2, c: '#ffffff', k: 0.02 },
    { op: 'sub', t: 'b', p: [0, -0.25, 0], r: [0.5, 0.25, 0.6], r2: 0, k: 0.02 }, { op: 'sub', p: [0, 0.48, -0.06], r: [0.13, 0.12, 0.15], k: 0.03 },
    { op: 'paint', t: 'b', p: [0, 0.05, 0.05], r: [0.4, 0.055, 0.5], r2: 0, c: '#fdfdfb', soft: 0.008 }, { op: 'paint', p: [0, 0.13, 0.4], r: [0.2, 0.13, 0.14], c: '#fdfdfb', soft: 0.01 },
    { op: 'paint', t: 'c', p: [0.2, 0.2, -0.12], q: [0.2, 0.3, 0.14], r: 0.035, r2: 0.05, c: '#ffd23f', soft: 0.008, mx: 1 },
  ],
};
import { sculpt } from './sculpt.js';
let sneakGeo;
function sneaker() {
  sneakGeo = sneakGeo || sculpt(SNEAKER); const g = new THREE.Group(); g.add(new THREE.Mesh(sneakGeo, skin('velvet', { rim: 0.3, roughness: 0.6 })));
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.CapsuleGeometry(0.016, 0.16, 3, 6), plain('#ffffff'), 0, 0.315 - i * 0.02, 0.1 + i * 0.07, 0, 0, Math.PI / 2)); return g;
}

function teeth(rig, bone, y, n, up, rx, rz, cz, size) {
  const g = new THREE.ConeGeometry(0.075, 0.24, 7); g.scale(1, size, 0.6); const m = new THREE.InstancedMesh(g, plain('#fffdf0', { roughness: 0.2, clearcoat: 1 }), n), o = new THREE.Object3D(), b = rig.bind[bone];
  for (let i = 0; i < n; i++) { const a = ((i / (n - 1)) * 2 - 1) * 1.28; o.position.set(Math.sin(a) * rx - b.x, y - b.y + Math.abs(Math.sin(a)) * 0.03, cz + Math.cos(a) * rz - b.z); o.rotation.set(up ? 0 : Math.PI, up ? a : -a, 0); o.scale.setScalar(0.8 + 0.35 * Math.cos(i * 2.4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.castShadow = true; rig.bones[bone].add(m);
}

export function makeMeg() {
  const r = new Rig('meg', MEG, skin('shark', { clearcoat: 0.35, clearcoatRoughness: 0.35, rim: 0.55 }));
  r.eye('head', { r: 0.25, color: '#1f8fd6', lid: '#5b83a8' }, 0.6, 1.95, 1.72, [-0.08, 0.62, 0]);
  teeth(r, 'head', 1.44, 13, false, 0.58, 0.92, 1.6, 1); teeth(r, 'jaw', 1.26, 11, true, 0.56, 0.78, 1.6, 0.85);
  r.add('jaw', mesh(new THREE.SphereGeometry(0.3, 20, 14).scale(1, 0.28, 1.6), plain('#f0697f', { roughness: 0.25, clearcoat: 1 })), 0, 1.24, 1.75);
  r.pair('footL', () => sneaker(), 0.46, 0, -0.02);
  // striped sport socks
  r.pair('footL', () => { const g = new THREE.Group(); ['#ffffff', '#e8273f', '#ffffff'].forEach((c, i) => g.add(mesh(new THREE.TorusGeometry(0.165, 0.045, 10, 24), plain(c, { roughness: 0.9 }), 0, i * 0.06, 0, Math.PI / 2))); return g; }, 0.46, 0.44, -0.08);
  // saddle, girth and reins for the passenger
  const leather = det('velvet', '#8a4a22', { roughness: 0.55, clearcoat: 0.3, scale: 2 }), s = new THREE.Group();
  const seat = mesh(new THREE.SphereGeometry(0.5, 28, 18).scale(0.95, 0.24, 1.05), leather, 0, 0, 0), back = mesh(new THREE.TorusGeometry(0.34, 0.085, 10, 24, Math.PI), leather, 0, 0.04, -0.4, -0.35);
  s.add(seat, back, mesh(new THREE.TorusGeometry(0.965, 0.045, 8, 48).scale(1.03, 0.95, 1), leather, 0, -0.88, 0.05), mesh(new THREE.SphereGeometry(0.1, 14, 10), metal('#ffcf4a'), 0, 0.2, 0.42), mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 10), leather, 0, 0.12, 0.42));
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; s.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), metal('#ffcf4a'), Math.cos(a) * 0.46, 0.05, Math.sin(a) * 0.5)); }
  r.add('body', s, 0, 2.46, 0.05); r.saddle = s; r.seat = r.bones.body;
  const rein = plain('#8a4a22'); r.add('head', mesh(tube([[0.72, -0.1, 0.62], [0.62, 0.5, 0.2], [0.3, 0.86, -0.45], [0, 0.98, -0.75], [-0.3, 0.86, -0.45], [-0.62, 0.5, 0.2], [-0.72, -0.1, 0.62]], 0.026, 40, 6), rein), 0, 1.62, 1.0);
  r.animate = animMeg; r.height = 3; return r;
}

function animMeg(s, t) {
  const v = Math.min(1.6, s.speed / 9), run = s.phase, air = s.ground ? 0 : 1, sw = 0.12 + v * 0.16, f = t * (3 + v * 5);
  const bob = Math.abs(Math.sin(run)) * 0.16 * v, tilt = s.lean || 0;
  this.p('root', 0, bob + (s.ground ? Math.sin(t * 2.2) * 0.025 : 0), 0);
  const dash = s.dash ? 1 : 0, laugh = s.laugh ? 1 : 0, hop = laugh * Math.abs(Math.sin(t * 13)) * 0.2;
  this.r('root', -Math.max(-0.5, Math.min(0.5, (s.vy || 0) * 0.035)) * air + dash * 0.12 - laugh * 0.35 + (s.hurt ? -0.3 : 0), Math.sin(f) * 0.04 * (1 + v), tilt * 0.35 + Math.sin(run) * 0.05 * v);
  this.r('body', 0, 0, 0); this.r('sp1', -0.05, Math.sin(f - 0.7) * sw, 0); this.r('sp2', 0.03, Math.sin(f - 1.5) * sw * 1.7, 0); this.r('tail', 0, Math.sin(f - 2.3) * sw * 2.2, 0);
  const chomp = s.chomp ? Math.abs(Math.sin(s.chomp * 22)) : 0, jaw = dash * 0.5 + chomp * 0.55 + laugh * (0.35 + 0.3 * Math.sin(t * 26)) + (s.hurt ? 0.4 : 0) + 0.03 + Math.sin(t * 2.2) * 0.02;
  this.r('head', -jaw * 0.35 - bob * 0.2, -Math.sin(f) * 0.07 * (1 + v) + tilt * -0.3, 0); this.r('jaw', jaw, 0, 0);
  const flap = Math.sin(t * 2.4) * 0.12 + air * Math.sin(t * 22) * 0.55 + laugh * Math.sin(t * 24) * 0.6; this.r('finL', 0, 0, flap - dash * 0.5); this.r('finR', 0, 0, -flap + dash * 0.5);
  const st = Math.sin(run) * 0.95 * v; this.r('legL', air ? 0.6 : -st, 0, 0.05); this.r('legR', air ? -0.3 : st, 0, -0.05); this.r('footL', air ? 0.3 : Math.max(0, Math.cos(run)) * 0.6 * v, 0, 0); this.r('footR', air ? 0.3 : Math.max(0, -Math.cos(run)) * 0.6 * v, 0, 0);
  if (s.dizzy) { this.r('head', 0, Math.sin(t * 7) * 0.4, Math.sin(t * 9) * 0.25); }
  this.face(t, laugh ? 0 : dash ? -0.8 : s.hurt ? 1 : 0, laugh * 0.75 + (s.ko ? 1 : 0));
}

// ---------------------------------------------------------------- Bob
const FUR = '#57423f', FUR2 = '#8b6d63', PINK = '#f59aa6';
const bobSpec = (den, id) => ({
  cell: 0.031, colorSoft: 0.012, weightSoft: 0.05, ao: 0.16,
  bones: { root: [null, 0, 0.5, 0], body: ['root', 0, 0.55, 0], head: ['body', 0, 1.0, 0.02], armL: ['body', 0.36, 0.86, 0.02], armR: ['body', -0.36, 0.86, 0.02], foreL: ['armL', 0.56, 0.64, 0.1], foreR: ['armR', -0.56, 0.64, 0.1], handL: ['foreL', 0.6, 0.55, 0.36], handR: ['foreR', -0.6, 0.55, 0.36], legL: ['root', 0.2, 0.34, 0], legR: ['root', -0.2, 0.34, 0], footL: ['legL', 0.22, 0.1, 0.02], footR: ['legR', -0.22, 0.1, 0.02] },
  prims: [
    { b: 'body', p: [0, 0.66, 0], r: [0.45, 0.5, 0.41], c: FUR }, { b: 'body', p: [0, 0.5, 0.1], r: [0.42, 0.36, 0.38], c: FUR, k: 0.1 },
    { b: 'head', p: [0, 1.2, 0.04], r: [0.43, 0.38, 0.4], c: FUR, k: 0.16 }, { b: 'head', t: 'c', p: [0, 1.12, 0.26], q: [0, 1.11, 0.52], r: 0.22, r2: 0.13, c: FUR2, k: 0.14 },
    { b: 'head', p: [0.14, 1.04, 0.36], r: [0.14, 0.12, 0.13], c: FUR2, k: 0.08, mx: 1 }, { b: 'head', p: [0.36, 1.36, -0.04], r: [0.1, 0.11, 0.05], c: FUR2, k: 0.05, mx: 1 },
    { b: 'armL', t: 'c', p: [0.36, 0.86, 0.02], q: [0.56, 0.64, 0.1], r: 0.14, r2: 0.12, c: FUR, k: 0.08, mx: 1 }, { b: 'foreL', t: 'c', p: [0.56, 0.64, 0.1], q: [0.6, 0.56, 0.32], r: 0.12, r2: 0.1, c: FUR, k: 0.05, mx: 1 },
    { b: 'handL', p: [0.6, 0.55, 0.42], r: [0.15, 0.08, 0.15], c: PINK, k: 0.04, det: 0, mx: 1 }, ...[-1, 0, 1, 2].map((i) => ({ b: 'handL', t: 'c', p: [0.58 + i * 0.06, 0.55, 0.5], q: [0.57 + i * 0.085, 0.54, 0.6], r: 0.045, r2: 0.035, c: PINK, k: 0.02, det: 0, mx: 1 })),
    { b: 'legL', t: 'c', p: [0.2, 0.36, 0], q: [0.22, 0.14, 0.02], r: 0.17, r2: 0.14, c: den, k: 0.06, det: 0, mx: 1 }, { b: 'footL', p: [0.23, 0.08, 0.14], r: [0.15, 0.085, 0.25], c: PINK, k: 0.03, det: 0, mx: 1 },
    ...[-1, 0, 1].map((i) => ({ b: 'footL', p: [0.23 + i * 0.09, 0.07, 0.35], r: [0.05, 0.05, 0.07], c: PINK, k: 0.03, det: 0, mx: 1 })),
    { op: 'paint', t: 'b', p: [0, 0.3, 0], r: [0.47, 0.31, 0.8], r2: 0.0, c: den, det: 0, soft: 0.012 }, { op: 'paint', t: 'b', p: [0.23, 0.02, 0.15], r: [0.22, 0.13, 0.4], r2: 0, c: PINK, det: 0, soft: 0.01, mx: 1 }, { op: 'paint', t: 'b', p: [0, 0.74, 0.45], r: [0.22, 0.17, 0.3], r2: 0.03, c: den, det: 0, soft: 0.012 },
    { op: 'paint', t: 'c', p: [0.22, 0.84, 0.36], q: [0.24, 1.02, 0.0], r: 0.045, r2: 0.045, c: den, det: 0, soft: 0.01, mx: 1 }, { op: 'paint', t: 'c', p: [0.24, 1.02, 0.0], q: [0.08, 0.6, -0.42], r: 0.045, r2: 0.045, c: den, det: 0, soft: 0.01, mx: 1 },
    { op: 'paint', p: [0.6, 0.53, 0.52], r: [0.26, 0.17, 0.2], c: PINK, det: 0, soft: 0.02, mx: 1 },
    { op: 'paint', p: [0.6, 0.45, 0.45], r: [0.09, 0.05, 0.1], c: '#ffc0c6', det: 0, soft: 0.02, mx: 1 }, { op: 'paint', p: [0.36, 1.37, 0.0], r: [0.065, 0.075, 0.06], c: '#f2a0a4', det: 0, soft: 0.015, mx: 1 },
  ],
});

export function makeBob(mini = false) {
  const den = mini ? '#2f9e63' : '#3f63b8', r = new Rig(mini ? 'mini' : 'bob', bobSpec(den), skin('fur', { rim: 0.35, sheen: 0.6, sheenColor: '#a58478', sheenRoughness: 0.5 }));
  if (gfx.fur && !mini) r.group.add(furShells(r.mesh, 9, 0.052, 62));
  const pink = plain('#ff7f93', { roughness: 0.18, clearcoat: 1 }), dark = plain('#2a1d1f');
  r.add('head', mesh(new THREE.SphereGeometry(0.115, 24, 18).scale(1.15, 0.88, 0.85), pink), 0, 1.15, 0.65); r.pair('head', () => mesh(new THREE.SphereGeometry(0.02, 8, 8), dark), 0.04, 1.13, 0.742);
  // buck teeth and smile
  r.pair('head', () => mesh(new THREE.BoxGeometry(0.07, 0.105, 0.03).translate(0, -0.04, 0), plain('#fffef2', { roughness: 0.2, clearcoat: 1 })), 0.037, 0.975, 0.54); r.add('head', mesh(tube([[-0.16, 0.05, -0.09], [-0.09, 0.0, 0], [0, -0.015, 0.03], [0.09, 0, 0], [0.16, 0.05, -0.09]], 0.012, 20, 6), dark), 0, 0.985, 0.52);
  for (const i of [-1, 0, 1]) r.pair('head', () => mesh(new THREE.CylinderGeometry(0.004, 0.002, 0.34, 4).rotateZ(Math.PI / 2).translate(0.17, 0, 0), plain('#efe6da')), 0.13, 1.09 + i * 0.03, 0.5, [0, -0.25, i * 0.2 + 0.05]);
  r.eye('head', { r: mini ? 0.125 : 0.105, color: mini ? '#3fae5a' : '#7a4a22', lid: FUR }, 0.165, 1.29, 0.385, [-0.1, 0.22, 0]);
  const belt = metal('#ffcf4a');
  if (!mini) {
    // round spectacles, miner's helmet with a lamp, bandana
    const frame = metal('#d9a441'), lens = new THREE.MeshPhysicalMaterial({ color: '#cfeaff', transparent: true, opacity: 0.16, roughness: 0.02, clearcoat: 1 });
    r.pair('head', () => { const g = new THREE.Group(); g.add(mesh(new THREE.TorusGeometry(0.135, 0.015, 10, 32), frame), mesh(new THREE.CircleGeometry(0.133, 24), lens), mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.42, 6), frame, 0.15, 0.02, -0.18, Math.PI / 2, 0, 0.25)); return g; }, 0.165, 1.285, 0.5, [-0.08, 0.2, 0]); r.add('head', mesh(new THREE.TorusGeometry(0.04, 0.012, 8, 14, Math.PI), frame), 0, 1.29, 0.535);
    const hel = new THREE.Group(), yel = plain('#ffc21a', { roughness: 0.28, clearcoat: 1 });
    hel.add(mesh(lathe([[0, 0.33], [0.13, 0.315], [0.28, 0.235], [0.385, 0.08], [0.41, 0], [0.4, -0.01], [0.37, 0.0]], 40), yel), mesh(new THREE.TorusGeometry(0.425, 0.028, 10, 44).rotateX(Math.PI / 2).scale(1, 1, 1.12), yel, 0, 0, 0.03));
    for (const x of [-0.1, 0, 0.1]) hel.add(mesh(new THREE.TorusGeometry(0.345, 0.022, 8, 24, Math.PI).rotateY(Math.PI / 2).scale(1, 0.96, 1.08), yel, x, 0.005 - Math.abs(x) * 0.12, 0));
    hel.add(mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.09, 24).rotateX(Math.PI / 2), metal('#8a93a3'), 0, 0.12, 0.42), mesh(new THREE.CircleGeometry(0.082, 24), new THREE.MeshStandardMaterial({ color: '#fff6cf', emissive: '#ffe9a0', emissiveIntensity: 2.6 }), 0, 0.12, 0.468));
    hel.rotation.x = -0.16; r.add('head', hel, 0, 1.41, 0.0); r.helmet = hel;
    const red = det('velvet', '#d62839', { roughness: 0.8, scale: 2 }); r.add('body', mesh(new THREE.TorusGeometry(0.33, 0.075, 12, 40).rotateX(Math.PI / 2 + 0.12).scale(1.06, 1, 1), red), 0, 0.99, 0.04); r.add('body', mesh(new THREE.ConeGeometry(0.15, 0.26, 4).rotateY(Math.PI / 4).scale(1, 1, 0.35), red, 0, 0, 0, Math.PI - 0.2), 0, 0.86, 0.4);
  } else {
    // propeller cap and dummy
    const cap = new THREE.Group(), cols = ['#e8273f', '#ffd23f', '#2f7de1', '#2fae5a']; for (let i = 0; i < 8; i++) cap.add(mesh(new THREE.SphereGeometry(0.4, 8, 12, (i / 8) * 6.284, 0.786, 0, Math.PI / 2).scale(1, 0.72, 1.03), plain(cols[i % 4], { roughness: 0.6 })));
    cap.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.03, 24).scale(1, 1, 0.9), plain('#e8273f'), 0, 0.02, 0.4), mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6), metal(), 0, 0.34, 0)); const pr = new THREE.Group(); pr.add(mesh(new THREE.CapsuleGeometry(0.035, 0.36, 4, 8).rotateZ(Math.PI / 2).scale(1, 0.35, 1), plain('#ffd23f')), mesh(new THREE.SphereGeometry(0.035, 8, 8), plain('#e8273f'), 0, 0.02, 0)); pr.position.y = 0.41; cap.add(pr); r.prop = pr; cap.rotation.x = -0.12; r.add('head', cap, 0, 1.38, 0.0);
  }
  // overalls: buttons, pocket with a donut in it
  r.pair('body', () => mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14).rotateX(Math.PI / 2 - 0.25), belt), 0.17, 0.86, 0.43); const pk = det('velvet', mini ? '#25834f' : '#33529c', { roughness: 0.8, scale: 2 }); r.add('body', mesh(new THREE.BoxGeometry(0.2, 0.12, 0.03), pk, 0, 0, 0, -0.08), 0, 0.66, 0.462); r.add('body', mesh(new THREE.TorusGeometry(0.055, 0.026, 8, 18), plain('#ff7fb0', { roughness: 0.3 })), 0, 0.74, 0.468);
  r.pair('handL', (s) => { const g = new THREE.Group(); [-1, 0, 1, 2].forEach((i) => g.add(mesh(new THREE.ConeGeometry(0.024, 0.09, 8).rotateX(Math.PI / 2), plain('#fff3dc', { roughness: 0.25 }), (-0.03 + i * 0.085) * s, -0.01, 0.27))); return g; }, 0.6, 0.55, 0.36);
  r.tool = new THREE.Group(); r.add('handR', r.tool, -0.6, 0.56, 0.45); r.tools = {}; r.animate = animBob; r.height = 1.75; r.mini = mini;
  r.setTool = (id) => { if (r.toolId === id) return; r.toolId = id; r.tool.clear(); if (id) r.tool.add(r.tools[id] = r.tools[id] || makeTool(id)); };
  return r;
}

function animBob(s, t) {
  const v = Math.min(1.5, s.speed / 9), run = s.phase * 1.15, air = s.ground ? 0 : 1, ride = s.ride ? 1 : 0, laugh = s.laugh ? 1 : 0;
  const breathe = Math.sin(t * 2.6) * 0.012; const st = Math.sin(run) * v;
  this.p('root', 0, ride ? Math.abs(Math.sin(s.phase)) * 0.07 * v : Math.abs(Math.cos(run)) * 0.08 * v + (s.dance ? Math.abs(Math.sin(t * 7)) * 0.16 : 0), 0);
  this.r('root', ride ? 0.05 + v * 0.1 - laugh * 0.3 : v * 0.16 - laugh * 0.35 + (s.hurt ? -0.35 : 0), s.dance ? Math.sin(t * 3.5) * 0.7 : 0, (s.lean || 0) * 0.2 + (ride ? 0 : Math.sin(run) * 0.07 * v)); this.r('body', breathe, -st * 0.12 * (1 - ride), 0);
  const chomp = s.chomp ? Math.sin(s.chomp * 26) * 0.12 : 0; this.r('head', -0.04 + breathe * 2 - v * 0.08 + chomp + laugh * (-0.25 + Math.sin(t * 26) * 0.12) + (s.dizzy ? Math.sin(t * 8) * 0.2 : 0), Math.sin(t * 0.7) * 0.12 * (1 - v * 0.5), Math.sin(t * 0.9) * 0.04 + (s.dizzy ? Math.sin(t * 6) * 0.3 : 0));
  if (ride) { this.r('legL', -1.05, 0, 0.75); this.r('legR', -1.05, 0, -0.75); this.r('footL', 0.5, 0, 0); this.r('footR', 0.5, 0, 0); } else { this.r('legL', air ? -0.8 : -st * 0.9, 0, 0); this.r('legR', air ? 0.4 : st * 0.9, 0, 0); this.r('footL', air ? 0.4 : Math.max(0, st) * 0.4, 0, 0); this.r('footR', air ? 0.4 : Math.max(0, -st) * 0.4, 0, 0); }
  if (ride) { this.r('armL', -0.5 + Math.sin(s.phase) * 0.1 * v, 0.35, -0.1); this.r('foreL', -0.45, 0, 0); } else { this.r('armL', st * 0.9 + (air ? -1.6 : 0) + (s.dance ? -2.4 + Math.sin(t * 14) * 0.3 : 0), 0, 0.12 + air * 0.5); this.r('foreL', -0.3 - v * 0.4, 0, 0); }
  if (laugh) this.r('armL', -0.2, 0.6, -0.5);
  // the right arm holds the tool: carried on the shoulder, swung overhead
  if (s.swing > 0) { const k = 1 - s.swing, w = k < 0.38 ? k / 0.38 : 1 - (k - 0.38) / 0.62, saw = this.toolId === 'saw'; if (saw) { this.r('armR', -0.75 + Math.sin(t * 40) * 0.25, 0, 0); this.r('foreR', -0.2 - Math.sin(t * 40) * 0.25, 0, 0); } else { const up = k < 0.38 ? -2.5 * w : -2.5 + 2.6 * ((k - 0.38) / 0.62) * 1.25; this.r('armR', Math.min(0.35, up), 0.2, -0.15); this.r('foreR', -0.25 - w * 0.3, 0, 0); this.bones.root.rotation.y += (0.5 - w) * 0.25; } } else { this.r('armR', (this.toolId ? -0.75 : 0) - st * (ride ? 0.1 : 0.45) + (s.dance ? -1.6 + Math.sin(t * 14 + 1) * 0.3 : 0), 0, -0.1); this.r('foreR', -0.55, 0, 0); }
  this.r('handR', this.toolId ? 0.25 : 0, 0, 0); if (this.prop) this.prop.rotation.y = t * (4 + v * 26 + air * 30);
  this.face(t, s.hurt ? 1 : s.swing > 0 ? -0.6 : 0.2, laugh * 0.9 + (s.ko ? 1 : 0));
}

// ---------------------------------------------------------------- Puff, the blue pufferfish
const BLUE = '#2f8fe6', DEEP = '#1a4fb0', SUN = '#ffb03a', PALE = '#f4f8ff', C = [0, 1.22, 0], R = [0.82, 0.76, 0.86];
const PUFF = {
  cell: 0.04, colorSoft: 0.012, weightSoft: 0.07,
  bones: { root: [null, 0, 0.75, 0], body: ['root', ...C], jaw: ['body', 0, 1.02, 0.6], tail1: ['body', 0, 1.24, -0.72], tail: ['tail1', 0, 1.28, -1.08], finL: ['body', 0.76, 1.2, 0.12], finR: ['body', -0.76, 1.2, 0.12], dorsal: ['body', 0, 1.9, -0.3], legL: ['root', 0.27, 0.58, 0.02], legR: ['root', -0.27, 0.58, 0.02], footL: ['legL', 0.29, 0.26, 0.02], footR: ['legR', -0.29, 0.26, 0.02] },
  prims: [
    { b: 'body', p: C, r: R, c: BLUE },
    { b: 'body', p: [0.34, 1.62, 0.5], r: [0.3, 0.27, 0.27], c: BLUE, k: 0.12, mx: 1 }, // brows
    { b: 'body', p: [0, 1.17, 0.76], r: [0.34, 0.2, 0.25], c: SUN, k: 0.12, det: 0.3 }, { b: 'jaw', p: [0, 0.98, 0.74], r: [0.28, 0.12, 0.22], c: SUN, k: 0.05, det: 0.3 }, // lips
    { b: 'body', p: [0.5, 1.1, 0.6], r: [0.2, 0.17, 0.16], c: '#5fb4f5', k: 0.14, mx: 1 }, // cheeks
    { b: 'tail1', t: 'c', p: [0, 1.24, -0.7], q: [0, 1.28, -1.1], r: 0.27, r2: 0.13, c: BLUE, k: 0.2 },
    ...[-2, -1, 0, 1, 2].map((i) => ({ b: 'tail', t: 'c', p: [0, 1.28, -1.08], q: [0, 1.28 + i * 0.19, -1.6 + Math.abs(i) * 0.05], r: 0.055, r2: 0.075, c: i % 2 ? SUN : '#ff8a2b', k: 0.05, det: 0.3 })),
    ...[-1, 0, 1, 2].map((i) => ({ b: 'finL', t: 'c', p: [0.76, 1.2, 0.12], q: [1.26 - Math.abs(i - 0.5) * 0.05, 1.16 + i * 0.13, 0.0 - i * 0.05], r: 0.06, r2: 0.065, c: i % 2 ? '#ff8a2b' : SUN, k: 0.05, det: 0.3, mx: 1 })),
    ...[0, 1, 2, 3].map((i) => ({ b: 'dorsal', t: 'c', p: [0, 1.88 - i * 0.02, -0.12 - i * 0.13], q: [0, 2.3 - i * 0.06, -0.3 - i * 0.17], r: 0.06, r2: 0.055, c: i % 2 ? '#ff8a2b' : SUN, k: 0.06, det: 0.3 })),
    { b: 'legL', t: 'c', p: [0.27, 0.62, 0.02], q: [0.29, 0.26, 0.02], r: 0.14, r2: 0.12, c: DEEP, k: 0.06, mx: 1 },
    { op: 'sub', p: [0, 1.07, 0.98], r: [0.25, 0.05, 0.36], k: 0.04 },
    { op: 'sub', p: [0.09, 1.3, 0.985], r: 0.022, k: 0.02, mx: 1 },
    { op: 'paint', p: [0, 0.52, 0.12], r: [0.86, 0.5, 0.9], c: PALE, soft: 0.07 },
    { op: 'paint', p: [0, 1.07, 0.92], r: [0.23, 0.045, 0.3], c: '#8c1f3f', soft: 0.015 },
    ...[[0.4, 1.86, -0.1, 0.15], [0.62, 1.62, 0.02, 0.11], [0.2, 1.92, 0.22, 0.09], [0.62, 1.5, -0.4, 0.15], [0.34, 1.72, -0.55, 0.11], [0.75, 1.32, -0.2, 0.09], [0.42, 1.3, -0.72, 0.1], [0.8, 1.42, 0.2, 0.07], [0.14, 1.56, -0.76, 0.08], [0.13, 1.3, -0.98, 0.07]].map(([x, y, z, r]) => ({ op: 'paint', p: [x, y, z], r, c: DEEP, soft: 0.02, mx: 1 })),
    { op: 'paint', p: [0.6, 1.1, 0.72], r: [0.11, 0.075, 0.12], c: '#ff8fb0', soft: 0.05, mx: 1 },
  ],
};
// every spike sits on the ellipsoid of the body, but not on the face, the tail or under the swim ring
const SPIKES = (() => { const l = [], n = 190, V = new THREE.Vector3(); for (let i = 0; i < n; i++) { const y = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), x = Math.cos(a) * q, z = Math.sin(a) * q; if (z > 0.42 && y < 0.92 || z < -0.86 || y < -0.44 || (Math.abs(x) > 0.88 && Math.abs(z - 0.1) < 0.25 && Math.abs(y) < 0.3) || (Math.abs(x) < 0.12 && y > 0.6)) continue; V.set(x / R[0], y / R[1], z / R[2]).normalize(); l.push({ p: [x * R[0], y * R[1], z * R[2]], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.clone()) }); } return l; })();

export function makePuffer() {
  const r = new Rig('puffer', PUFF, skin('shark', { clearcoat: 0.7, clearcoatRoughness: 0.2, rim: 0.55 }));
  r.eye('body', { r: 0.235, color: '#19b38a', lid: '#2a80d2' }, 0.33, 1.63, 0.62, [-0.08, 0.3, 0]);
  const white = plain('#fffdf0', { roughness: 0.18, clearcoat: 1 }), tooth = (w, h) => { const s = new THREE.Shape(), k = 0.02; s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h + k); s.quadraticCurveTo(w / 2, -h, w / 2 - k, -h); s.lineTo(-w / 2 + k, -h); s.quadraticCurveTo(-w / 2, -h, -w / 2, -h + k); return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }); };
  r.pair('body', () => mesh(tooth(0.1, 0.115), white), 0.055, 1.12, 0.93); r.add('jaw', mesh(tooth(0.14, 0.06).rotateX(Math.PI), white), 0, 1.0, 0.94);
  // retracted, the spikes are studs; animPuffer() pushes them out
  const sp = (r.spikes = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.3, 8).translate(0, 0.12, 0), plain('#ffe9b8', { roughness: 0.3, clearcoat: 0.8 }), SPIKES.length)); sp.castShadow = true; sp.frustumCulled = false; r.bones.body.add(sp); r.puffed = -1;
  // a swim ring shaped like a donut: this fish takes no chances
  const ring = new THREE.Group(), dough = det('bread', '#dd9a4e', { scale: 2, roughness: 0.6 }), ice = plain('#ff6fb0', { roughness: 0.16, clearcoat: 1 }); ring.add(mesh(new THREE.TorusGeometry(0.67, 0.165, 18, 64).rotateX(Math.PI / 2), dough));
  // the icing covers the top and runs down in drips, to a thin edge
  const top = new THREE.TorusGeometry(0.67, 0.178, 18, 120), P = top.attributes.position; for (let j = 0, q = 0; j <= 18; j++) for (let i = 0; i <= 120; i++, q++) { const u = (i / 120) * Math.PI * 2, d = 0.22 + Math.sin(u * 9) * 0.16 + Math.sin(u * 5 + 1) * 0.12, w = Math.PI - d + ((Math.PI + 2 * d) * j) / 18, k = j % 18 ? 0.178 : 0.158, m = 0.67 + k * Math.cos(w); P.setXYZ(q, m * Math.cos(u), m * Math.sin(u), k * Math.sin(w)); } top.rotateX(Math.PI / 2).computeVertexNormals(); ring.add(mesh(top, ice));
  const cols = ['#ffe23f', '#59e0ff', '#ffffff', '#8be04e', '#ff9a3c'], S = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.014, 0.055, 3, 6), new THREE.MeshStandardMaterial({ roughness: 0.35 }), 90), o = new THREE.Object3D(), col = new THREE.Color(); for (let i = 0; i < 90; i++) { const a = i * 2.39996, b = 0.35 + ((i * 7) % 11) * 0.17, q = 0.67 + Math.cos(b) * 0.181; o.position.set(Math.sin(a) * q, Math.sin(b) * 0.181, Math.cos(a) * q); o.rotation.set(Math.PI / 2, 0, i * 1.7); o.updateMatrix(); S.setMatrixAt(i, o.matrix); S.setColorAt(i, col.set(cols[i % 5])); } ring.add(S);
  r.add('body', ring, 0, 0.69, 0.02); ring.rotation.x = 0.06; r.ring = ring;
  // yellow wellies
  const rub = plain('#ffc928', { roughness: 0.2, clearcoat: 1 }), sole = plain('#c8412e', { roughness: 0.7 });
  r.pair('footL', () => { const g = new THREE.Group(); g.add(mesh(lathe([[0.17, 0.4], [0.165, 0.36], [0.145, 0.2], [0.155, 0.06], [0.0, 0.05]], 28), rub), mesh(new THREE.TorusGeometry(0.165, 0.025, 10, 28).rotateX(Math.PI / 2), sole, 0, 0.4, 0), mesh(new THREE.SphereGeometry(0.17, 24, 16).scale(0.95, 0.72, 1.35), rub, 0, 0.12, 0.13), mesh(new THREE.CylinderGeometry(0.165, 0.17, 0.05, 28).scale(1, 1, 1.45), sole, 0, 0.025, 0.09)); return g; }, 0.29, 0, 0.0);
  r.animate = animPuffer; r.height = 2.3; return r;
}

function animPuffer(s, t) {
  const v = Math.min(1.6, (s.speed || 0) / 9), run = s.phase * 1.15, air = s.ground ? 0 : 1, laugh = s.laugh ? 1 : 0, spin = s.swing > 0 ? 1 - s.swing : 0, dt = Math.min(0.1, Math.max(0, t - (this.lt ?? t))); this.lt = t;
  // round and spiky in a blink, then slowly out of air again
  const want = s.ko ? 0 : s.dash || s.glide || laugh || s.hurt || spin ? 1 : 0; this.air = (this.air || 0) + (want - (this.air || 0)) * Math.min(1, dt * (want ? 18 : 5)); const a = this.air;
  if (Math.abs(a - this.puffed) > 0.004) { this.puffed = a; const o = this.o3 || (this.o3 = new THREE.Object3D()); SPIKES.forEach((q, i) => { o.position.set(...q.p); o.quaternion.copy(q.q); o.scale.set(0.75 + a * 0.35, 0.42 + a * 0.95 + (i % 3) * 0.05, 0.75 + a * 0.35); o.updateMatrix(); this.spikes.setMatrixAt(i, o.matrix); }); this.spikes.instanceMatrix.needsUpdate = true; }
  const wob = Math.sin(t * 2.4) * 0.014, k = 1 + a * 0.24 + laugh * Math.sin(t * 26) * 0.04; this.bones.body.scale.set(k + wob, k - wob, k + wob);
  this.p('root', 0, Math.abs(Math.sin(run)) * 0.13 * v + (s.ground ? 0 : s.glide ? Math.sin(t * 5) * 0.06 : 0) + (s.dance ? Math.abs(Math.sin(t * 7)) * 0.2 : 0) + laugh * Math.abs(Math.sin(t * 13)) * 0.15, 0); this.p('body', 0, a * 0.13, 0);
  this.r('root', v * 0.1 - laugh * 0.3 + (s.dash ? 0.3 : 0) - (s.hurt ? 0.3 : 0), 0, (s.lean || 0) * 0.25 + Math.sin(run) * 0.09 * v); this.r('body', 0, spin * Math.PI * 2 + (s.dance ? Math.sin(t * 3.5) * 0.7 : 0) + (s.dizzy ? Math.sin(t * 7) * 0.4 : 0), s.dizzy ? Math.sin(t * 9) * 0.2 : 0);
  const chomp = s.chomp ? Math.abs(Math.sin(s.chomp * 22)) : 0; this.r('jaw', 0.03 + Math.max(0, Math.sin(t * 2.4)) * 0.06 + chomp * 0.5 + laugh * (0.3 + 0.2 * Math.sin(t * 26)) + (s.hurt ? 0.4 : 0), 0, 0);
  const f = t * (4 + v * 7); this.r('tail1', 0, Math.sin(f) * (0.2 + v * 0.2), 0); this.r('tail', 0, Math.sin(f - 0.9) * (0.35 + v * 0.3), 0); this.r('dorsal', -v * 0.12 - a * 0.1, 0, Math.sin(f - 0.4) * 0.09);
  const flap = Math.sin(t * (air || laugh || s.dance ? 26 : 5 + v * 9)) * (0.25 + (air + laugh) * 0.45); this.r('finL', 0, -0.25 - (s.dash ? 0.6 : 0), flap); this.r('finR', 0, 0.25 + (s.dash ? 0.6 : 0), -flap);
  const st = Math.sin(run) * 0.95 * v, w = Math.sin(t * 9) * 0.3 * a; this.r('legL', air ? 0.45 + w : -st, 0, 0); this.r('legR', air ? 0.1 - w : st, 0, 0); this.r('footL', air ? 0.3 : Math.max(0, st) * 0.4, 0, 0); this.r('footR', air ? 0.3 : Math.max(0, -st) * 0.4, 0, 0); this.ring.rotation.z = Math.sin(run) * 0.06 * v;
  this.face(t, spin ? -0.6 : s.hurt || s.glide ? 1 : 0.3, laugh * 0.8 + (s.ko ? 1 : 0));
}

// ---------------------------------------------------------------- tools (held at the origin, pointing up)
export function makeTool(id) {
  const g = new THREE.Group(), wood = det('metal', '#b07a42', { metalness: 0, roughness: 0.7, scale: 1.6, bump: 2 }), st = metal('#cfd8e6'), grip = det('velvet', '#d62839', { roughness: 0.7, scale: 3 }), H = (len, y = 0.2) => { g.add(mesh(new THREE.CapsuleGeometry(0.036, len, 5, 12), wood, 0, y, 0), mesh(new THREE.CapsuleGeometry(0.045, 0.2, 5, 12), grip, 0, y - len / 2 + 0.08, 0)); return y + len / 2; };
  if (id === 'hammer') { const y = H(0.8); g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 20).rotateX(Math.PI / 2), st, 0, y, 0.1), mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.07, 20).rotateX(Math.PI / 2), st, 0, y, 0.25)); for (const x of [-1, 1]) g.add(mesh(new THREE.ConeGeometry(0.045, 0.3, 8).rotateX(-Math.PI / 2 - 0.35).scale(1, 1, 1), st, x * 0.045, y - 0.03, -0.14)); }
  if (id === 'sledge') { const y = H(1.15, 0.32), h = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.52, 8).rotateX(Math.PI / 2), metal('#6f7c92'), 0, y, 0); g.add(h); for (const z of [-0.25, 0.25]) g.add(mesh(new THREE.CylinderGeometry(0.215, 0.215, 0.06, 8).rotateX(Math.PI / 2), metal('#ffb52e'), 0, y, z)); }
  if (id === 'pick') { const y = H(1.0, 0.28); g.add(mesh(tube([[0, -0.2, 0.62], [0, 0.0, 0.35], [0, 0.06, 0], [0, 0.0, -0.35], [0, -0.2, -0.62]], 0.055, 24, 8), st, 0, y, 0), mesh(new THREE.ConeGeometry(0.055, 0.22, 8), st, 0, y - 0.27, 0.69, 2.5), mesh(new THREE.ConeGeometry(0.055, 0.22, 8), st, 0, y - 0.27, -0.69, -2.5), mesh(new THREE.BoxGeometry(0.13, 0.17, 0.17), metal('#ffb52e'), 0, y + 0.03, 0)); }
  if (id === 'spade') { const y = H(0.95, 0.25), s = new THREE.Shape(); s.moveTo(-0.19, 0); s.lineTo(0.19, 0); s.lineTo(0.18, 0.28); s.quadraticCurveTo(0.12, 0.45, 0, 0.52); s.quadraticCurveTo(-0.12, 0.45, -0.18, 0.28); s.closePath(); const b = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }); g.add(mesh(b, st, 0, y - 0.05, 0), mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.22, 12), st, 0, y - 0.02, 0.01), mesh(new THREE.TorusGeometry(0.09, 0.026, 8, 18), wood, 0, -0.33, 0)); }
  if (id === 'saw') { const s = new THREE.Shape(); s.moveTo(-0.1, 0); s.lineTo(0.13, 0); s.lineTo(0.08, 0.95); s.lineTo(-0.1, 0.95); for (let i = 0; i < 16; i++) { s.lineTo(-0.15, 0.93 - i * 0.058); s.lineTo(-0.1, 0.9 - i * 0.058); } s.closePath(); const b = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }); g.add(mesh(b.rotateY(-Math.PI / 2), st, 0.007, 0.16, 0), mesh(new THREE.TorusGeometry(0.11, 0.045, 10, 20).rotateY(Math.PI / 2).scale(1, 1.25, 1), wood, 0, 0.06, 0)); }
  if (id === 'spatula') { const y = H(0.9, 0.24), s = new THREE.Shape(); s.moveTo(-0.17, 0); s.lineTo(0.17, 0); s.lineTo(0.21, 0.46); s.lineTo(-0.21, 0.46); s.closePath(); for (const x of [-0.1, 0, 0.1]) { const q = new THREE.Path(); q.moveTo(x - 0.022, 0.1); q.lineTo(x + 0.022, 0.1); q.lineTo(x + 0.025, 0.37); q.lineTo(x - 0.025, 0.37); q.closePath(); s.holes.push(q); } g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelSize: 0.006, bevelThickness: 0.006 }), metal('#ffd76a'), 0, y, 0, 0.2)); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; }); return g;
}
