// Translations. T('key', {n: 3}) returns the text in the current language.
export const LANGS = ['en', 'sv'];
const dict = {};
export let lang = 'en';
export async function loadLangs() {
  await Promise.all(LANGS.map(async (l) => { const r = await fetch('i18n/' + l + '.json'); if (!r.ok) throw new Error('i18n ' + r.status); dict[l] = await r.json(); }));
}
export function setLang(l) { lang = LANGS.includes(l) ? l : 'en'; document.documentElement.lang = lang; }
export function browserLang() { for (const l of navigator.languages || [navigator.language]) { const s = String(l).slice(0, 2).toLowerCase(); if (LANGS.includes(s)) return s; } return 'en'; }
export const has = (k) => k in dict.en;
export const T = (k, v) => (dict[lang]?.[k] ?? dict.en?.[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (v && n in v ? v[n] : m));
export const num = (n) => Math.round(n).toLocaleString(lang === 'sv' ? 'sv-SE' : 'en-GB');
export const date = (d) => new Date(d).toLocaleDateString(lang === 'sv' ? 'sv-SE' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export const lapTime = (s) => clock(s) + (lang === 'sv' ? ',' : '.') + String(Math.floor((s % 1) * 100)).padStart(2, '0');
