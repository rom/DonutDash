// The game simulation. No rendering, no DOM: it runs in the browser at a
// fixed 60 Hz and in Node for the tests. Things that happened during a step
// are appended to `events`, which the view turns into sound and effects.
import { rng, clamp, lerp, angDiff, turnTo, dist2, TAU } from './util.js';
import { DIFFS, LEVELS, WORLDS, MONSTERS, TOOLS, TOOL_IDS, FOODS, FOOD_PTS, BREAKABLES, ROBOTS, ROBOT_COST, CHARS, RACERS, BOSSES, timeLimit } from './data.js';
import { makeWorld } from './world.js';
import { spawnBoss, stepBoss } from './bosses.js';

export const DT = 1 / 60;
const G = 28;
export const NOINPUT = { mx: 0, mz: 0, steer: 0, brake: false, jump: false, dash: false, tool: false, laugh: false, next: false, prev: false };

export class Game {
  // opts: level (1-based) or a custom level object, diff, players[{char,name,stats,ctl}], seed, net
  constructor(opts) {
    this.levelNo = typeof opts.level === 'number' ? opts.level : opts.levelNo || 1;
    this.level = typeof opts.level === 'number' ? LEVELS[opts.level - 1] : opts.level;
    this.diffId = opts.diff || 'normal';
    this.diff = DIFFS[this.diffId];
    this.seed = opts.seed || 1000 + this.levelNo * 77;
    this.net = opts.net || null; // online: no monsters, food is confirmed by the server
    this.scenery = !!opts.scenery; // backdrop for menus and films: food, nothing else
    this.rnd = rng(this.seed ^ 0x5bd1e995);
    this.world = makeWorld(this.level, this.seed);
    this.time = 0; this.state = 'play'; this.score = 0; this.eaten = 0; this.kills = 0; this.count = 0; this.combo = 0; this.comboT = 0;
    this.lives = opts.lives || this.diff.lives;
    this.events = []; this.players = []; this.monsters = []; this.foods = []; this.props = []; this.parts = [];
    this.robots = []; this.shots = []; this.hazards = []; this.minis = []; this.hearts = []; this.boss = null; this.pad = null;
    this.nid = 1; this.unlocked = opts.unlocked || this.levelNo; this.result = null; this.places = 0;
    this.scale = 1 + (this.levelNo - 1) * 0.045;
    const g = this.goal = this.level.goal;
    const coop = opts.players.length > 1 && !opts.versus ? 1.25 : 1;
    this.target = g === 'feast' || g === 'fight' || g === 'smash' ? Math.max(1, Math.round(this.level.target * this.diff.target * coop)) : this.level.target || 0;
    this.limit = timeLimit(this.level, this.diffId); this.quick = Math.round((this.level.time || 0) * this.diff.time);
    this.left = this.limit;
    opts.players.forEach((p, i) => this.addPlayer(p, i, opts.players.length));
    this.populate();
  }

  addPlayer(o, i = this.players.length, n = i + 1) {
    const c = CHARS[o.char] || CHARS.duo, st = o.stats || { strength: 10, stamina: 100, hp: 0 }, w = this.world, s = w.start;
    const off = (i - (n - 1) / 2) * 2.4;
    const p = {
      id: o.id || 'p' + i, idx: i, kind: 'player', char: CHARS[o.char] ? o.char : 'duo', name: o.name || '', ctl: o.ctl || 'input', c,
      x: s.x + Math.cos(s.a) * off, z: s.z - Math.sin(s.a) * off, y: 0, vx: 0, vz: 0, vy: 0, a: s.a, r: c.r,
      hpMax: Math.round(c.hp + st.hp), stMax: st.stamina, strength: st.strength, power: 0.7 + st.strength * 0.03,
      laugh: 0, laughT: 0, tool: 0, swing: 0, swingT: 0, dashT: 0, inv: 1.5, stun: 0, ground: true, jumps: 0, chompT: 0, parts: 0, build: 0, hurtT: 0, speed: 0,
      prevIn: {}, tools: c.tools ? TOOL_IDS.filter((t) => TOOLS[t].unlock <= this.unlocked) : [], eaten: 0, score: 0, boost: 0, lap: 0, ti: 0, prog: 0, done: 0, place: 0, npc: !!o.npc, model: o.model, skill: o.skill || 1,
    };
    p.hp = p.hpMax; p.st = p.stMax; p.y = w.height(p.x, p.z);
    if (w.track) this.gridStart(p, i);
    this.players.push(p);
    return p;
  }

  gridStart(p, i) {
    const t = this.world.track, back = 4 + Math.floor(i / 2) * 4, s = t.at(-back), side = i % 2 ? 2.4 : -2.4;
    p.x = s.x + Math.cos(s.a) * side; p.z = s.z - Math.sin(s.a) * side; p.a = s.a; p.ti = (t.M - back) % t.M; p.lap = -1; p.y = this.world.height(p.x, p.z);
  }

