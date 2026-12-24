// Both languages have the same texts with the same placeholders, and every
// name the game data and the client ask for exists.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { LEVELS, BOSSES, TOOL_IDS, MONSTERS, ROBOTS, DIFF_IDS, WORLDS, CHARS } from '../web/js/sim/data.js';
const read = (l) => JSON.parse(fs.readFileSync(new URL(`../web/i18n/${l}.json`, import.meta.url))), en = read('en'), sv = read('sv');
const holes = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join();

test('English and Swedish match', () => {
  assert.deepEqual(Object.keys(sv).sort(), Object.keys(en).sort());
  for (const k in en) { assert.equal(holes(sv[k]), holes(en[k]), k); assert.ok(String(en[k]).trim() && String(sv[k]).trim(), k); }
});

test('the first browser language that the game has decides', async () => {
  const { browserLang } = await import('../web/js/i18n.js'), real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const pick = (...languages) => { Object.defineProperty(globalThis, 'navigator', { value: { languages }, configurable: true }); return browserLang(); };
  assert.equal(pick('sv-SE', 'en'), 'sv'); assert.equal(pick('en-GB', 'sv'), 'en'); assert.equal(pick('de', 'sv'), 'sv'); assert.equal(pick('de'), ''); if (real) Object.defineProperty(globalThis, 'navigator', real);
});

test('all names in the game data are translated', () => {
  const ids = (o) => (Array.isArray(o) ? o.map((x) => x.id ?? x) : Object.keys(o)), need = LEVELS.map((_, i) => `level.${i + 1}`);
  for (const b of ids(BOSSES)) need.push(`boss.${b}`, `boss.${b}.d`, `boss.${b}.say`);
  for (const t of TOOL_IDS) need.push(`tool.${t}`, `tool.${t}.d`);
  for (const d of DIFF_IDS) need.push(`diff.${d}`, `diff.${d}.d`);
  for (const m of ids(MONSTERS)) need.push(`mon.${m}`); for (const r of ids(ROBOTS)) need.push(`robot.${r}`); for (const w of ids(WORLDS)) need.push(`world.${w}`); for (const c of ids(CHARS)) need.push(`char.${c}`);
  assert.deepEqual(need.filter((k) => !(k in en)), []);
});

test('all fixed keys in the client exist', () => {
  const files = fs.readdirSync(new URL('../web/js', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'i18n.js'), missing = [];
  for (const f of files) for (const m of fs.readFileSync(path.join(import.meta.dirname, '../web/js', f), 'utf8').matchAll(/\bT\('([^']+)'\s*[,)]/g)) if (!(m[1] in en)) missing.push(`${f}: ${m[1]}`);
  assert.deepEqual(missing, []);
});

test('a refused score is explained in words', () => {
  assert.ok('score.err' in en);
  for (const code of ['origin', 'slowdown', 'ticket', 'implausible', 'storage']) assert.ok(`score.err.${code}` in en, code);
});
