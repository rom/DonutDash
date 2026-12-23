// Small drawn icons, as SVG elements (no emoji: they look different everywhere).
const NS = 'http://www.w3.org/2000/svg';
const P = {
  gear: [['path', { d: 'M24 6l4 1 1 5 4 2 5-2 3 4-3 4 1 5 5 3-1 5-5 1-2 4 2 5-4 3-4-3-5 1-3 5-5-1-1-5-4-2-5 2-3-4 3-4-1-5-5-3 1-5 5-1 2-4-2-5 4-3 4 3 5-1z', fill: '#ffcf4a', stroke: '#5a3a10', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }], ['circle', { cx: 24, cy: 27, r: 6, fill: '#5a3a10' }]],
  'tool:hammer': [['path', { d: 'M21 18l6 0 2 24-10 0z', fill: '#b9783c' }], ['path', { d: 'M8 8h24l8 6-8 5H8z', fill: '#c9d3e0' }]],
  'tool:spade': [['path', { d: 'M22 4h5v22h-5z', fill: '#b9783c' }], ['path', { d: 'M17 2h15v5H17zM14 24h21v9q-3 9-10.500 12Q17 42 14 33z', fill: '#9fb2c8' }]],
  'tool:pick': [['path', { d: 'M21 10h6v35h-6z', fill: '#b9783c' }], ['path', { d: 'M3 20Q12 6 24 6t21 14Q34 13 24 14T3 20z', fill: '#c9d3e0' }]],
  'tool:saw': [['path', { d: 'M4 14h12v17H4zM8 18v9h4v-9z', fill: '#e0662e', 'fill-rule': 'evenodd' }], ['path', { d: 'M16 15l29 3v8l-3 3-3-3-3 3-3-3-3 3-3-3-3 3-3-3-3 3-2-3z', fill: '#c9d3e0' }]],
  'tool:sledge': [['path', { d: 'M21 20h6v26h-6z', fill: '#b9783c' }], ['rect', { x: 6, y: 4, width: 36, height: 18, rx: 3, fill: '#7f8c9f' }], ['rect', { x: 6, y: 4, width: 7, height: 18, rx: 2, fill: '#c9d3e0' }]],
  'tool:spatula': [['path', { d: 'M22 22h5v24h-5z', fill: '#5a3a2a' }], ['path', { d: 'M13 3h22v18q-11 6-22 0zM17 7v10h3V7zM23 7v11h3V7zM29 7v10h3V7z', fill: '#ffcf3a', 'fill-rule': 'evenodd' }]],
  'char:meg': [['path', { d: 'M4 30Q6 12 26 11l7-8 2 11q10 6 9 17-9 11-24 10T4 30z', fill: '#5f86a8' }], ['path', { d: 'M8 32q14 6 34-1-8 9-20 9T8 32z', fill: '#eef4f8' }], ['path', { d: 'M12 33l3 5 3-4 3 5 3-4 3 4 3-5 3 4 2-5z', fill: '#fff', stroke: '#33475a' }], ['circle', { cx: 32, cy: 22, r: 4.500, fill: '#fff' }], ['circle', { cx: 33, cy: 22, r: 2.200, fill: '#1a1a22' }]],
  'char:bob': [['circle', { cx: 24, cy: 27, r: 17, fill: '#6b4a38' }], ['path', { d: 'M7 22Q8 6 24 6t17 16z', fill: '#ffc928' }], ['path', { d: 'M5 21h38v4H5z', fill: '#e0a010' }], ['ellipse', { cx: 24, cy: 34, rx: 7, ry: 5, fill: '#ff9db0' }], ['circle', { cx: 17, cy: 28, r: 3, fill: '#fff' }], ['circle', { cx: 31, cy: 28, r: 3, fill: '#fff' }], ['circle', { cx: 17.500, cy: 28, r: 1.500, fill: '#111' }], ['circle', { cx: 30.500, cy: 28, r: 1.500, fill: '#111' }]],
  donut: [['path', { d: 'M24 4a20 20 0 100 40 20 20 0 000-40zm0 13a7 7 0 110 14 7 7 0 010-14z', fill: '#d9964a', 'fill-rule': 'evenodd' }], ['path', { d: 'M24 6c10 0 18 7 18 17 0 5-3 4-4 8s-5 2-8 5-6 0-10 1-5-4-8-6-6-4-6-8C6 13 14 6 24 6zm0 10a7.500 7.500 0 100 15 7.500 7.500 0 000-15z', fill: '#ff6fb0', 'fill-rule': 'evenodd' }], ['path', { d: 'M14 14l3-3M30 11l4 2M36 22v4M12 25l1 4M22 36l4 1M32 32l3-2', stroke: '#ffe23f', 'stroke-width': 2.600, 'stroke-linecap': 'round' }]],
  lock: [['path', { d: 'M14 22v-6a10 10 0 0120 0v6', fill: 'none', stroke: 'currentColor', 'stroke-width': 4 }], ['rect', { x: 9, y: 21, width: 30, height: 22, rx: 5, fill: 'currentColor' }]],
  star: [['path', { d: 'M24 3l6 14 15 1-11 10 4 15-14-8-14 8 4-15L3 18l15-1z', fill: 'currentColor' }]],
  full: [['path', { d: 'M6 18V6h12M30 6h12v12M42 30v12H30M18 42H6V30', fill: 'none', stroke: 'currentColor', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]],
  pause: [['path', { d: 'M12 8h8v32h-8zM28 8h8v32h-8z', fill: 'currentColor' }]],
  jump: [['path', { d: 'M24 6l14 16h-8v18H18V22h-8z', fill: 'currentColor' }]], dash: [['path', { d: 'M8 8l16 16L8 40zM24 8l16 16-16 16z', fill: 'currentColor' }]], swap: [['path', { d: 'M8 16h26l-6-8M40 32H14l6 8', fill: 'none', stroke: 'currentColor', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]],
  skull: [['path', { d: 'M24 5C12 5 6 13 6 22c0 7 4 10 7 12v8h22v-8c3-2 7-5 7-12C42 13 36 5 24 5z', fill: 'currentColor' }], ['circle', { cx: 17, cy: 23, r: 5, fill: '#fff' }], ['circle', { cx: 31, cy: 23, r: 5, fill: '#fff' }]],
  feast: 'donut', fight: [['path', { d: 'M8 8l26 26M40 8L14 34M30 38l8-8M10 30l8 8', stroke: 'currentColor', 'stroke-width': 5, 'stroke-linecap': 'round' }]], smash: 'tool:pick', robots: 'gear', rescue: 'char:mini', race: [['path', { d: 'M10 44V5M10 7h30l-6 9 6 9H10', fill: 'none', stroke: 'currentColor', 'stroke-width': 4, 'stroke-linejoin': 'round' }], ['path', { d: 'M12 8h7v8h-7zM26 8h7v8h-7zM19 16h7v8h-7z', fill: 'currentColor' }]], boss: 'skull',
};
P['char:mini'] = P['char:bob'];
export function icon(name) {
  let d = P[name] || (name === 'char:duo' ? 'char:meg' : P.donut); while (typeof d === 'string') d = P[d]; const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 48 48'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  for (const [t, a] of d) { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); s.append(e); } if (name === 'char:duo') { const g = document.createElementNS(NS, 'g'); g.setAttribute('transform', 'translate(1 -3) scale(.5)'); g.append(...icon('char:bob').childNodes); s.append(g); } return s;
}
