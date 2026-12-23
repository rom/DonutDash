// Takes the pictures in docs/images from the running game. The test bot plays.
//   bin/donutdash -port 18080 -unlock-all &   node tools/screenshots.cjs [name ...]
const path = require('node:path'); const { chromium, devices } = require('playwright');
const url = process.env.URL || 'http://127.0.0.1:18080/', out = process.env.OUT || path.join(__dirname, '../docs/images');
// name: [level, seconds the bot plays first, options]
const LEVELS = { woods: [1, 9], jungle: [6, 5], desert: [11, 10], peaks: [17, 14], coast: [21, 9], galaxy: [27, 10], planet: [31, 10], lava: [36, 10], race: [9, 9], stoneboss: [5, 4], donutcloud: [10, 6], pepperoni: [15, 5], pastarotta: [20, 6], karamellstorm: [25, 6], galaxyshark: [30, 6], sprinklezilla: [35, 6], lavaum: [40, 8], laugh: [6, 11, { laugh: 1 }], frostdragon: [18, 9], pepdragon: [28, 5], drilldragon: [33, 5], lakrits: [38, 8], robots: [23, 60, { robots: 1 }], coop: [13, 9, { players: 2 }] };
const SCREENS = ['title', 'title-sv', 'map', 'settings', 'help', 'gallery', 'pufferfish', 'film', 'phone'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const open = async (o = {}, lang = 'en') => { const c = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, ...o }); await c.addInitScript((lang) => localStorage.setItem('donutdash.settings', JSON.stringify({ lang, quality: 'high', dyn: false, master: 0, touch: 'auto' })), lang); const p = await c.newPage(); p.setDefaultTimeout(100000); await p.goto(url); await ready(p, ['menu']); await p.evaluate(() => { donut.config.demoAfter = 0; donut.stage.scale = 0.15; donut.stage.resize(); }); return p; };
  const ready = (p, l) => p.waitForFunction((l) => window.donut && donut.ready && l.includes(donut.state) && document.getElementById('load').hidden, l);
  const frames = (p, n) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); }, n);
  const shoot = async (p, name) => { await p.evaluate(() => { donut.stage.scale = 1; donut.stage.resize(); }); await frames(p, 2); await p.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 82 }); console.log(name); };
  const level = async (name) => {
    const [n, secs, o = {}] = LEVELS[name], p = await open(); await p.evaluate(([n, k]) => donut.begin({ mode: 'campaign', level: n, players: k }, true), [n, o.players || 1]); await p.waitForTimeout(300); await ready(p, ['play']);
    await p.evaluate(async ([secs, o]) => { const { botInput } = await import('/js/sim/ai.js'), { input } = await import('/js/input.js'), g = donut.game; input.read = (i) => botInput(g, donut.me[i]); while (g.time < secs && g.state !== 'win' && !(o.robots && g.robots.length)) { g.step(g.players.map((q) => (q.npc ? undefined : botInput(g, q)))); g.events.length = 0; } for (const q of donut.me) q.hp = Math.max(q.hp, q.hpMax * 0.7); if (o.laugh) donut.me[0].laugh = 100; }, [secs, o]);
    if (o.laugh) await p.evaluate(async () => { const { input } = await import('/js/input.js'), r = input.read; input.read = (i) => ({ ...r(i), laugh: true }); }); await frames(p, o.laugh ? 5 : 25); await shoot(p, name); await p.context().close();
  };
  const screen = async (name) => {
    const p = await open(name === 'phone' ? devices['iPhone 13'] : {}, name === 'title-sv' || name === 'phone' ? 'sv' : 'en'); if (name === 'gallery') await p.evaluate(() => donut.show('gallery', { id: 'bob', kind: 'char' })); else if (name === 'pufferfish') await p.evaluate(() => { donut.show('gallery', { id: 'puffer', kind: 'char' }); donut.stage.actors[0].st.glide = true; }); else if (['map', 'settings', 'help'].includes(name)) await p.evaluate((n) => donut.show(n, n === 'map' ? { players: 1 } : {}), name); else if (name === 'film') { await p.evaluate(() => donut.filmOnly('opening')); await ready(p, ['film']); await p.evaluate(() => { donut.film.i = 0; donut.film.next(); for (let q = 0; q < 14; q++) donut.film.update(0.1); }); }
    await frames(p, 12); await shoot(p, name); await p.context().close();
  };
  const want = process.argv.slice(2), queue = [...Object.keys(LEVELS), ...SCREENS].filter((n) => !want.length || want.includes(n));
  await Promise.all([1, 2].map(async () => { while (queue.length) { const n = queue.shift(); try { await (LEVELS[n] ? level : screen)(n); } catch (e) { console.log('FAIL', n, e.message.slice(0, 300)); process.exitCode = 1; } } })); await b.close();
})();
