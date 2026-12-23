// The heads-up display: bars, goal, tools, boss bar, floating numbers.
import { h } from './dom.js';
import { T, num, clock } from '../i18n.js';
import { icon } from './icons.js';
import { bindingText } from '../input.js';
import { ROBOT_COST } from '../sim/data.js';
import { angDiff, dist2 } from '../sim/util.js';

const put = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } }, vis = (e, on) => { if (e._o !== on) { e._o = on; e.hidden = !on; } }, bar = (e, v) => { v = Math.round(v * 500) / 500; if (e._b !== v) { e._b = v; e.style.setProperty('--v', v); } }, cls = (e, c, on) => e.classList.toggle(c, !!on);

export class Hud {
  constructor(root) { this.root = root; this.pool = []; }
  build(game, me, opts) {
    this.game = game; this.me = me; this.opts = opts; this.root.replaceChildren(); this.pool = []; this.tags = new Map(); this.bannerQ = []; this.bannerT = 0; const n = me.length; this.root.dataset.n = n; const boss = game.goal === 'boss';
    this.panels = me.map((p, i) => { const q = { p }; q.el = h('div.hp-panel.p' + i, h('div.hp-row', h('span.face', icon('char:' + p.char)), h('div.bars', (q.hp = h('div.bar.hp', { title: T('stat.hp') }, h('i'), (q.hpt = h('span')))), (q.st = h('div.bar.st', { title: T('stat.stamina') }, h('i'))))), h('div.hp-row', (q.laugh = h('div.laugh', h('b', 'HA'))), (q.lt = h('span.laught')))); if (p.tools.length) { q.tools = p.tools.map((t) => h('span.tool', { title: T('tool.' + t) }, icon('tool:' + t))); q.el.append(h('div.tools', q.tools)); } if (game.pad) q.el.append((q.parts = h('div.parts', icon('gear'), (q.pn = h('span'))))); if (n > 1 || game.world.track) q.place = h('div.place.p' + i); return q; });
    this.top = h('div.goal', (this.gt = h('div.gt')), (this.gc = h('div.gc')), (this.time = h('div.time'))); this.lives = h('div.lives'); this.score = h('div.score', (this.sc = h('b')), (this.combo = h('span.combo')), this.lives);
    this.boss = h('div.bossbar', (this.bn = h('div.bn')), (this.bb = h('div.bar.boss', h('i'))), (this.bt = h('div.bt', { text: T('hud.tired') }))); this.arrow = h('div.arrow', h('i')); this.pops = h('div.pops'); this.banner = h('div.banner'); this.hintEl = h('div.hint'); this.board = h('div.board'); this.flash = h('div.vignette');
    this.root.append(this.flash, this.pops, ...this.panels.map((q) => q.el), ...this.panels.map((q) => q.place).filter(Boolean), this.top, this.score, this.boss, this.arrow, this.banner, this.hintEl, this.board); vis(this.boss, boss); vis(this.score, !opts.net && !(game.goal === 'race' && opts.mode === 'race')); vis(this.board, !!opts.net);
    if (boss) put(this.bn, T('boss.' + game.boss.id)); const g = game.goal; put(this.gt, opts.net ? T('goal.net.' + g) : g === 'boss' ? '' : g === 'race' ? (game.diff.place === 1 ? T('goal.race1') : T('goal.race', { n: game.diff.place })) : T('goal.' + g, { n: game.target })); vis(this.top, !boss);
  }
  say(text, c = '', t = 1.6) { this.bannerQ.push({ text, c, t }); if (this.bannerQ.length > 3) this.bannerQ.shift(); }
  hint(text, t = 9) { this.hintEl.textContent = text; vis(this.hintEl, true); this.hintT = t; }
  event(e) {
    const mine = !e.p || this.me.includes(e.p);
    switch (e.t) { case 'laugh': this.say(T('hud.laughbig'), 'laugh', 1.9); break; case 'go': this.say(T('hud.go'), 'go', 0.9); break; case 'robot': this.say(T('robot.built', { r: T('robot.' + e.type) }), 'good'); break; case 'bossphase': this.say(T('hud.phase', { b: T('boss.' + this.game.boss.id) }), 'bad', 2); break; case 'ko': if (mine) this.say(T('hud.ko'), 'bad'); break; case 'finish': if (mine) this.say(T('hud.finish'), 'good', 2); break; case 'lap': if (mine && e.lap === this.game.laps - 1) this.say(T('hud.final'), 'go'); break; case 'hurt': if (mine) { this.flash.classList.remove('on'); void this.flash.offsetWidth; this.flash.classList.add('on'); } break; }
  }
  rect(stage, i) { const n = this.me.length, W = stage.w, H = stage.h, side = W >= H; return n < 2 ? { x: 0, y: 0, w: W, h: H } : side ? { x: (i * W) / 2, y: 0, w: W / 2, h: H } : { x: 0, y: (i * H) / 2, w: W, h: H / 2 }; }
  toScreen(stage, i, o) { const q = stage.project(o, stage.cams[i]); if (!q) return null; const r = this.rect(stage, i); return { x: r.x + (q.x / stage.w) * r.w, y: r.y + (q.y / stage.h) * r.h, in: q.x > 0 && q.x < stage.w && q.y > 0 && q.y < stage.h }; }