  populate() {
    const { rnd, world: w, level: L } = this;
    if (this.goal === 'race') {
      this.laps = L.laps;
      if (!this.net) for (let i = 0; i < 5; i++) this.addPlayer({ char: 'meg', npc: true, ctl: 'npc', model: RACERS[i], name: RACERS[i], skill: this.diff.race * (0.93 + 0.022 * i) }, this.players.length);
      const T = w.track;
      for (let i = 14; i < T.M - 8; i += 11) {
        const s = T.at(i), k = i % 44 === 3 ? 0 : 1, off = rnd.range(-4.5, 4.5);
        for (let j = 0; j < 1 + k; j++) { const q = T.at(i + j * 2); this.addFood(q.x + Math.cos(s.a) * off, q.z - Math.sin(s.a) * off); }
      }
      this.pads = []; this.goos = [];
      for (let i = 40; i < T.M - 20; i += 62) { const s = T.at(i + rnd.int(-8, 8)), o = rnd.range(-3, 3); this.pads.push({ x: s.x + Math.cos(s.a) * o, z: s.z - Math.sin(s.a) * o, a: s.a, h: s.h }); }
      for (let i = 70; i < T.M - 20; i += 85) { const s = T.at(i + rnd.int(-8, 8)), o = rnd.range(-4, 4); this.goos.push({ x: s.x + Math.cos(s.a) * o, z: s.z - Math.sin(s.a) * o, r: 1.8, h: s.h }); }
      this.state = 'count'; this.countT = this.net ? Infinity : 3.6; // online the server says when
      return;
    }
    if (this.net) { this.state = 'count'; this.countT = Infinity; this.foodCap = 46; for (let i = 0; i < 46; i++) this.spawnFood(); return; } // 46: see internal/server/rooms.go
    if (this.scenery) { this.foodCap = 30; for (let i = 0; i < 30; i++) this.spawnFood(); return; }
    const nFood = this.goal === 'feast' ? Math.round(clamp(this.target * 0.6, 20, 46)) : this.goal === 'boss' ? 9 : 20;
    this.foodCap = nFood;
    for (let i = 0; i < nFood; i++) this.spawnFood();
    for (let i = 0; i < (this.goal === 'boss' ? 8 : this.goal === 'robots' ? 14 : 7); i++) this.spawnPart();
    if (this.goal === 'smash') for (let i = 0; i < this.target + 5; i++) this.spawnProp();
    else if (this.goal !== 'boss') for (let i = 0; i < 9; i++) this.spawnProp();
    if (this.goal === 'rescue') for (let i = 0; i < this.target; i++) { const p = w.randomSpot(rnd, 6, 22); this.minis.push({ id: this.nid++, x: p.x, z: p.z, y: w.height(p.x, p.z), a: rnd() * TAU, by: null, t: 0, speed: 0 }); }
    { const s = w.start, a = s.a + 2.2, d = this.goal === 'boss' ? 9 : 11; const q = { x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d }; w.clamp(q, 5); w.obstacles = w.obstacles.filter((o) => dist2(o, q) > 4); this.pad = { ...q, y: w.height(q.x, q.z), r: 2.4 }; }
    {
      if (this.goal === 'boss') this.boss = spawnBoss(this, L.boss);
      else for (let i = 0; i < this.monsterCap(); i++) this.spawnMonster();
    }
  }

  monsterCap() { const b = this.goal === 'fight' ? 7 : 4; return Math.round((b + this.levelNo * 0.11) * clamp(this.diff.hp, 0.7, 1.4)); }
  foodType() { const f = this.level.food; return f === 'mix' ? this.rnd.pick(FOODS) : f; }
  addFood(x, z, type, vy = 0) { const f = { id: this.nid++, x, z, y: 0, type: type || this.foodType(), born: this.time, pull: 0, vy }; f.y = this.world.height(x, z) + 1; this.foods.push(f); return f; }
  spawnFood() { const p = this.world.randomSpot(this.rnd, 3), gold = this.rnd() < 0.035; return this.addFood(p.x, p.z, gold && !this.net ? 'golden' : undefined); }
  spawnPart(x, z) { const p = x === undefined ? this.world.randomSpot(this.rnd, 4, 6) : { x, z }; this.parts.push({ id: this.nid++, x: p.x, z: p.z, y: this.world.height(p.x, p.z) + 0.8, v: this.rnd.int(0, 2) }); }
  spawnProp() {
    const kinds = Object.keys(BREAKABLES), kind = this.rnd.pick(kinds), p = this.world.randomSpot(this.rnd, 5, 10), b = BREAKABLES[kind];
    const o = { id: this.nid++, x: p.x, z: p.z, y: this.world.height(p.x, p.z), kind, r: b.r, hp: b.hp * (1 + this.levelNo * 0.02), a: this.rnd() * TAU, hitT: 0 };
    o.hpMax = o.hp; this.props.push(o);
  }
  spawnMonster(type, x, z) {
    const w = this.world, kinds = WORLDS[this.level.world].monsters; type = type || this.rnd.pick(kinds);
    let p = { x, z };
    if (x === undefined) for (let i = 0; i < 12; i++) { p = w.randomSpot(this.rnd, 5, 10); if (this.players.every((q) => q.npc || dist2(p, q) > 20)) break; }
    const m = MONSTERS[type], hp = m.hp * this.scale * this.diff.hp;
    const o = { id: this.nid++, kind: 'monster', type, x: p.x, z: p.z, y: w.height(p.x, p.z), vx: 0, vz: 0, vy: 0, a: this.rnd() * TAU, r: m.r, hp, hpMax: hp, m, st: 'idle', t: this.rnd() * 2, stun: 0, hitT: 0, wa: this.rnd() * TAU, home: { x: p.x, z: p.z }, spawnT: 0.6, cd: 1 };
    if (m.ai === 'fly' || m.ai === 'shootfly') o.y += 2.5;
    this.monsters.push(o); return o;
  }

  emit(t, d = {}) { this.events.push({ t, ...d }); }
  humans() { return this.players.filter((p) => !p.npc && p.ctl !== 'remote'); }
  nearestPlayer(e, max = 1e9) { let b = null, bd = max; for (const p of this.players) { if (p.npc || p.dead || p.ctl === 'remote') continue; const d = dist2(e, p); if (d < bd) { bd = d; b = p; } } return b; }

  step(inputs, dt = DT) {
    if (this.state === 'win' || this.state === 'lose') { this.overT = (this.overT || 0) + dt; for (const p of this.players) this.idlePhysics(p, dt); return; }
    if (this.state === 'count') { const c = Math.ceil(this.countT); this.countT -= dt; if (Math.ceil(this.countT) !== c && this.countT > 0) this.emit('beep'); if (this.countT <= 0) { this.state = 'play'; this.emit('go'); } return; }
    this.time += dt;
    if (this.limit) {
      const s = Math.ceil(this.left); this.left -= dt;
      if (this.left <= 10 && Math.ceil(this.left) !== s) this.emit('tick');
      if (this.left <= 0 && !this.net) return this.lose('time');
    }
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    this.players.forEach((p, i) => {
      if (p.ctl === 'remote') return this.stepRemote(p, dt);
      const inp = (p.npc ? this.npcInput(p, dt) : inputs[i]) || NOINPUT;
      if (this.world.track) this.stepRacer(p, inp, dt); else this.stepPlayer(p, inp, dt);
    });
    if (this.world.track) this.rank();
    for (const m of this.monsters) this.stepMonster(m, dt);
    this.monsters = this.monsters.filter((m) => !m.dead);
    if (this.boss) stepBoss(this, this.boss, dt);
    this.stepShots(dt); this.stepHazards(dt); this.stepItems(dt); this.stepRobots(dt); this.stepMinis(dt); this.spawner(dt); this.checkGoal();
  }

  idlePhysics(p, dt) { const g = this.world.height(p.x, p.z); p.vy -= G * dt; p.y = Math.max(g, p.y + p.vy * dt); if (p.y === g) p.vy = 0; p.speed *= 0.9; p.x += p.vx * dt * 0.3; p.z += p.vz * dt * 0.3; p.vx *= 0.92; p.vz *= 0.92; this.world.clamp(p, p.r); p.swing = Math.max(0, p.swing - dt); p.laughT = Math.max(0, p.laughT - dt); p.dashT = 0; }

