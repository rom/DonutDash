// A sculpted, skinned character with accessories bolted to its bones.
import * as THREE from '../../vendor/three/three.module.min.js';
import { sculpt } from './sculpt.js';
import { plain } from './materials.js';

const cache = new Map();
export class Rig {
  constructor(id, spec, material) {
    this.id = id; this.group = new THREE.Group(); this.bones = {}; this.rest = {}; this.bind = {}; this.eyes = []; this.mats = [material];
    let geo = cache.get(id); if (!geo) cache.set(id, (geo = sculpt(spec)));
    const list = [];
    for (const [n, [par, x, y, z]] of Object.entries(spec.bones)) { const b = new THREE.Bone(); b.name = n; this.bind[n] = new THREE.Vector3(x, y, z); const pp = par ? this.bind[par] : new THREE.Vector3(); b.position.set(x - pp.x, y - pp.y, z - pp.z); this.rest[n] = b.position.clone(); if (par) this.bones[par].add(b); else this.root = b; this.bones[n] = b; list.push(b); }
    this.mesh = new THREE.SkinnedMesh(geo, material); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.group.add(this.root); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(list)); this.group.add(this.mesh);
  }
  // position is given in bind space (the coordinates used while sculpting)
  add(bone, obj, x = 0, y = 0, z = 0) { const b = this.bind[bone]; obj.position.set(x - b.x, y - b.y, z - b.z); obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); this.bones[bone].add(obj); return obj; }
  pair(bone, make, x, y, z, rot) { for (const s of [1, -1]) { const o = make(s); this.add(s < 0 ? bone.replace(/L$/, 'R') : bone, o, x * s, y, z); if (rot) o.rotation.set(rot[0], rot[1] * s, rot[2] * s); } }
  eye(bone, o, x, y, z, rot = [0, 0, 0], both = true) { for (const s of both ? [1, -1] : [1]) { const e = makeEye(o); e.side = s; this.add(both && s < 0 ? bone.replace(/L$/, 'R') : bone, e.group, x * s, y, z); e.group.rotation.set(rot[0], rot[1] * s, rot[2] * s); this.eyes.push(e); } }
  r(bone, x = 0, y = 0, z = 0) { const b = this.bones[bone]; if (b) b.rotation.set(x, y, z); }
  p(bone, x = 0, y = 0, z = 0) { const b = this.bones[bone], r = this.rest[bone]; if (b) b.position.set(r.x + x, r.y + y, r.z + z); }
  // blinking and looking around. mood: -1 angry .. 1 surprised
  face(t, mood = 0, shut = 0) {
    const c = (t * 0.31 + this.id.length * 0.37) % 1, blink = c > 0.965 ? Math.sin(((c - 0.965) / 0.035) * Math.PI) : 0, lx = Math.sin(t * 0.7) * Math.sin(t * 1.9) * 0.22;
    for (const e of this.eyes) e.set(Math.max(blink, shut), mood, lx);
  }
  flash(v) { for (const m of this.mats) if (m.emissive) { m.emissive.setRGB(v, v * 0.45, v * 0.35); } }
  dispose() { this.mesh.skeleton.dispose(); }
}

const irisTex = new Map();
function iris(color, slit) {
  const k = color + slit; if (irisTex.has(k)) return irisTex.get(k);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), h = S / 2, C = new THREE.Color(color);
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, S, S);
  const v = g.createRadialGradient(h, h, 60, h, h, 128); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(190,120,120,.35)'); g.fillStyle = v; g.fillRect(0, 0, S, S);
  const css = (k) => { const q = C.clone().multiplyScalar(k); return '#' + q.getHexString(); };
  const gr = g.createRadialGradient(h, h + 14, 8, h, h, 72); gr.addColorStop(0, css(2.2)); gr.addColorStop(0.6, css(1)); gr.addColorStop(1, css(0.25)); g.fillStyle = gr; g.beginPath(); g.arc(h, h, 72, 0, 7); g.fill();
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.283, r = 50 + ((i * 37) % 20); g.strokeStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(h + Math.cos(a) * 28, h + Math.sin(a) * 28); g.lineTo(h + Math.cos(a) * r, h + Math.sin(a) * r); g.stroke(); }
  g.lineWidth = 7; g.strokeStyle = css(0.12); g.beginPath(); g.arc(h, h, 71, 0, 7); g.stroke();
  g.fillStyle = '#05050a'; g.beginPath(); g.ellipse(h, h, slit ? 13 : 38, slit ? 58 : 38, 0, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(h - 26, h - 30, 15, 0, 7); g.fill(); g.globalAlpha = 0.6; g.beginPath(); g.arc(h + 24, h + 26, 7, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; irisTex.set(k, t); return t;
}
const ballGeo = (() => { let g; return () => { if (g) return g; g = new THREE.SphereGeometry(1, 28, 20); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const f = p.getZ(i) > -0.2 ? 0.5 : 0.71; uv.setXY(i, 0.5 + p.getX(i) * f, 0.5 + p.getY(i) * f); } return g; }; })();
const lidGeo = (() => { let g; return () => (g = g || new THREE.SphereGeometry(1.07, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)); })();
export function makeEye({ r = 0.2, color = '#3a7bd5', lid = '#667788', slit = false, glow = 0 }) {
  const group = new THREE.Group(), turn = new THREE.Group(), tex = iris(color, slit);
  const ball = new THREE.Mesh(ballGeo(), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, emissive: glow ? color : 0x000000, emissiveMap: glow ? tex : null, emissiveIntensity: glow })); turn.add(ball); group.add(turn);
  const lm = plain(lid, { roughness: 0.55, side: THREE.DoubleSide }), top = new THREE.Mesh(lidGeo(), lm), bot = new THREE.Mesh(lidGeo(), lm); const tp = new THREE.Group(), bp = new THREE.Group(); tp.add(top); bp.add(bot); group.add(tp, bp); group.scale.setScalar(r);
  const e = { group, side: 1, set(shut, mood, look) { turn.rotation.set(0, look, 0); tp.rotation.set(-0.95 + shut * 1.35 + (mood < 0 ? -mood * 0.42 : 0), 0, mood < 0 ? -e.side * mood * -0.5 : 0); bp.rotation.set(Math.PI + 1.05 - shut * 0.85, 0, 0); } };
  e.set(0, 0, 0); return e;
}
export const mesh = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };
// points may run in either direction; the outside always faces out
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const tube = (pts, r, seg = 24, rs = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed), seg, r, rs, closed);