  update(stage, dt, waiting) {
    const g = this.game; if (!g) return; this.panels.forEach((q, i) => { const p = q.p; bar(q.hp, p.hp / p.hpMax); cls(q.hp, 'low', p.hp < p.hpMax * 0.3); put(q.hpt, String(Math.ceil(p.hp))); bar(q.st, p.st / p.stMax); bar(q.laugh, p.laugh / 100); const rdy = p.laugh >= 100; cls(q.laugh, 'ready', rdy); put(q.lt, rdy ? T('hud.laughready', { k: bindingText('laugh', i) }) : ''); q.tools?.forEach((t, k) => cls(t, 'on', k === p.tool)); if (q.pn) { put(q.pn, p.parts >= ROBOT_COST ? T('hud.pad', { n: p.parts }) : p.parts + '/' + ROBOT_COST); cls(q.parts, 'ready', p.parts >= ROBOT_COST); } if (q.place) put(q.place, g.world.track && p.place ? p.place + '.' : ''); });
    put(this.sc, num(g.score)); put(this.combo, g.combo > 4 ? T('hud.combo', { n: 1 + Math.min(4, Math.floor(g.combo / 5)) }) : ''); if (!this.opts.net) put(this.lives, '♥'.repeat(Math.max(0, g.lives)));
    if (g.world.track) { const p = this.me[0]; put(this.gc, this.me.length > 1 ? '' : T('hud.lap', { a: Math.max(1, Math.min(g.laps, p.lap + 1)), b: g.laps })); put(this.time, clock(p.done || g.time)); } else { put(this.gc, this.opts.net ? '' : `${Math.min(g.count, g.target)} / ${g.target}`); put(this.time, g.limit ? clock(Math.max(0, Math.ceil(g.left))) : ''); cls(this.time, 'low', g.limit && g.left < 11); }
    if (g.boss) { bar(this.bb, g.boss.hp / g.boss.hpMax); vis(this.bt, g.boss.state === 'tired'); }
    if (g.state === 'count') { const c = Math.ceil(g.countT); if (waiting) this.center(T('hud.wait'), 'small'); else if (c <= 3) this.center(String(c), 'count'); else this.center('', ''); } else { this.bannerT -= dt; if (this.bannerT <= 0) { const b = this.bannerQ.shift(); if (b) { this.center(b.text, b.c, true); this.bannerT = b.t; } else this.center('', ''); } }
    if (this.hintT > 0 && (this.hintT -= dt) <= 0) vis(this.hintEl, false); this.point(stage); this.popups(stage, dt); if (this.opts.net) this.net(stage);
  }
  center(t, c, fresh) { const k = t + c; if (this.ck === k && !fresh) return; this.ck = k; this.banner.className = 'banner ' + c; this.banner.textContent = t; vis(this.banner, !!t); if (t) { this.banner.style.animation = 'none'; void this.banner.offsetWidth; this.banner.style.animation = ''; } }

