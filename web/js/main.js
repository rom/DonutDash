// The application: loads everything, runs the frame loop and moves between
// menus, films, levels and online rounds.
import { Stage } from './view/stage.js';
import { Film, openingFilm, levelFilm, bossFilm, endingFilm } from './view/cinema.js';
import { Game, DT, NOINPUT } from './sim/game.js';
import { botInput } from './sim/ai.js';
import { LEVELS, DIFFS, DIFF_IDS, TOOLS, TOOL_IDS, newStats, levelUp } from './sim/data.js';
import { TitleScene } from './scene.js';
import { Hud } from './ui/hud.js';
import { screens, flags } from './ui/screens.js';
import { h, $, moveFocus } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { T, has, loadLangs, setLang, LANGS } from './i18n.js';
import { settings, saveSettings, progress, saveProgress, currentLang } from './profile.js';
import { input, bindingText, isTouch } from './input.js';
import { sound } from './audio/sound.js';
import { Net, applyState } from './net.js';

const RUSH = LEVELS.map((L, i) => i + 1).filter((n) => LEVELS[n - 1].boss);
const statsAt = (n) => { let s = newStats(); for (let i = 1; i < n; i++) s = levelUp(s, i, 8000, true).stats; return s; };
const params = new URLSearchParams(location.search);
const ink = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.6 * g + 0.1 * b > 0.55 ? '#2a1026' : '#ffffff'; };

class App {
  constructor() { this.config = { online: true, maxPlayers: 8, demoAfter: 60 }; this.state = 'boot'; this.framed = window.parent !== window; this.idle = 0; this.net = this.makeNet(); this.token = 0; }
  get diff() { return DIFF_IDS.includes(settings.diff) ? settings.diff : this.config.difficulty || 'normal'; }