  // --- players ----------------------------------------------------------------
  edges(p, inp) { const e = {}; for (const k of ['jump', 'dash', 'tool', 'laugh', 'next', 'prev']) { e[k] = inp[k] && !p.prevIn[k]; p.prevIn[k] = inp[k]; } return e; }

  timers(p, dt) {
    p.inv = Math.max(0, p.inv - dt); p.hurtT = Math.max(0, p.hurtT - dt); p.chompT = Math.max(0, p.chompT - dt); p.laughT = Math.max(0, p.laughT - dt); p.boost = Math.max(0, p.boost - dt);
    p.st = Math.min(p.stMax, p.st + (14 + p.stMax * 0.06) * dt); p.stun = Math.max(0, p.stun - dt);
  }

  stepPlayer(p, inp, dt) {
    const w = this.world, e = this.edges(p, inp);
    this.timers(p, dt);
    if (p.dead) { p.dead -= dt; if (p.dead <= 0) this.respawn(p); return; }
    if (p.stun > 0) inp = NOINPUT;
    let mx = inp.mx, mz = inp.mz; const mag = Math.hypot(mx, mz); if (mag > 1) { mx /= mag; mz /= mag; }
    const sp = p.c.speed * (p.laughT > 0 ? 0.6 : 1);
    if (p.dashT > 0) {
      p.dashT -= dt; p.vx = Math.sin(p.a) * 25; p.vz = Math.cos(p.a) * 25; this.dashHits(p);
      if (p.dashT <= 0) { p.vx *= 0.4; p.vz *= 0.4; }
    } else {
      const k = Math.min(1, dt * (p.ground ? 11 : 5));
      p.vx = lerp(p.vx, mx * sp, k); p.vz = lerp(p.vz, mz * sp, k);
      if (mag > 0.1) p.a = turnTo(p.a, Math.atan2(mx, mz), dt * 11);
      if (e.dash && p.st >= 25 && !p.stun) { p.st -= 25; p.dashT = 0.32; p.dashHit = new Set(); if (mag > 0.1) p.a = Math.atan2(mx, mz); p.inv = Math.max(p.inv, 0.4); this.emit('dash', { p }); }
    }
    if (e.jump && !p.stun) {
      if (p.ground) { p.vy = p.c.jump; p.ground = false; p.jumps = 1; this.emit('jump', { p }); } else if (p.jumps < 2) { p.vy = p.c.jump * 0.85; p.jumps = 2; this.emit('jump', { p, dbl: true }); }
    }
    p.glide = !!p.c.float && !!inp.jump && !p.ground && p.vy < 0;
    this.toolInput(p, inp, e, dt);
    if (e.laugh && p.laugh >= 100 && !p.stun) this.doLaugh(p);
    this.move(p, dt);
    p.speed = Math.hypot(p.vx, p.vz);
    // building robots: stand on the workshop pad with enough parts
    if (this.pad && p.parts >= ROBOT_COST && dist2(p, this.pad) < this.pad.r + 0.5) {
      p.build += dt; if (!p.hammering) { p.hammering = 0; }
      p.hammering -= dt; if (p.hammering <= 0) { p.hammering = 0.3; this.emit('build', { p }); }
      if (p.build >= 1.5) { p.build = 0; p.parts -= ROBOT_COST; this.makeRobot(p); }
    } else p.build = 0;
  }

  move(p, dt) {
    const w = this.world;
    p.x += p.vx * dt; p.z += p.vz * dt;
    // two heroes in the same level do not stand inside each other
    if (!w.track) for (const q of this.players) if (q !== p && !q.dead && !p.dead && Math.abs(q.y - p.y) < 2) { const d = dist2(p, q) || 0.01, m = (p.r + q.r) * 0.95 - d; if (m > 0) { p.x += ((p.x - q.x) / d || 1) * m * 0.5; p.z += ((p.z - q.z) / d) * m * 0.5; } }
    this.collide(p); w.clamp(p, p.r);
    const g = w.height(p.x, p.z);
    p.vy -= G * dt; if (p.glide) p.vy = Math.max(p.vy, -p.c.float); p.y += p.vy * dt;
    if (p.y <= g || (p.ground && p.y - g < 0.5 && p.vy <= 0)) { if (!p.ground && p.vy < -6) this.emit('land', { p, v: p.vy }); p.y = g; p.vy = 0; p.ground = true; p.jumps = 0; } else p.ground = false;
  }

  collide(e) {
    for (const o of this.world.obstacles) { const dx = e.x - o.x, dz = e.z - o.z, rr = o.r + e.r * 0.8; if (Math.abs(dx) > rr || Math.abs(dz) > rr) continue; const d = Math.hypot(dx, dz); if (d < rr && d > 1e-4) { e.x = o.x + (dx / d) * rr; e.z = o.z + (dz / d) * rr; e.bump = true; } }
    for (const o of this.props) { const dx = e.x - o.x, dz = e.z - o.z, rr = o.r * 0.9 + e.r * 0.8, d = Math.hypot(dx, dz); if (d < rr && d > 1e-4 && e.y < o.y + 1.8) { e.x = o.x + (dx / d) * rr; e.z = o.z + (dz / d) * rr; e.bump = true; } }
  }

  toolInput(p, inp, e, dt) {
    if (p.tools.length > 1) { if (e.next) { p.tool = (p.tool + 1) % p.tools.length; this.emit('tool', { p }); } if (e.prev) { p.tool = (p.tool + p.tools.length - 1) % p.tools.length; this.emit('tool', { p }); } }
    if (p.swing > 0) {
      p.swing -= dt; const T = p.swingLen;
      if (!p.struck && p.swing < T * 0.55) { p.struck = true; this.strike(p); }
    } else if (inp.tool && !p.stun) {
      const t = this.toolOf(p); p.swingLen = p.swing = t.time; p.struck = false; p.swingN = (p.swingN || 0) + 1; this.emit('swing', { p, tool: p.tools[p.tool] || 'bite' });
    }
  }
  toolOf(p) { return p.tools.length ? TOOLS[p.tools[p.tool]] : p.c.attack || { dmg: 20, time: 0.36, reach: 3.1, arc: 1.2, vs: { rock: 1.5, crate: 2, mound: 2, log: 2 } }; }