  // an arrow at the edge of the screen points at the next thing to do
  point(stage) {
    const g = this.game, p = this.me[0]; let t = null; if (this.me.length === 1 && g.state === 'play' && !g.world.track && !this.opts.net) { const near = (l) => l.reduce((b, o) => (!b || dist2(o, p) < dist2(b, p) ? o : b), null); if (p.parts >= ROBOT_COST && g.pad && (g.goal === 'robots' || g.robots.length < 2)) t = g.pad; else if (g.goal === 'rescue') t = near(g.minis.filter((m) => !m.by)); else if (g.goal === 'fight') t = near(g.monsters); else if (g.goal === 'smash') t = near(g.props); else if (g.goal === 'robots') t = near(g.parts); else if (g.goal === 'boss' && !g.boss.dead) t = g.boss; else if (g.goal === 'feast') t = near(g.foods); }
    if (t && dist2(t, p) < 5) t = null; const s = t && this.toScreen(stage, 0, { x: t.x, y: t.y + 1.5, z: t.z }), show = !!t && !(s && s.x > stage.w * 0.06 && s.x < stage.w * 0.94 && s.y > stage.h * 0.1 && s.y < stage.h * 0.92); vis(this.arrow, show); if (!show) return; const a = -angDiff(stage.cams[0].s.yaw, Math.atan2(t.x - p.x, t.z - p.z)), R = Math.min(stage.w, stage.h) * 0.36; this.arrow.style.transform = `translate(${stage.w / 2 + Math.sin(a) * R}px,${stage.h / 2 - Math.cos(a) * R}px) rotate(${a}rad)`;
  }
  popups(stage, dt) {
    const l = stage.popups; if (l.length > 26) l.splice(0, l.length - 26); while (this.pool.length < l.length) { const e = h('span'); this.pops.append(e); this.pool.push(e); }
    stage.popups = l.filter((o) => (o.t += dt) < 1); this.pool.forEach((e, i) => { const o = stage.popups[i]; if (!o) { vis(e, false); return; } const v = this.me.length > 1 && dist2(o, this.me[1]) < dist2(o, this.me[0]) ? 1 : 0, s = this.toScreen(stage, v, o); vis(e, !!s); if (!s) return; put(e, String(o.text)); const c = 'pop ' + o.cls; if (e.className !== c) e.className = c; e.style.transform = `translate(${s.x}px,${s.y - o.t * 46}px) translate(-50%,-50%) scale(${Math.min(1, o.t * 9)})`; e.style.opacity = Math.min(1, (1 - o.t) * 3); });
  }
  net(stage) {
    const g = this.game, race = !!g.world.track; for (const p of g.players) { if (this.me.includes(p)) continue; let e = this.tags.get(p); if (!e) { e = h('span.tag', { text: p.name }); this.pops.append(e); this.tags.set(p, e); } const s = this.toScreen(stage, 0, { x: p.x, y: p.y + 4.2, z: p.z }); vis(e, !!s && !p.gone); if (s) e.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-100%)`; }
    for (const [p, e] of this.tags) if (!g.players.includes(p)) { e.remove(); this.tags.delete(p); } const l = [...g.players].sort((a, b) => (race ? a.place - b.place : (b.netCount || 0) - (a.netCount || 0))), key = l.map((p) => p.id + (race ? p.place : p.netCount || 0)).join(); if (key !== this.bk) { this.bk = key; this.board.replaceChildren(...l.map((p, i) => h('div' + (this.me.includes(p) ? '.me' : ''), h('b', i + 1 + '.'), h('span', p.name), h('em', race ? '' : String(p.netCount || 0))))); }
  }
}
