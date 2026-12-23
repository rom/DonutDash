// h('button.big', {onclick, text}, ...children) makes elements. Text always
// goes through textContent, so names from other players cannot inject HTML.
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'text') e.textContent = v; else if (k === 'vars') for (const [n, x] of Object.entries(v)) e.style.setProperty('--' + n, x); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false)); return e;
}
export const $ = (s, r = document) => r.querySelector(s);

// arrow keys and gamepads move the focus to the nearest control in that direction
export function moveFocus(dir, root) {
  const all = [...root.querySelectorAll('button:not(:disabled),input,select,summary,a[href]')].filter((e) => e.offsetParent !== null); if (!all.length) return false; const cur = document.activeElement; if (!all.includes(cur)) { (all.find((e) => e.autofocus || e.classList.contains('first')) || all[0]).focus(); return true; }
  if ((cur.type === 'range' || cur.tagName === 'SELECT') && (dir === 'left' || dir === 'right')) return false; if (cur.type === 'text' && (dir === 'left' || dir === 'right')) return false; const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bd = 1e9;
  for (const e of all) { if (e === cur) continue; const b = e.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay, gapX = Math.max(0, b.left - a.right, a.left - b.right), gapY = Math.max(0, b.top - a.bottom, a.top - b.bottom), ok = dir === 'left' ? b.right <= a.left + 4 : dir === 'right' ? b.left >= a.right - 4 : dir === 'up' ? b.bottom <= a.top + 4 : b.top >= a.bottom - 4; if (!ok) continue; const d = dir === 'left' || dir === 'right' ? Math.abs(dx) + gapY * 5 + Math.abs(dy) * 0.5 : Math.abs(dy) + gapX * 3 + Math.abs(dx) * 0.25; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); } return true;
}
