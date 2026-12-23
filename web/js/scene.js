// The 3D backdrop of the menus: the donut planet with our heroes on it. The
// character gallery uses it as a catwalk.
import { Game } from './sim/game.js';
import { sound } from './audio/sound.js';
import { settings } from './profile.js';
import { lerp } from './sim/util.js';

export class TitleScene {
  constructor(stage) { this.stage = stage; this.t = 0; }
  async load(progress) { const st = this.stage; this.game = new Game({ level: { world: 'planet', goal: 'feast', food: 'mix', target: 1 }, levelNo: 1, seed: 77, scenery: true, players: [] }); await st.load(this.game, progress); this.id = null; this.home(); }
  home() { if (this.id === 'home' || !this.game) return; const st = this.stage, m = this.game.world.start.x; st.dropActors(); this.id = 'home'; this.zoom = 1; const d = st.addActor('duo', m, 0, 0.45); d.bob.setTool('hammer'); this.main = d; [[-3.6, -1.6, 0.7], [3.9, -2.2, 0.1]].forEach(([x, z, a]) => { const b = st.addActor('mini', m + x, z, a); b.st.dance = true; }); st.addActor('chompo', m + 5.8, -4.5, 0.2); this.h = 3; this.next = 6; }
  showActor(id) { if (this.id === id) return; const st = this.stage, m = this.game.world.start.x; st.dropActors(); this.id = id; const a = (this.main = st.addActor(id, m, 0, 0.35)); if (a.bob) { a.bob.setTool(id === 'mini' ? null : 'hammer'); } this.h = a.rig?.height || (a.meg ? 3 : a.puff ? 2.9 : 1.9); if (a.rig && st.isBoss(id)) a.st.anim = 'idle'; this.next = 1e9; this.actT = 0; }
  act() { const a = this.main, st = this.stage; if (!a || this.actT > 0) return; this.actT = 2.4; if (a.rig) { if (st.isBoss(this.id)) { a.st.anim = 'roar'; a.st.animT = 0; sound.play('roar'); } else { a.st.st = 'attack'; a.act = 1; sound.play('mattack'); } } else { a.st.laugh = true; sound.play('laugh'); st.fx.laugh(a.x, this.game.world.height(a.x, a.z), a.z); } }
  update(dt) {
    const st = this.stage, w = this.game.world, a = this.main; this.t += dt; if (this.actT > 0 && (this.actT -= dt) <= 0) { a.st.laugh = false; a.st.st = 'idle'; if (a.rig) a.st.anim = 'idle'; }
    if (this.id === 'home') { this.next -= dt; const s = a.st; s.swing = this.next < 0.4 ? Math.max(0, this.next / 0.4) : 0; s.chomp = this.next > 3 && this.next < 3.3 ? 0.3 : 0; if (this.next <= 0) this.next = 5; } st.moveActors(dt); st.sync(this.game, dt);
    const h = this.h, wide = st.w > st.h * 1.05, k = settings.motion ? 0 : 1, m = w.start.x, y = w.height(m, 0), D = Math.max(6.5, h * 2.7) * (wide ? 1 : 2.05), o = Math.sin(this.t * 0.22) * 0.32 * k + 0.35, sx = wide ? -h * 0.62 - 0.6 : 0, sy = wide ? h * 0.5 : this.id === 'home' ? h * 0.3 : h * 0.45, c = Math.cos(o), s = Math.sin(o); const pos = [m + s * D, y + h * 0.42 + D * 0.14, c * D], look = [m + c * sx, y + sy, -s * sx]; this.p = this.p && !this.snap ? this.p.map((v, i) => lerp(v, pos[i], Math.min(1, dt * 4))) : pos; st.shot(st.cams[0], this.p, look, 40);
  }
}
