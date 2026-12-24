// What the browser remembers: settings and progress. Everything read from
// localStorage is checked, because the arcade launcher (and curious players)
// write there too.
import { CHARS, DIFF_IDS, newStats } from './sim/data.js';
import { LANGS, browserLang } from './i18n.js';

export const THEMES = ['strawberry', 'mint', 'liquorice', 'galaxy', 'lava', 'vanilla', 'contrast'];
export const ACTIONS = ['up', 'down', 'left', 'right', 'jump', 'tool', 'dash', 'laugh', 'next', 'prev', 'pause'];
export const KEYS1 = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], jump: ['Space'], tool: ['KeyJ', 'KeyF'], dash: ['ShiftLeft', 'KeyK'], laugh: ['KeyL', 'KeyR'], next: ['KeyE'], prev: ['KeyQ'], pause: ['KeyP'] };
export const KEYS2 = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['Enter'], tool: ['Period'], dash: ['ShiftRight'], laugh: ['Comma'], next: ['Slash'], prev: ['Minus'], pause: ['Backspace'] };
const clone = (o) => JSON.parse(JSON.stringify(o));
const defaults = () => ({ lang: '', name: '', diff: '', theme: 'strawberry', own: false, accent: '#ff5fa2', accent2: '#ffd23f', ui: 1, quality: 'auto', dyn: true, fps: false, shake: true, motion: matchMedia('(prefers-reduced-motion: reduce)').matches, master: 0.8, music: 0.6, sfx: 0.9, touch: 'auto', sens: 1, invert: false, keys: [clone(KEYS1), clone(KEYS2)], char: 'duo', chars2: ['meg', 'bob'] });
const read = (k) => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: the session still works */ } };

const oneOf = { lang: ['', ...LANGS], diff: ['', ...DIFF_IDS], theme: THEMES, quality: ['auto', 'low', 'medium', 'high', 'ultra'], touch: ['auto', 'on', 'off'], char: Object.keys(CHARS) };
const range = { ui: [0.7, 1.6], master: [0, 1], music: [0, 1], sfx: [0, 1], sens: [0.3, 3] };
function loadSettings() {
  const d = defaults(), s = read('donutdash.settings');
  for (const k of Object.keys(d)) {
    const v = s[k]; if (v === undefined || typeof v !== typeof d[k]) continue;
    if (k in oneOf ? oneOf[k].includes(v) : k in range ? v >= range[k][0] && v <= range[k][1] : k.startsWith('accent') ? /^#[0-9a-f]{6}$/i.test(v) : k === 'keys' || k === 'chars2' ? false : true) d[k] = v;
  }
  if (Array.isArray(s.keys)) [0, 1].forEach((i) => ACTIONS.forEach((a) => { const v = s.keys[i]?.[a]; if (Array.isArray(v)) d.keys[i][a] = v.filter((c) => typeof c === 'string' && c.length < 30).slice(0, 2); }));
  if (Array.isArray(s.chars2) && s.chars2.length === 2 && s.chars2.every((c) => oneOf.char.includes(c))) d.chars2 = s.chars2;
  d.name = d.name.slice(0, 16); return d;
}
export const settings = loadSettings();
export const saveSettings = () => write('donutdash.settings', settings);
// the player's choice, the browser's language, the server's suggestion
export const currentLang = (fallback) => settings.lang || browserLang() || fallback || 'en';

function loadProgress() {
  const p = read('donutdash.progress'), n = (v, lo, hi, d) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d), out = { stats: newStats(), won: {}, stars: {}, best: {}, laps: {}, met: [], intro: !!p.intro, ended: !!p.ended };
  const s = p.stats || {}; out.stats = { level: n(s.level, 0, 1e6, 0), xp: n(s.xp, 0, 1e9, 0), strength: n(s.strength, 10, 120, 10), stamina: n(s.stamina, 100, 300, 100), hp: n(s.hp, 0, 150, 0) };
  for (const d of DIFF_IDS) { out.won[d] = Math.floor(n(p.won?.[d], 0, 40, 0)); out.stars[d] = {}; out.best[d] = {}; for (let i = 1; i <= 40; i++) { if (p.stars?.[d]?.[i]) out.stars[d][i] = Math.floor(n(p.stars[d][i], 1, 3, 1)); if (p.best?.[d]?.[i]) out.best[d][i] = n(p.best[d][i], 0, 1e9, 0); } }
  for (let i = 1; i <= 40; i++) if (Number.isFinite(p.laps?.[i])) out.laps[i] = p.laps[i];
  if (Array.isArray(p.met)) out.met = p.met.filter((x) => typeof x === 'string').slice(0, 50); return out;
}
export let progress = loadProgress();
export const saveProgress = () => write('donutdash.progress', progress);
export function wipeProgress() { try { localStorage.removeItem('donutdash.progress'); } catch { /* nothing to remove */ } progress = loadProgress(); }
export function resetKeys() { settings.keys = [clone(KEYS1), clone(KEYS2)]; saveSettings(); }