  inArc(p, o, reach, arc) { const d = dist2(p, o); if (d > reach + (o.r || 0)) return false; return d < 1.4 || Math.abs(angDiff(p.a, Math.atan2(o.x - p.x, o.z - p.z))) < arc; }

  strike(p) {
    const t = this.toolOf(p); let hit = false;
    for (const m of this.monsters) if (Math.abs(m.y - p.y) < 4 && this.inArc(p, m, t.reach, t.arc)) { this.hurtMonster(m, t.dmg * p.power, p, 9); hit = true; }
    for (const o of [...this.props]) if (this.inArc(p, o, t.reach, t.arc)) { this.hurtProp(o, t.dmg * p.power * (t.vs[o.kind] || 0.8), p, !!t.vs[o.kind]); hit = true; }
    if (this.boss && !this.boss.dead && !this.boss.under && this.inArc(p, this.boss, t.reach, t.arc + 0.2)) { this.hurtBoss(t.dmg * p.power, p); hit = true; }
    for (const s of this.shots) if (s.from === 'enemy' && Math.abs(s.y - p.y - 1) < 2.6 && this.inArc(p, s, t.reach + 0.8, t.arc + 0.3)) { s.from = 'player'; s.owner = p; s.dmg = 26 * p.power; const T = this.boss || null; const sp = 30; if (T) { const d = dist2(s, T) || 1; s.vx = ((T.x - s.x) / d) * sp; s.vz = ((T.z - s.z) / d) * sp; s.vy = 1; } else { s.vx = Math.sin(p.a) * sp; s.vz = Math.cos(p.a) * sp; s.vy = 1; } s.life = 2.5; hit = true; this.addScore(p, 50); this.emit('reflect', { x: s.x, y: s.y, z: s.z }); }
    if (this.net) for (const q of this.players) if (q !== p && this.inArc(p, q, t.reach, t.arc) && Math.abs(q.y - p.y) < 3) { this.net.bonk(q.id); this.emit('hit', { x: q.x, y: q.y + 1, z: q.z, tool: p.tools[p.tool] }); hit = true; }
    if (hit) this.emit('strike', { p, tool: p.tools[p.tool] });
  }

  dashHits(p) {
    const bite = p.c.bite ? 34 : 18;
    for (const m of this.monsters) if (!p.dashHit.has(m.id) && dist2(p, m) < p.r + m.r + 1 && Math.abs(m.y - p.y) < 3.2) { p.dashHit.add(m.id); this.hurtMonster(m, bite * p.power, p, 14); if (p.c.bite) { p.chompT = 0.3; this.emit('chomp', { p }); } }
    for (const o of [...this.props]) if (!p.dashHit.has(o.id) && dist2(p, o) < p.r + o.r + 0.6) { p.dashHit.add(o.id); this.hurtProp(o, 20 * p.power, p, false); }
    if (this.boss && !this.boss.dead && !this.boss.under && !p.dashHit.has('b') && dist2(p, this.boss) < p.r + this.boss.r + 1) { p.dashHit.add('b'); this.hurtBoss(bite * p.power, p); }
  }

  doLaugh(p) {
    p.laugh = 0; p.laughT = 2.4; p.inv = Math.max(p.inv, 2.6);
    this.emit('laugh', { p }); if (this.net) this.net.laugh();
    for (const m of this.monsters) if (dist2(m, p) < 26) { m.stun = 3.5; this.hurtMonster(m, 55 * p.power, p, 20); }
    for (const f of this.foods) if (dist2(f, p) < 30) { f.pull = 1; f.to = p; }
    if (this.boss && !this.boss.dead && !this.boss.under && dist2(this.boss, p) < 34) { this.hurtBoss(110 * p.power, p); this.boss.stagger = true; }
    for (const s of this.shots) if (s.from === 'enemy' && dist2(s, p) < 26) s.life = 0;
    if (this.world.track) for (const q of this.players) if (q !== p && dist2(q, p) < 30 && q.ctl !== 'remote') { q.stun = 1.3; }
  }

  hurtPlayer(p, dmg, from, kb = 9) {
    if (p.inv > 0 || p.dead || p.dashT > 0 || this.state !== 'play') return false;
    p.hp -= dmg * this.diff.dmg; p.inv = 1.1; p.hurtT = 0.4; this.combo = 0;
    if (from) { const d = dist2(p, from) || 1; p.vx = ((p.x - from.x) / d) * kb; p.vz = ((p.z - from.z) / d) * kb; p.vy = 5; p.ground = false; }
    this.emit('hurt', { p, dmg });
    if (p.c.spikes && this.monsters.includes(from)) this.hurtMonster(from, p.c.spikes * p.power, p, 12);
    if (p.hp <= 0) {
      p.hp = 0; p.dead = 2; this.lives--; this.emit('ko', { p });
      if (this.lives <= 0) this.lose('ko');
    }
    return true;
  }
  respawn(p) { p.dead = 0; p.hp = p.hpMax; p.st = p.stMax; p.inv = 3; p.stun = 0; p.x = this.world.start.x; p.z = this.world.start.z; p.y = this.world.height(p.x, p.z) + 6; p.vx = p.vz = p.vy = 0; p.ground = false; this.emit('respawn', { p }); }