  async start() {
    this.ui = $('#ui'); this.canvas = $('#view');
    await Promise.all([loadLangs(), fetch('api/config').then((r) => r.json()).then((c) => Object.assign(this.config, c)).catch(() => {})]); if (LANGS.includes(params.get('lang'))) { settings.lang = params.get('lang'); saveSettings(); } setLang(currentLang(this.config.language));
    try { this.stage = new Stage(this.canvas); } catch (e) { console.error(e); this.loading(T('nogl'), 0, true); return; }
    this.stage.say = (n) => sound.play(n); this.stage.bossName = (id) => this.bossTitle(id); this.scene = new TitleScene(this.stage); this.hud = new Hud($('#hud')); this.applySettings(); this.touchUI(); input.attach(this.canvas, $('#touch'));
    input.onPause = (k) => this.pauseKey(k); input.onAny = (e) => this.any(e); input.onNav = (d) => { if (this.ui.hidden) return false; sound.play('hover'); return moveFocus(d, this.ui); };
    addEventListener('resize', () => { this.stage.resize(); this.layout(); }); this.layout(); document.addEventListener('visibilitychange', () => { if (document.hidden) this.away(); else sound.unlock(); }); addEventListener('blur', () => this.away()); document.addEventListener('click', (e) => { sound.unlock(); if (e.target.closest('button')) sound.play('click'); }); addEventListener('pagehide', () => this.net.close());
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); }); requestAnimationFrame((t) => this.frame(t)); if (params.has('demo')) await this.demo(); else await this.title();
  }
  layout() { const p = innerHeight > innerWidth; document.documentElement.dataset.tall = String(p); }

  // --- settings ---------------------------------------------------------------
  applySettings(k) {
    const r = document.documentElement, all = !k; r.dataset.theme = settings.theme; r.style.setProperty('--ui', settings.ui); r.dataset.motion = settings.motion ? 'less' : 'full'; for (const [n, v] of [['--acc', settings.accent], ['--acc2', settings.accent2]]) if (settings.own) { r.style.setProperty(n, v); r.style.setProperty(n + 'ink', ink(v)); } else { r.style.removeProperty(n); r.style.removeProperty(n + 'ink'); }
    sound.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx }); if (this.stage) { this.stage.shakeOn = settings.shake && !settings.motion; if (all || k === 'quality') { this.stage.scale = 1; this.stage.setQuality(settings.quality); } if (k === 'dyn' && !settings.dyn) { this.stage.scale = 1; this.stage.resize(); } } $('#fps').hidden = !settings.fps; if (k === 'touch') this.touchUI();
  }
  setLang(l) { settings.lang = l; saveSettings(); setLang(l); this.touchUI(); this.show(this.screen, this.args, true); }
  fullscreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  // the arcade launcher's bridge understands this message; nothing secret in it
  exitToArcade() { this.endRun(); window.parent.postMessage({ source: 'arcade-bridge', type: 'exit', reason: 'menu' }, '*'); }
  touchUI() { const b = (a, ic, t) => h('div.tbtn.t-' + a, { 'data-a': a, role: 'button', 'aria-label': T('act.' + a) }, ic ? icon(ic) : t); $('#touch').replaceChildren(h('div.stick', h('div.knob')), b('pause', 'pause'), b('next', 'swap'), b('laugh', '', 'HA'), b('dash', 'dash'), b('tool', 'tool:hammer'), b('jump', 'jump')); if (input.fingers) { const s = $('#touch'); input.onStick = (f) => { const base = $('.stick', s), knob = $('.knob', s); base.classList.toggle('on', !!f); if (f) { base.style.left = f.ox + 'px'; base.style.top = f.oy + 'px'; knob.style.transform = `translate(${f.dx}px,${f.dy}px)`; } else base.style.left = base.style.top = knob.style.transform = ''; }; } }

  // --- screens ------------------------------------------------------------------
  show(name, args, keep) {
    const top = keep ? $('.scroll', this.ui)?.scrollTop : 0, key = keep && document.activeElement?.textContent; this.screen = name; this.args = args; this.idle = 0; if (!name) { this.ui.replaceChildren(); this.ui.hidden = true; return; } if (this.state === 'menu' && name !== 'gallery') this.scene.home(); this.ui.hidden = false; this.ui.dataset.screen = name; this.ui.dataset.over = String(this.state !== 'menu'); this.ui.replaceChildren(screens[name](this, args), flags(this, 'corner')); const sc = $('.scroll', this.ui); if (sc && top) sc.scrollTop = top; const all = [...this.ui.querySelectorAll('button:not(:disabled)')]; (key && all.find((b) => b.textContent === key) || $('.first', this.ui) || all[all.length > 1 && name !== 'title' ? 1 : 0])?.focus({ preventScroll: true });
  }
  confirm(text, yes, no) { this.show('confirm', { text, yes, no }); }
  loading(text, f, stuck) { const l = $('#load'); l.hidden = false; l.classList.toggle('stuck', !!stuck); $('p', l).textContent = text; $('.bar', l).style.setProperty('--v', f); }
  loaded() { $('#load').hidden = true; }
  async load(game) { const t = ++this.token, tip = 'loading.' + (1 + Math.floor(Math.random() * 5)); this.game = null; this.ready = false; this.loading(T(tip), 0); await this.stage.load(game, (f) => this.loading(T(tip), f)); if (t !== this.token) return false; this.game = game; this.ready = true; this.acc = 0; return true; }
  goalText(L) { const d = DIFFS[this.diff], g = L.goal; return g === 'boss' ? T('goal.boss', { b: T('boss.' + L.boss) }) : g === 'race' ? (d.place === 1 ? T('goal.race1') : T('goal.race', { n: d.place })) : T('goal.' + g, { n: ['feast', 'fight', 'smash'].includes(g) ? Math.max(1, Math.round(L.target * d.target)) : L.target }); }

  async title() {
    this.endRun(); this.play = null; this.film = null; $('#hud').replaceChildren(); this.mode('menu'); sound.setDuck(false); sound.music(0); this.show(null); const t = ++this.token; this.ready = false; this.scene.snap = true; if (this.stage.game !== this.scene.game || !this.scene.game) { this.loading(T('loading'), 0); await this.scene.load((f) => this.loading(T('loading'), f)); if (t !== this.token) return; } this.ready = true; this.loaded(); this.show('title'); this.scene.snap = false;
  }
  mode(s) { this.state = s; document.documentElement.dataset.state = s; input.playing = s === 'play'; input.clear(); }

  // --- playing --------------------------------------------------------------------
  // play: {mode: campaign|race|rush|demo|net, level, players}
  async begin(play, again) {
    this.play = play; const L = LEVELS[play.level - 1], camp = play.mode === 'campaign', n = play.players; this.show(null); this.mode('load'); sound.setDuck(false); const rush = play.mode === 'rush', stats = camp ? progress.stats : rush ? statsAt(play.level) : play.mode === 'demo' ? statsAt(play.level) : newStats();
    const chars = n > 1 ? settings.chars2 : [play.mode === 'demo' ? 'duo' : settings.char]; const game = new Game({ level: play.level, diff: this.diff, seed: camp && !again ? undefined : 1000 + play.level * 77 + Math.floor(Math.random() * 1e6), players: chars.map((c, i) => ({ char: c, stats, name: 'P' + (i + 1) })), lives: play.lives });
    if (!(await this.load(game))) return; this.me = game.players.filter((p) => !p.npc); this.setCams(n); this.hud.build(game, this.me, { mode: play.mode }); sound.music(play.level); this.loaded(); if (L.boss && !progress.met.includes(L.boss) && play.mode !== 'demo') { progress.met.push(L.boss); saveProgress(); }
    const go = () => { this.film = null; this.titleCard(null); this.mode(play.mode === 'demo' ? 'demo' : 'play'); this.setCams(n); this.hints(L, play); }; if (again) return go(); const shots = [...levelFilm(this.stage, play.level), ...(L.boss ? bossFilm(this.stage) : [])]; if (!camp && shots[0].say) shots[0].say = null; if (L.boss && play.mode === 'rush') shots.shift(); this.runFilm(shots, go); this.titleCard(rush ? T('rush.n', { a: RUSH.indexOf(play.level) + 1, b: RUSH.length }) : T('map.level', { n: play.level }), T('level.' + play.level), this.goalText(L));
  }
  setCams(n) { const s = this.stage; while (s.cams.length < n) s.cams.push(s.cam()); s.cams.length = n; s.cams.forEach((c) => (c.s.init = false)); s.fx.shake = 0; }
  hints(L, play) {
    if (play.mode === 'demo') return; const say = (k) => this.hud.hint(this.me.map((p, i) => T('hint.' + k, Object.fromEntries(['move', 'jump', 'tool', 'dash', 'laugh', 'next'].map((a) => [a, bindingText(a, i)])))).filter((t, i, l) => l.indexOf(t) === i).join('\n')), n = play.level, k = L.goal === 'race' ? 'race' : play.mode !== 'campaign' ? null : { 1: 'move', 2: 'tool', 4: 'laugh', 5: 'boss', 7: 'robots', 8: 'smash', 12: 'rescue', 13: 'reflect' }[n] || (L.goal === 'boss' ? 'boss' : null); if (k) say(k); if (n === 1 && play.mode === 'campaign') setTimeout(() => { if (this.play === play && this.game?.state === 'play') say('tool'); }, 10000);
  }
  runFilm(shots, end) { this.mode('film'); this.filmBorn = performance.now(); this.film = new Film(this.stage, shots, (k, who) => this.subtitle(k, who), end); }
  subtitle(k, who) { const s = $('#sub'); s.hidden = !k; if (!k) return; const t = T(k); s.textContent = t; s.classList.toggle('shout', k.startsWith('boss.')); const vo = k.startsWith('boss.') ? 'boss' : k === 'film.o3' ? 'bob' : k === 'film.o2' ? 'meg' : who; if (vo) sound.play('talk', { who: vo, len: t.length }); }
  titleCard(a, b, c) { const e = $('#card'); e.hidden = !a; e.classList.remove('bossy'); if (a) e.replaceChildren(h('small', a), h('b', b), h('span', c)); }
  bossTitle(id) { const e = $('#card'); e.hidden = false; e.classList.add('bossy'); e.replaceChildren(h('b', T('boss.' + id))); }

  async campaign(level, players) {
    this.show(null); await this.newRun('campaign', players); const play = { mode: 'campaign', level, players }; if (level === 1 && !progress.intro) { progress.intro = true; saveProgress(); await this.filmScene('opening', () => this.begin(play)); } else this.begin(play);
  }
  quickRace(level, players) { this.run = null; this.begin({ mode: 'race', level, players }); }
  async rush() { this.show(null); await this.newRun('bossrush', 1); this.begin({ mode: 'rush', level: RUSH[0], players: 1, lives: DIFFS[this.diff].lives }); }
  async filmScene(which, then) {
    this.show(null); this.mode('load'); const o = which === 'opening', game = new Game({ level: { world: o ? 'woods' : 'planet', goal: 'feast', food: o ? 'donut' : 'mix', target: 1 }, levelNo: 1, seed: o ? 1077 : 77, scenery: true, players: [] }); if (o) { const w = game.world, clear = (q, x, z, r) => Math.hypot(q.x - x, q.z - z) > r; w.obstacles = w.obstacles.filter((q) => clear(q, 0, 2, 12) && clear(q, -7, 22, 17)); } if (!(await this.load(game))) return; $('#hud').replaceChildren(); this.setCams(1); this.loaded(); sound.music(o ? 1 : 31); this.runFilm((o ? openingFilm : endingFilm)(this.stage), () => { this.film = null; this.stage.dropActors(); then(); });
  }
  filmOnly(w) { this.filmScene(w, () => (w === 'ending' ? this.credits(() => this.title()) : this.title())); }
  credits(done) { this.mode('over'); this.show('about', { done }); }

  finished() { // win or lose, a moment after the last event
    const g = this.game, p = this.play, r = g.result, lost = { ko: 'lose.ko', time: 'lose.time', place: 'lose.place' }[r.why], out = { ...r, head: () => (r.won ? (g.boss ? T('win.boss', { b: T('boss.' + g.boss.id) }) : T('win.head')) : T(lost)) }; this.mode('over');
    if (p.mode === 'demo') return this.nextDemo(); if (p.mode === 'race') return this.raceResult(g, out);
    if (this.run) { this.run.score += r.score; this.run.level = p.level; out.total = this.run.score; }
    if (p.mode === 'rush') { const i = RUSH.indexOf(p.level); if (r.won && i + 1 < RUSH.length) { out.actions = [[() => T('rush.n', { a: i + 2, b: RUSH.length }), () => this.begin({ ...p, level: RUSH[i + 1], lives: g.lives })], [() => T('title'), () => this.over(() => this.title())]]; delete out.stars; return this.show('result', out); } delete out.stars; const end = () => this.over(() => { out.actions = [[() => T('again'), () => this.rush()], [() => T('title'), () => this.title()]]; this.show('result', out); }); if (!r.won) return end(); out.head = () => T('win.all'); return this.credits(end); }
    const d = this.diff, n = p.level; if (r.won) { const first = n > progress.won[d], up = levelUp(progress.stats, n, r.score, first); progress.stats = up.stats; out.gain = up.gain; if (first) { progress.won[d] = n; out.tool = TOOL_IDS.find((t) => TOOLS[t].unlock === n + 1); } progress.stars[d][n] = Math.max(progress.stars[d][n] || 0, r.stars); if (r.score > (progress.best[d][n] || 0)) { out.record = !!progress.best[d][n]; progress.best[d][n] = r.score; } if (n === 40) progress.ended = true; saveProgress(); }
    if (r.won && n < 40) { out.actions = [[() => T('next'), () => this.begin({ ...p, level: n + 1 })], [() => T('map'), () => this.over(() => this.toMap(p))]]; [1, 2, 3].forEach((k) => k <= r.stars && setTimeout(() => sound.play('star', { i: k - 1 }), k * 250)); return this.show('result', out); }
    if (r.won) return this.filmScene('ending', () => this.credits(() => { out.head = () => T('win.all'); this.over(() => { out.actions = [[() => T('title'), () => this.title()]]; this.show('result', out); }); }));
    this.over(() => { out.actions = [[() => T('again'), async () => { await this.newRun('campaign', p.players); this.begin(p, true); }], [() => T('map'), () => this.toMap(p)]]; this.show('result', out); });
  }
  async toMap(p) { await this.title(); if (this.screen === 'title') this.show('map', { players: p.players, level: Math.min(40, p.level + 1) }); }
  raceResult(g, out) {
    const p = this.play, l = [...g.players].sort((a, b) => a.place - b.place), t = Math.min(...this.me.map((q) => q.done || 1e9)); if (t < 1e9 && t < (progress.laps[p.level] || 1e9)) { out.record = !!progress.laps[p.level]; progress.laps[p.level] = Math.round(t * 100) / 100; saveProgress(); } const place = Math.min(...this.me.map((q) => q.place)); out.head = () => (place === 1 ? T('race.won') : T('race.place', { n: place })); out.won = place <= 3; delete out.stars; delete out.bonus; const mine = this.me; out.extra = () => h('ol.podium', l.map((q) => h('li' + (mine.includes(q) ? '.me' : ''), h('b', q.place + '.'), h('span', q.npc ? T('mon.' + q.model) : mine.length > 1 ? T('map.p', { n: mine.indexOf(q) + 1 }) : settings.name || T('char.' + q.char))))); out.actions = [[() => T('again'), () => this.begin(p, true)], [() => T('back'), async () => { await this.title(); this.show('race', { track: p.level, players: p.players }); }]]; this.show('result', out);
  }

  // --- runs and the top 10 ------------------------------------------------------------
  async newRun(mode, players) { this.endRun(); const run = (this.run = { mode, players, score: 0, level: 1, diff: this.diff, token: '' }); try { const r = await fetch('api/runs', { method: 'POST' }); run.token = (await r.json()).run || ''; } catch { /* offline: the run just is not listed */ } }
  // hand in the run; asks for a name first when it made the list
  async over(then) {
    const run = this.run; this.run = null; if (!run || !run.score || !run.token) return then(); let top = false; try { const { scores } = await (await fetch('api/scores?difficulty=' + run.diff)).json(); top = scores.length < 10 || run.score > scores[scores.length - 1].score; } catch { return then(); }
    const send = async (name) => { try { const r = await this.submit(run, name), j = await r.json(); if (!r.ok) this.toast(T(has('score.err.' + j.error) ? 'score.err.' + j.error : 'score.err')); else if (j.rank) this.toast(T('score.rank', { n: j.rank })); } catch { this.toast(T('score.err')); } then(); }; if (top) this.show('name', { score: run.score, done: send }); else send(settings.name);
  }
  submit(run, name) { return fetch('api/scores', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ run: run.token, name, score: run.score, difficulty: run.diff, level: run.level, mode: run.mode, players: run.players }) }); }
  endRun() { const r = this.run; this.run = null; if (r && r.score && r.token) this.submit(r, settings.name).catch(() => {}); }
  toast(t) { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(this.toastT); this.toastT = setTimeout(() => (e.hidden = true), 4500); }

  // --- pause ----------------------------------------------------------------------------
  pauseKey(k) {
    if (this.state === 'play') return this.pause(); if (this.state === 'film') return this.film?.skip(); if (this.state === 'demo') return this.title(); if (k !== 'esc' || this.ui.hidden) return;
    if (this.screen === 'pause') return this.resume(); if (this.screen === 'lobby') return this.net.leave(); if (this.screen === 'confirm') return this.args.no(); const b = $('.back', this.ui); if (b) b.click();
  }
  pause() { if (this.state !== 'play' || (this.game?.state !== 'play' && this.game?.state !== 'count')) return; this.mode('pause'); sound.setDuck(true); this.show('pause'); }
  resume() { if (this.state !== 'pause') return; this.mode('play'); sound.setDuck(false); this.show(null); this.acc = 0; this.canvas.focus?.(); }
  restart() { const p = this.play; this.begin(p, true); }
  quit() { if (this.play?.mode === 'net') return this.net.leave(); this.title(); }
  away() { if (this.play?.mode === 'net') input.clear(); else if (this.state === 'play') this.pause(); if (document.hidden && sound.ctx) sound.ctx.suspend().catch(() => {}); }

  // --- demo --------------------------------------------------------------------------------
  async demo() { this.endRun(); this.demoI = -1; await this.nextDemo(); }
  nextDemo() { const L = [1, 9, 20, 11, 27, 16, 34, 40, 7, 30]; this.demoI = (this.demoI + 1) % L.length; this.demoT = 0; return this.begin({ mode: 'demo', level: L[this.demoI], players: 1 }); }
  any(e) { this.idle = 0; sound.unlock(); if (this.play?.mode === 'demo' && this.state !== 'load') { this.title(); return; } if (this.state === 'film' && !(e.type === 'keydown' && /^(F\d+|Shift|Control|Alt|Meta|Escape|KeyP)/.test(e.code || '')) && performance.now() - this.filmBorn > 350) this.film.skip(); }

  // --- online --------------------------------------------------------------------------------
  makeNet() {
    const app = this, n = { sock: null, results: null, send: (t, o) => n.sock?.send(t, o), close() { n.sock?.close(); n.sock = null; }, connect() { n.close(); n.results = null; n.sock = new Net((m) => n.on(m)); }, host() { n.connect(); n.send('host', { name: settings.name, char: settings.char }); }, join(code) { n.connect(); n.send('join', { code, name: settings.name, char: settings.char }); }, async leave(error) { n.send('leave'); n.close(); if (app.play?.mode === 'net') await app.title(); app.show('online', { error }); },
      on(m) {
        const g = app.play?.mode === 'net' ? app.game : null, find = (id) => g?.players.find((p) => p.id === id), me = app.me?.[0]; switch (m.t) {
          case 'room': n.room = m; if (app.state === 'menu') app.show('lobby', m, app.screen === 'lobby'); break; case 'err': n.close(); app.show('online', { error: () => T('net.err.' + m.err) }); break; case 'lost': n.sock = null; n.leave(() => T('net.lost')); break; case 'load': n.begin(m); break; case 'go': if (g) { g.countT = 3.6; n.wait = false; } else n.early = true; break;
          case 's': if (!g) return; if (m.left !== undefined && g.goal === 'feast') g.left = m.left; for (const [id, s, c] of m.all || []) { const p = find(id); if (!p) continue; p.netCount = c; if (p.ctl === 'remote') applyState(p, s); } break;
          case 'eat': g?.netEat(m.food, m.by, m.new); { const p = find(m.by); if (p) p.netCount = (p.netCount || 0) + 1; } break; case 'bonk': if (g && m.id === me.id) g.netStun(me, 0.7); break; case 'laugh': { const p = find(m.by); if (p && p !== me) { p.laughT = 2.4; g.emit('laugh', { p }); if (Math.hypot(p.x - me.x, p.z - me.z) < 30) g.netStun(me, 1.3); } break; }
          case 'finish': { const p = find(m.by); if (p && p !== me) { p.done = m.time; p.place = ++g.places; } break; } case 'left': { const p = find(m.id); if (p) { p.gone = true; g.players = g.players.filter((q) => q !== p); } break; } case 'end': n.results = m; n.end(); break;
        }
      },
      async begin(m) {
        app.show(null); app.mode('load'); n.wait = true; n.early = false; app.play = { mode: 'net', level: m.level, players: 1 }; app.run = null; const you = n.room.you, game = new Game({ level: m.level, diff: 'normal', seed: m.seed || 1, net: n.sock.hooks(), players: m.players.map((p) => ({ id: p.id, name: p.name, char: p.char, ctl: p.id === you ? 'input' : 'remote', stats: newStats() })), versus: true, unlocked: 40 });
        if (!(await app.load(game))) return; if (!n.sock) return; app.me = [game.players.find((p) => p.id === you)]; app.setCams(1); app.hud.build(game, app.me, { mode: 'net', net: true }); sound.music(m.level); app.loaded(); app.mode('play'); if (n.early) { game.countT = 3.6; n.wait = false; } else n.send('loaded'); if (game.goal === 'race') app.hints(LEVELS[m.level - 1], app.play);
      },
      async end() { const place = n.results.players.find((p) => p.id === n.room.you)?.place; sound.play(place === 1 ? 'win' : 'finish'); app.mode('over'); app.hud.say(place === 1 ? T('race.won') : T('race.place', { n: place }), 'go', 2.5); await new Promise((r) => setTimeout(r, 2500)); if (!n.sock) return; app.play = null; await app.title(); if (n.sock && app.screen === 'title') app.show('lobby', n.room); },
    }; return n;
  }

  // --- frame loop -------------------------------------------------------------------------------
  frame(now) {
    requestAnimationFrame((t) => this.frame(t)); const dt = Math.min(0.1, Math.max(0, (now - (this.lastT || now)) / 1000)); this.lastT = now; if (document.hidden) { if (this.play?.mode === 'net') this.step(dt); return; } input.poll(dt); if (!this.ready) return; const st = this.stage; $('#touch').hidden = !(this.state === 'play' && isTouch()); this.measure(dt);
    if (this.state === 'menu') { this.scene.update(dt); st.render(1); if (this.screen === 'title' && this.config.demoAfter > 0) { this.idle += dt; if (this.idle > this.config.demoAfter) this.demo(); } return; }
    if (this.film) { const g = st.game; st.sync(g, dt); g.events.splice(0).forEach((e) => { st.event(e); sound.event(e); }); this.film.update(dt); this.demoBar(); if (this.ready) st.render(1); return; } const g = this.game; if (!g) return;
    const run = this.state === 'play' || this.state === 'demo' || this.state === 'over'; if (run) this.step(dt); const live = this.game; if (live !== g || !this.ready) return; st.sync(g, run ? dt : 0); this.me.forEach((p, i) => st.follow(st.cams[i], p, g, run ? dt : 0, run ? input.takeLook(i) : null)); st.render(this.me.length); this.hud.update(st, run ? dt : 0, this.play?.mode === 'net' && this.net.wait); this.demoBar(dt);
    if (this.play?.mode === 'net') { this.sendT = (this.sendT || 0) + dt; if (this.sendT > 1 / 15 && this.state === 'play' && g.state === 'play') { this.sendT = 0; this.net.sock?.state(this.me[0]); } } else if ((g.state === 'win' || g.state === 'lose') && (this.state === 'play' || this.state === 'demo') && g.overT > (g.state === 'win' ? 2.2 : 1.6)) this.finished(); if (this.state === 'demo' && (this.demoT += dt) > 32) this.nextDemo();
  }
  step(dt) {
    const g = this.game, st = this.stage; if (!g) return; this.acc = Math.min(0.12, (this.acc || 0) + dt); while (this.acc >= DT) { this.acc -= DT; const ins = []; this.me.forEach((p, i) => { ins[g.players.indexOf(p)] = this.state === 'demo' ? botInput(g, p) : this.state === 'play' ? input.read(i, this.me.length, st.cams[i].s.yaw, !!g.world.track, DT) : NOINPUT; }); g.step(ins); input.endStep(); }
    for (const e of g.events.splice(0)) { st.event(e); sound.event(e); this.hud.event(e); if (e.t === 'win' || e.t === 'lose') sound.stopMusic(); if (e.t === 'hurt' && this.me.includes(e.p) && isTouch()) navigator.vibrate?.(40); if (e.t === 'go') this.titleCard(null); }
  }
  demoBar() { const d = $('#demo'), on = this.play?.mode === 'demo' && this.state !== 'menu'; if (d.hidden === on) { d.hidden = !on; d.textContent = T('demo.banner'); } }
  // lower the resolution when the machine cannot keep up, and raise it again
  measure(dt) {
    if (!dt) return; this.ms = (this.ms || 16) * 0.95 + dt * 1000 * 0.05; this.mt = (this.mt || 0) + dt; if (settings.fps && this.mt % 0.5 < dt) $('#fps').textContent = Math.round(1000 / this.ms) + ' fps · ' + Math.round(this.stage.scale * 100) + ' % · ' + this.stage.qName; if (this.mt < 2 || !settings.dyn) return; this.mt = 0; const s = this.stage; if (this.ms > 24 && s.scale > 0.5) s.scale = Math.max(0.5, s.scale * 0.85); else if (this.ms < 17.4 && s.scale < 1 && this.calm > 3) { s.scale = Math.min(1, s.scale * 1.1); this.calm = 0; } else { this.calm = (this.calm || 0) + 1; return; } s.resize();
  }
}
const app = new App(); window.donut = app;
app.start().catch((e) => { console.error(e); const l = $('#load'); l.hidden = false; $('p', l).textContent = String(e.message || e); });
