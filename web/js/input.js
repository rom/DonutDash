// Keyboard, mouse, gamepads and touch, turned into one input per player.
import { settings } from './profile.js';
import { T, has } from './i18n.js';

export const keyName = (c) => (has('key.' + c) ? T('key.' + c) : c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ').replace(/^Arrow/, ''));
export function isTouch() { return settings.touch === 'on' || (settings.touch === 'auto' && (input.lastKind === 'touch' || (!input.lastKind && matchMedia('(pointer: coarse)').matches))); }

class Input {
  constructor() { this.down = new Set(); this.tapped = new Set(); this.look = [{ x: 0, y: 0 }, { x: 0, y: 0 }]; this.stick = { x: 0, y: 0, on: false }; this.btn = {}; this.mouseTool = false; this.wheel = 0; this.playing = false; this.pads = []; this.padWas = []; this.lastKind = ''; this.onPause = () => {}; this.onAny = () => {}; this.onNav = () => {}; this.capture = null; }
  attach(canvas, touchRoot) {
    addEventListener('keydown', (e) => {
      if (this.capture) { e.preventDefault(); e.stopPropagation(); const f = this.capture; this.capture = null; f(e.code === 'Escape' ? null : e.code); return; }
      this.lastKind = 'key'; if (!e.repeat) this.onAny(e); const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
      if (typing && e.code !== 'Escape') return; if (e.ctrlKey && !/^Control/.test(e.code)) return; if (e.altKey || e.metaKey) return;
      if (e.code === 'Escape') { if (!e.repeat) this.onPause('esc'); return; }
      if (this.playing) { if (!/^F\d/.test(e.code)) e.preventDefault(); if (!e.repeat) { this.down.add(e.code); this.tapped.add(e.code); if (settings.keys.some((k) => k.pause.includes(e.code))) this.onPause('key'); } } else if (e.code.startsWith('Arrow')) { if (this.onNav(e.code.slice(5).toLowerCase(), e.target)) e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.clear());
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { this.lastKind = 'touch'; return; } this.lastKind = 'mouse'; this.onAny(e); if (!this.playing) return; canvas.setPointerCapture(e.pointerId); if (e.button === 0) this.mouseTool = this.tapTool = true; else this.drag = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointermove', (e) => { if (this.drag && e.pointerType !== 'touch') { this.turn(0, e.clientX - this.drag.x, e.clientY - this.drag.y); this.drag = { x: e.clientX, y: e.clientY }; } });
    const up = () => { this.mouseTool = false; this.drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.addEventListener('wheel', (e) => { if (this.playing) this.wheel = Math.sign(e.deltaY); }, { passive: true });
    this.touch(touchRoot);
  }
  turn(i, dx, dy) { const k = 0.0045 * settings.sens; this.look[i].x += dx * k; this.look[i].y += dy * k * (settings.invert ? -1 : 1); }
  clear() { this.down.clear(); this.tapped.clear(); this.mouseTool = this.tapTool = false; this.drag = null; this.btn = {}; this.stick = { x: 0, y: 0, on: false }; this.wheel = 0; this.onStick?.(null); this.fingers?.clear(); document.querySelectorAll('.tbtn.on').forEach((b) => b.classList.remove('on')); }

  // left half: a stick that appears under the thumb. right half: camera, with
  // buttons on top of it
  touch(root) {
    this.fingers = new Map(); const base = root.querySelector('.stick'), knob = root.querySelector('.knob');
    this.onStick = (f) => { base.classList.toggle('on', !!f); if (f) { base.style.left = f.ox + 'px'; base.style.top = f.oy + 'px'; knob.style.transform = `translate(${f.dx}px,${f.dy}px)`; } else base.style.left = base.style.top = knob.style.transform = ''; };
    root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; e.preventDefault(); this.lastKind = 'touch'; this.onAny(e); root.setPointerCapture(e.pointerId); const b = e.target.closest('.tbtn'); if (b) { const a = b.dataset.a; if (a === 'pause') { this.onPause('key'); return; } this.btn[a] = true; this.tapBtn = { ...this.tapBtn, [a]: true }; b.classList.add('on'); this.fingers.set(e.pointerId, { kind: 'btn', a, b }); navigator.vibrate?.(8); return; } if (e.clientX < innerWidth * 0.45 && ![...this.fingers.values()].some((f) => f.kind === 'stick')) { const f = { kind: 'stick', ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 }; this.fingers.set(e.pointerId, f); this.stick = { x: 0, y: 0, on: true }; this.onStick(f); } else this.fingers.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY }); });
    root.addEventListener('pointermove', (e) => { const f = this.fingers.get(e.pointerId); if (!f) return; if (f.kind === 'stick') { const R = base.offsetWidth / 2 || 60; let dx = e.clientX - f.ox, dy = e.clientY - f.oy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } f.dx = dx; f.dy = dy; this.stick = { x: dx / R, y: dy / R, on: true }; this.onStick(f); } else if (f.kind === 'look') { this.turn(0, (e.clientX - f.x) * 1.6, (e.clientY - f.y) * 1.6); f.x = e.clientX; f.y = e.clientY; } });
    const up = (e) => { const f = this.fingers.get(e.pointerId); if (!f) return; this.fingers.delete(e.pointerId); if (f.kind === 'stick') { this.stick = { x: 0, y: 0, on: false }; this.onStick(null); } else if (f.kind === 'btn') { this.btn[f.a] = false; f.b.classList.remove('on'); } }; root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  }

  // gamepads: polled once per frame; also drive the menus
  poll(dt) {
    const l = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected && p.mapping === 'standard') : [];
    this.pads = l.map((p, i) => { const dz = (v) => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8), b = (n) => !!p.buttons[n]?.pressed, was = this.padWas[i] || {}; const q = { x: dz(p.axes[0]) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y: dz(p.axes[1]) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0), lx: dz(p.axes[2] || 0), ly: dz(p.axes[3] || 0), jump: b(0), dash: b(1) || b(7), tool: b(2) || b(6), laugh: b(3), prev: b(4), next: b(5), start: b(9), select: b(8) };
      if (!was.any && (q.jump || q.start || q.dash)) { this.onAny({ type: 'pad' }); this.lastKind = 'pad'; } q.any = q.jump || q.start || q.dash; if (q.start && !was.start && !q.select) this.onPause('key');
      if (!this.playing) { const dir = q.y < -0.6 ? 'up' : q.y > 0.6 ? 'down' : q.x < -0.6 ? 'left' : q.x > 0.6 ? 'right' : ''; if (dir) this.lastKind = 'pad'; q.dir = dir; q.rep = dir && dir === was.dir ? was.rep - dt : 0.38; if (dir && (dir !== was.dir || q.rep <= 0)) { this.onNav(dir, document.activeElement); if (q.rep <= 0) q.rep = 0.12; } if (q.jump && !was.jump) document.activeElement?.click?.(); if (q.dash && !was.dash) this.onPause('esc'); } return q; }); this.padWas = this.pads;
  }

  // the input of player i of n; yaw is where their camera looks
  read(i, n, yaw, race, dt) {
    const K = settings.keys, src = n > 1 ? [K[i]] : [K[0], K[1]], on = (a) => src.some((k) => k[a].some((c) => this.down.has(c) || this.tapped.has(c))); let x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), y = (on('down') ? 1 : 0) - (on('up') ? 1 : 0); const o = { jump: on('jump'), tool: on('tool'), dash: on('dash'), laugh: on('laugh'), next: on('next'), prev: on('prev') };
    // one pad and two players: the pad is player 2, the keyboard player 1
    const pads = n === 1 ? this.pads : this.pads.length > 1 ? [this.pads[i]] : i === 1 ? this.pads : []; for (const p of pads) if (p) { x += p.x; y += p.y; for (const a of Object.keys(o)) o[a] ||= p[a]; this.look[i].x += p.lx * dt * 3 * settings.sens; this.look[i].y += p.ly * dt * 1.8 * settings.sens * (settings.invert ? -1 : 1); }
    if (i === 0) { x += this.stick.x; y += this.stick.y; for (const a of Object.keys(o)) o[a] ||= !!(this.btn[a] || this.tapBtn?.[a]); o.tool ||= this.mouseTool || !!this.tapTool; if (this.wheel > 0) o.next = true; else if (this.wheel < 0) o.prev = true; }
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y)); if (race) return { mx: 0, mz: 0, steer: x, brake: y > 0.6, ...o };
    const s = Math.sin(yaw), c = Math.cos(yaw); return { mx: -y * s - x * c, mz: -y * c + x * s, steer: 0, brake: false, ...o };
  }
  takeLook(i) { const l = this.look[i]; this.look[i] = { x: 0, y: 0 }; return l; }
  endStep() { this.tapped.clear(); this.tapBtn = null; this.tapTool = false; this.wheel = 0; } // short taps between two steps are not lost
}
export const input = new Input();
export function bindingText(a, i = 0) {
  if (input.lastKind === 'pad') return { move: T('key.stick'), jump: 'A', tool: 'X', dash: 'B', laugh: 'Y', next: 'RB', prev: 'LB' }[a];
  if (isTouch()) return { move: T('key.touchstick'), jump: '⤒', tool: '⚒', dash: '»', laugh: 'HA', next: '⟳', prev: '⟳' }[a];
  const k = settings.keys[i]; if (a === 'move') return ['up', 'left', 'down', 'right'].map((x) => keyName(k[x][0] || '–')).join(' '); return keyName(k[a][0] || '–');
}