  // --- racing -------------------------------------------------------------------
  stepRacer(p, inp, dt) {
    const T = this.world.track, e = this.edges(p, inp); this.timers(p, dt);
    if (p.stun > 0 || p.done) inp = { ...NOINPUT, steer: p.done ? this.npcInput(p, dt).steer : 0, brake: !!p.stun };
    const q = T.nearest(p.x, p.z, p.ti); const old = p.ti; p.ti = q.i;
    if (old > T.M * 0.8 && q.i < T.M * 0.2) { p.lap++; if (p.lap > 0) this.emit('lap', { p, lap: p.lap }); if (p.lap >= this.laps && !p.done) this.finish(p); }
    if (old < T.M * 0.2 && q.i > T.M * 0.8) p.lap--;
    p.prog = p.lap * T.M + p.ti;
    const off = q.d > T.width + 1; p.off = off;
    let max = 19.5 * p.skill * (off ? 0.55 : 1) * (p.done ? 0.6 : 1);
    if (p.npc) { const lead = Math.max(...this.players.filter((o) => !o.npc).map((o) => o.prog), -1e9); max *= clamp(1 + (lead - p.prog) * 0.0011, 0.9, 1.1); }
    if (p.boost > 0) max *= 1.4;
    if (e.dash && p.st >= 30 && !p.stun) { p.st -= 30; p.boost = Math.max(p.boost, 0.9); p.dashT = 0; this.emit('dash', { p }); }
    if (e.jump && p.ground) { p.vy = 9.5; p.ground = false; this.emit('jump', { p }); }
    if (e.laugh && p.laugh >= 100) this.doLaugh(p);
    p.v = p.v || 0; const want = inp.brake ? 0 : max;
    p.v += clamp(want - p.v, -(inp.brake || p.v > max ? 24 : 10) * dt, (p.boost > 0 ? 26 : 11) * dt);
    if (p.stun > 0) p.spin = (p.spin || 0) + dt * 12; else p.spin = 0;
    p.steer = lerp(p.steer || 0, clamp(inp.steer, -1, 1), Math.min(1, dt * 9));
    p.a -= p.steer * dt * 2.35 * clamp(p.v / 8, 0, 1);
    p.vx = Math.sin(p.a) * p.v; p.vz = Math.cos(p.a) * p.v;
    const bx = p.x, bz = p.z; this.move(p, dt);
    p.speed = p.v; if (Math.hypot(p.x - bx, p.z - bz) < p.v * dt * 0.4) p.v *= 0.9;
    for (const o of this.players) if (o !== p) { const d = dist2(p, o), rr = 1.9; if (d < rr && d > 1e-3 && Math.abs(o.y - p.y) < 2) { const k = (rr - d) / 2; p.x += ((p.x - o.x) / d) * k; p.z += ((p.z - o.z) / d) * k; } }
    for (const b of this.pads) if (p.ground && dist2(p, b) < 2.3) { if (p.boost < 0.8) this.emit('boost', { p }); p.boost = 1.3; }
    for (const b of this.goos) if (p.ground && !p.inv && dist2(p, b) < b.r) { p.stun = 0.9; p.inv = 2.2; p.v *= 0.4; this.emit('goo', { p }); }
    if (q.d > T.width + 24) { const s = T.at(p.ti); p.x = s.x; p.z = s.z; p.a = s.a; p.v = 4; p.y = s.h + 3; }
  }

  npcInput(p, dt) {
    const T = this.world.track, look = 9 + Math.floor((p.v || 0) * 0.45), s = T.at(p.ti + look);
    const lane = p.npc ? Math.sin(p.idx * 2.1 + p.ti * 0.02) * 3.4 : 0;
    let tx = s.x + Math.cos(s.a) * lane, tz = s.z - Math.sin(s.a) * lane;
    const d = angDiff(p.a, Math.atan2(tx - p.x, tz - p.z));
    return { ...NOINPUT, steer: clamp(-d * 2.6, -1, 1), dash: p.st > 60 && Math.abs(d) < 0.15 && Math.sin(this.time * 0.7 + p.idx * 2) > 0.985, jump: false };
  }

  rank() { const o = [...this.players].sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog)); o.forEach((p, i) => { if (!p.done) p.place = i + 1; }); }
  finish(p) { p.done = this.time; p.place = ++this.places; this.emit('finish', { p, place: p.place }); if (this.net && p.ctl !== 'remote') this.net.finish(this.time); if (!p.npc) this.addScore(p, Math.max(200, 4200 - p.place * 700)); }

  // --- online players: the network layer writes p.net = {x,y,z,a,...} -------------
  stepRemote(p, dt) {
    const n = p.net; if (!n) return; const k = Math.min(1, dt * 10);
    n.x += (n.vx || 0) * dt; n.z += (n.vz || 0) * dt;
    if (dist2(p, n) > 12) { p.x = n.x; p.z = n.z; }
    p.x = lerp(p.x, n.x, k); p.y = lerp(p.y, n.y, k); p.z = lerp(p.z, n.z, k); p.a += angDiff(p.a, n.a) * k; p.speed = Math.hypot(n.vx || 0, n.vz || 0);
    p.laughT = Math.max(0, p.laughT - dt); p.swing = Math.max(0, p.swing - dt); p.chompT = Math.max(0, p.chompT - dt); p.dashT = Math.max(0, p.dashT - dt); p.stun = Math.max(0, p.stun - dt);
    p.ground = p.y - this.world.height(p.x, p.z) < 0.4; if (this.world.track) { p.prog = n.prog || 0; p.ti = n.ti || 0; p.lap = n.lap || 0; }
  }

  // --- monsters -------------------------------------------------------------------
  stepMonster(m, dt) {
    const w = this.world, M = m.m, spd = M.spd * this.diff.spd * (1 + this.levelNo * 0.006), fly = M.ai === 'fly' || M.ai === 'shootfly';
    m.spawnT = Math.max(0, m.spawnT - dt); m.hitT = Math.max(0, m.hitT - dt); m.cd -= dt; m.t -= dt;
    m.vx *= 1 - Math.min(1, dt * 5); m.vz *= 1 - Math.min(1, dt * 5);
    let mvx = 0, mvz = 0;
    if (m.stun > 0) m.stun -= dt;
    else {
      const p = this.nearestPlayer(m, m.st === 'idle' ? 17 : 26);
      if (!p) { m.st = 'idle'; if (m.t <= 0) { m.t = 1.5 + this.rnd() * 2; m.wa = dist2(m, m.home) > 9 ? Math.atan2(m.home.x - m.x, m.home.z - m.z) : this.rnd() * TAU; m.rest = this.rnd() < 0.4; } if (!m.rest) { mvx = Math.sin(m.wa) * spd * 0.4; mvz = Math.cos(m.wa) * spd * 0.4; m.a = turnTo(m.a, m.wa, dt * 4); } } else {
        if (m.st === 'idle') { m.st = 'chase'; m.t = 0.5; this.emit('alert', { m }); }
        const d = dist2(m, p), ang = Math.atan2(p.x - m.x, p.z - m.z);
        if (m.st === 'chase') {
          m.a = turnTo(m.a, ang, dt * 6);
          const shoot = M.ai === 'shoot' || M.ai === 'shootfly', keep = shoot ? 8 : 0, go = d > keep + 1 ? 1 : shoot && d < keep - 1 ? -0.7 : 0;
          mvx = Math.sin(ang) * spd * go; mvz = Math.cos(ang) * spd * go;
          if (m.cd <= 0) {
            if (shoot && d < 17) { m.st = 'wind'; m.t = 0.65; } else if (M.ai === 'roll' && d < 13) { m.st = 'wind'; m.t = 0.75; } else if ((M.ai === 'walk' || M.ai === 'hop') && d < m.r + p.r + 1.3) { m.st = 'wind'; m.t = 0.42; } else if (M.ai === 'fly' && d < 9) { m.st = 'wind'; m.t = 0.5; }
          }
        } else if (m.st === 'wind') {
          m.a = turnTo(m.a, ang, dt * 5);
          if (m.t <= 0) {
            m.st = 'attack'; m.aa = m.a;
            if (M.ai === 'shoot' || M.ai === 'shootfly') { this.shoot(m, m.a, 13, M.ai === 'shoot' ? 'fireball' : 'toast', M.dmg, m.y + (fly ? 0 : 1), p); m.t = 0.3; } else m.t = M.ai === 'roll' ? 1.1 : M.ai === 'fly' ? 0.7 : 0.28;
            this.emit('mattack', { m });
          }
        } else if (m.st === 'attack') {
          const lunge = M.ai === 'roll' ? 15 : M.ai === 'fly' ? 13 : M.ai === 'hop' || M.ai === 'walk' ? 9 : 0;
          mvx = Math.sin(m.aa) * lunge; mvz = Math.cos(m.aa) * lunge;
          if (lunge && d < m.r + p.r + 0.35 && Math.abs(m.y - p.y) < 2.2) this.hurtPlayer(p, M.dmg, m);
          if (m.t <= 0) { m.st = 'chase'; m.cd = 1.2 + this.rnd() * 1.2; m.t = 0.5; }
        }
      }
    }
    m.x += (mvx + m.vx) * dt; m.z += (mvz + m.vz) * dt; m.speed = Math.hypot(mvx, mvz);
    for (const o of this.monsters) if (o !== m) { const d = dist2(o, m), rr = o.r + m.r; if (d < rr && d > 1e-3) { m.x += ((m.x - o.x) / d) * (rr - d) * 0.3; m.z += ((m.z - o.z) / d) * (rr - d) * 0.3; } }
    this.collide(m); w.clamp(m, m.r);
    const g = w.height(m.x, m.z);
    if (fly) { const ty = g + (m.st === 'attack' && M.ai === 'fly' ? 0.8 : 2.4 + Math.sin(this.time * 2.2 + m.id) * 0.4); m.y = lerp(m.y, ty, Math.min(1, dt * 5)); } else {
      if (M.ai === 'hop' && m.y <= g + 0.01 && m.speed > 1) m.vy = 7.5;
      m.vy -= G * dt; m.y += m.vy * dt; if (m.y < g) { m.y = g; m.vy = 0; }
    }
  }

  hurtMonster(m, dmg, p, kb) {
    if (m.dead) return; m.hp -= dmg; m.hitT = 0.25; const d = dist2(m, p) || 1; m.vx = ((m.x - p.x) / d) * kb; m.vz = ((m.z - p.z) / d) * kb; if (m.st === 'wind') m.st = 'chase';
    this.emit('hit', { x: m.x, y: m.y + 1, z: m.z, dmg: Math.round(dmg) });
    if (m.hp <= 0) {
      m.dead = true; this.kills++; if (p.kind === 'player') p.laugh = Math.min(100, p.laugh + 12); this.addScore(p, m.m.pts);
      this.emit('mdie', { m, x: m.x, y: m.y + 0.8, z: m.z, type: m.type });
      const n = this.goal === 'feast' ? 3 : 1; for (let i = 0; i < n; i++) this.drop(m.x, m.z);
      if (this.rnd() < 0.3) this.hearts.push({ id: this.nid++, x: m.x, z: m.z, y: m.y + 1 }); if (this.rnd() < 0.35 && !this.net) this.spawnPart(m.x + this.rnd.range(-1, 1), m.z + this.rnd.range(-1, 1));
    }
  }
  drop(x, z, type) { const p = { x: x + this.rnd.range(-2.5, 2.5), z: z + this.rnd.range(-2.5, 2.5) }; this.world.clamp(p, 1); const f = this.addFood(p.x, p.z, type, 7); f.y += 1; return f; }

  hurtProp(o, dmg, p, right) {
    o.hp -= dmg; o.hitT = 0.2; this.emit('chip', { x: o.x, y: o.y + 1, z: o.z, kind: o.kind, right });
    if (o.hp > 0) return;
    this.props.splice(this.props.indexOf(o), 1); if (this.goal === 'smash') this.count++;
    this.addScore(p, 150); p.laugh = Math.min(100, p.laugh + 5); this.emit('smash', { x: o.x, y: o.y + 0.8, z: o.z, kind: o.kind });
    for (let i = 0; i < 3; i++) this.drop(o.x, o.z); if (this.rnd() < 0.5) this.spawnPart(o.x, o.z); if (this.rnd() < 0.15) this.hearts.push({ id: this.nid++, x: o.x, z: o.z, y: o.y + 1 });
  }

  hurtBoss(dmg, p) {
    const b = this.boss; if (!b || b.dead || b.introT > 0) return; const k = b.state === 'tired' ? 2 : 1; dmg *= k;
    b.hp -= dmg; b.hitT = 0.18; if (p && p.kind === 'player') p.laugh = Math.min(100, p.laugh + 2.2); this.addScore(p, Math.round(dmg));
    this.emit('bosshit', { x: b.x, y: b.y + b.h * 0.45, z: b.z, dmg: Math.round(dmg), crit: k > 1 });
    if (b.hp <= 0) { b.hp = 0; b.dead = true; b.deadT = 0; this.shots.length = 0; this.hazards.length = 0; for (const m of this.monsters) m.hp = 0, m.dead = true; this.addScore(p, 5000); this.emit('bossdie', { b }); }
  }

  addScore(p, n) { const v = Math.round(n * this.diff.score); this.score += v; if (p && p.kind === 'player') p.score += v; }

  // --- projectiles and hazards ------------------------------------------------------
  shoot(from, a, speed, skin, dmg, y, target, r = 0.55) {
    let vy = 0; if (target) { const d = Math.max(3, dist2(from, target)); vy = ((target.y + 1 - y) / d) * speed; }
    this.shots.push({ id: this.nid++, x: from.x + Math.sin(a) * (from.r || 1), y, z: from.z + Math.cos(a) * (from.r || 1), vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, vy, r, dmg, skin, life: 4, from: 'enemy' });
    this.emit('shoot', { skin, x: from.x, y, z: from.z });
  }
  stepShots(dt) {
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      const g = this.world.height(s.x, s.z); if (s.y < g + s.r * 0.7) { if (s.from === 'enemy') s.y = g + s.r * 0.7; else if (s.y < g - 0.4) s.life = 0; }
      if (Math.hypot(s.x, s.z) > this.world.R + 14) s.life = 0;
      if (s.from === 'enemy') { for (const p of this.players) if (!p.npc && p.ctl !== 'remote' && !p.dead && dist2(s, p) < s.r + p.r * 0.75 && s.y > p.y - 0.4 && s.y < p.y + 2.4) { if (this.hurtPlayer(p, s.dmg, { x: s.x - s.vx, z: s.z - s.vz }, 7)) { s.life = 0; this.emit('pop', { x: s.x, y: s.y, z: s.z, skin: s.skin }); } } } else {
        for (const m of this.monsters) if (s.life > 0 && dist2(s, m) < s.r + m.r + 0.3 && Math.abs(s.y - m.y - 0.8) < 2.4) { this.hurtMonster(m, s.dmg, s.owner || s, 8); s.life = 0; }
        const b = this.boss; if (b && !b.dead && !b.under && s.life > 0 && dist2(s, b) < b.r + s.r) { this.hurtBoss(s.dmg, s.owner); s.life = 0; this.emit('pop', { x: s.x, y: s.y, z: s.z, skin: s.skin }); }
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }
  // circle: telegraph, then impact. ring: expanding shock wave to jump over. puddle: stays a while.
  stepHazards(dt) {
    const hitable = this.players.filter((p) => !p.npc && !p.dead && p.ctl !== 'remote');
    for (const h of this.hazards) {
      h.t += dt;
      if (h.kind === 'circle' && h.t >= h.delay) { h.done = true; for (const p of hitable) if (dist2(p, h) < h.r + p.r * 0.4 && p.y < h.y + 3) this.hurtPlayer(p, h.dmg, h); this.emit('impact', { x: h.x, y: h.y, z: h.z, r: h.r, skin: h.skin }); if (h.then) h.then(); } else if (h.kind === 'ring') { h.r += h.speed * dt; for (const p of hitable) { const d = dist2(p, h); if (Math.abs(d - h.r) < 0.8 && p.y - this.world.height(p.x, p.z) < 0.8) this.hurtPlayer(p, h.dmg, h); } if (h.r > h.max) h.done = true; } else if (h.kind === 'puddle') { if (h.t > 0.8) for (const p of hitable) if (p.ground && dist2(p, h) < h.r) this.hurtPlayer(p, h.dmg, h, 7); if (h.t > h.dur) h.done = true; }
    }
    this.hazards = this.hazards.filter((h) => !h.done);
  }

  // --- food, parts, hearts ------------------------------------------------------------
  stepItems(dt) {
    const eaters = this.players.filter((p) => !p.dead && p.ctl !== 'remote');
    for (const f of this.foods) {
      const gy = this.world.height(f.x, f.z) + 1; if (f.vy || f.y > gy) { f.vy -= 20 * dt; f.y += f.vy * dt; if (f.y <= gy) { f.y = gy; f.vy = 0; } }
      if (f.wait) continue;
      if (f.pull && f.to) { const d = dist2(f, f.to), v = 34 * dt; if (d > 0.01) { f.x += ((f.to.x - f.x) / d) * Math.min(v, d); f.z += ((f.to.z - f.z) / d) * Math.min(v, d); f.y = lerp(f.y, f.to.y + 1, dt * 6); } }
      for (const p of eaters) {
        const d = dist2(f, p), reach = p.r + 1.05;
        if (!f.pull && !this.world.track && d < reach + 1.5 && this.time - f.born > 0.4) { f.x += ((p.x - f.x) / d) * 8 * dt; f.z += ((p.z - f.z) / d) * 8 * dt; }
        if (d < reach && f.y < p.y + 3.2 && f.y > p.y - 1.5 && this.time - f.born > 0.25) { if (this.net && !this.world.track) { f.wait = true; this.net.eat(f.id); } else this.eat(f, p); break; }
      }
    }
    this.foods = this.foods.filter((f) => !f.gone);
    for (const o of this.parts) for (const p of eaters) if (!p.npc && dist2(o, p) < p.r + 1.1 && o.y < p.y + 3) { o.gone = true; p.parts++; this.addScore(p, 50); this.emit('part', { p, x: o.x, y: o.y, z: o.z }); break; }
    this.parts = this.parts.filter((o) => !o.gone);
    for (const o of this.hearts) for (const p of eaters) if (!p.npc && dist2(o, p) < p.r + 1.2) { o.gone = true; p.hp = Math.min(p.hpMax, p.hp + 30); this.emit('heart', { p, x: o.x, y: o.y, z: o.z }); break; }
    this.hearts = this.hearts.filter((o) => !o.gone);
  }
  // online: the server decided who got a food; the replacement lands on the
  // same spot for everybody
  netEat(id, by, next) {
    const f = this.foods.find((o) => o.id === id), p = this.players.find((q) => q.id === by);
    if (f && p) { if (p.ctl === 'remote') { f.gone = true; p.chompT = 0.28; this.emit('pop', { x: f.x, y: f.y, z: f.z }); } else this.eat(f, p); this.foods = this.foods.filter((o) => !o.gone); }
    const q = this.world.randomSpot(rng(this.seed ^ (next * 7919)), 3); this.addFood(q.x, q.z).id = next;
  }
  // online: another player bonked or laughed at someone near this client
  netStun(p, t) { if (p.inv > 0 || p.stun > 0) return; p.stun = t; p.inv = t + 1.2; p.hurtT = 0.4; this.emit('hurt', { p, dmg: 0 }); }

  eat(f, p) {
    f.gone = true; p.chompT = 0.28; p.eaten++; p.laugh = Math.min(100, p.laugh + (this.world.track ? 7 : 4)); p.st = Math.min(p.stMax, p.st + 8); p.hp = Math.min(p.hpMax, p.hp + 1.5);
    if (p.npc) { f.gone = !this.world.track; f.born = this.time + 1; return; }
    this.combo++; this.comboT = 2.6; const mult = 1 + Math.min(4, Math.floor(this.combo / 5)), gold = f.type === 'golden';
    const pts = FOOD_PTS[f.type] * mult; this.addScore(p, pts); const n = gold ? 3 : 1; this.eaten += n; if (this.goal === 'feast') this.count += n;
    this.emit('eat', { p, x: f.x, y: f.y, z: f.z, type: f.type, pts, mult, combo: this.combo });
  }

  // --- robots ----------------------------------------------------------------------------
  makeRobot(p) {
    const type = ROBOTS[(this.robots.length + this.levelNo) % ROBOTS.length];
    const r = { id: this.nid++, type, x: this.pad.x, z: this.pad.z, y: this.pad.y, a: 0, r: 0.8, vx: 0, vz: 0, cd: 1, owner: p, bornT: 0, speed: 0, act: 0 };
    this.robots.push(r); this.addScore(p, 800); if (this.goal === 'robots') this.count++; this.emit('robot', { r, type });
  }
  stepRobots(dt) {
    this.robots.forEach((r, i) => {
      r.bornT += dt; r.cd -= dt; r.act = Math.max(0, r.act - dt); const o = r.owner; let tx = o.x - Math.sin(o.a + (i - 1) * 0.7) * 4, tz = o.z - Math.cos(o.a + (i - 1) * 0.7) * 4, sp = 9;
      if (r.type === 'chompo') { let b = null, bd = 20; for (const f of this.foods) { const d = dist2(f, r); if (d < bd && !f.pull && this.time - f.born > 0.3) { bd = d; b = f; } } if (b) { tx = b.x; tz = b.z; if (bd < 1.6) { r.act = 0.3; this.eat(b, o); } } } else if (r.type === 'frybot' || r.type === 'toastron') {
        const T = this.boss && !this.boss.dead && !this.boss.under && !(this.boss.introT > 0) ? this.boss : this.monsters.reduce((b, m) => (dist2(m, r) < (b ? dist2(b, r) : 18) ? m : b), null);
        if (T && r.cd <= 0) { const a = Math.atan2(T.x - r.x, T.z - r.z); r.a = a; r.cd = r.type === 'frybot' ? 0.75 : 1.7; r.act = 0.3; const d = Math.max(2, dist2(r, T)), y = r.y + 1.2; this.shots.push({ id: this.nid++, x: r.x, y, z: r.z, vx: Math.sin(a) * 24, vz: Math.cos(a) * 24, vy: ((T.y + (T.h ? T.h * 0.4 : 1) - y) / d) * 24, r: 0.4, dmg: (r.type === 'frybot' ? 9 : 22) * o.power, skin: r.type === 'frybot' ? 'fry' : 'toast', life: 1.6, from: 'robot', owner: o }); this.emit('robotshoot', { x: r.x, y, z: r.z }); }
      } else if (r.cd <= 0 && o.hp < o.hpMax && !o.dead) { r.cd = 4; r.act = 0.8; o.hp = Math.min(o.hpMax, o.hp + 14); this.emit('heart', { p: o, x: o.x, y: o.y + 1.5, z: o.z }); }
      const d = Math.hypot(tx - r.x, tz - r.z); if (d > 0.8) { const a = Math.atan2(tx - r.x, tz - r.z); if (r.act <= 0) r.a = turnTo(r.a, a, dt * 8); const v = Math.min(sp, d * 3); r.x += Math.sin(a) * v * dt; r.z += Math.cos(a) * v * dt; r.speed = v; } else r.speed = 0;
      this.collide(r); this.world.clamp(r, 0.8); r.y = lerp(r.y, this.world.height(r.x, r.z), Math.min(1, dt * 12));
    });
  }

  // --- lost mini bobs: touch one and it joins the conga line -------------------------------
  stepMinis(dt) {
    let lead = {};
    for (const m of this.minis) {
      m.t += dt;
      if (!m.by) { const p = this.nearestPlayer(m, 3); if (p) { m.by = p; m.n = this.count++; this.addScore(p, 700); this.emit('rescue', { x: m.x, y: m.y + 1, z: m.z }); } m.speed = 0; continue; }
      const f = lead[m.by.id] || m.by, d = dist2(f, m), gap = f === m.by ? 2.4 : 1.3; if (d > gap) { const v = Math.min(15, (d - gap) * 7); m.a = Math.atan2(f.x - m.x, f.z - m.z); m.x += Math.sin(m.a) * v * dt; m.z += Math.cos(m.a) * v * dt; m.speed = v; } else m.speed = 0;
      m.y = this.world.height(m.x, m.z); lead[m.by.id] = m;
    }
  }

  spawner(dt) {
    if (this.world.track || this.net) return;
    this.spT = (this.spT || 0) + dt; if (this.spT < 0.8) return; this.spT = 0;
    if (this.foods.length < this.foodCap) this.spawnFood();
    if (this.parts.length < (this.goal === 'robots' ? 10 : this.goal === 'boss' ? 5 : 4) && this.rnd() < 0.35) this.spawnPart();
    if (this.goal === 'boss') { if (!this.hearts.length && this.rnd() < 0.05) { const p = this.world.randomSpot(this.rnd, 5); this.hearts.push({ id: this.nid++, x: p.x, z: p.z, y: this.world.height(p.x, p.z) + 1 }); } return; }
    if (this.monsters.length < this.monsterCap() && this.rnd() < (this.goal === 'fight' ? 0.8 : 0.16)) this.spawnMonster();
    if (this.goal === 'smash' && this.props.length < this.target - this.count + 2) this.spawnProp();
  }

  checkGoal() {
    if (this.state !== 'play' || this.net) return; const g = this.goal;
    if (g === 'boss') { if (this.boss.dead && (this.boss.deadT += DT) > 3.2) this.win(); } else if (g === 'race') { const h = this.players.filter((p) => !p.npc); if (h.every((p) => p.done)) { if (Math.min(...h.map((p) => p.place)) <= this.diff.place) this.win(); else this.lose('place'); } } else { if (g === 'fight') this.count = this.kills; if (this.count >= this.target) this.win(); }
  }
  win() {
    this.state = 'win'; this.overT = 0; const hp = this.players[0].hp / this.players[0].hpMax; let stars = 1;
    if (this.goal === 'race') stars = [3, 2, 1][Math.min(...this.players.filter((p) => !p.npc).map((p) => p.place)) - 1] || 1; else { if (this.lives === this.diff.lives) stars++; if (this.limit ? this.time < this.quick * 0.7 : hp > 0.45) stars++; }
    const bonus = Math.round(((this.limit ? (this.left / this.limit) * this.quick * 25 : 1500) + this.lives * 200 + stars * 500) * this.diff.score); this.score += bonus;
    this.result = { won: true, stars, bonus, score: this.score, time: this.time, eaten: this.eaten, kills: this.kills }; this.emit('win', this.result);
  }
  lose(why) { this.state = 'lose'; this.overT = 0; this.result = { won: false, why, score: this.score, time: this.time, eaten: this.eaten, kills: this.kills }; this.emit('lose', this.result); }
}
