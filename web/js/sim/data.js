// All tunable game data: difficulties, worlds, levels, foods, tools, monsters,
// robots and bosses. Names shown to the player live in web/i18n/*.json.

export const DIFFS = {
  // hp/dmg/spd: monsters and bosses. target: level goals. lives per level.
// time: a quick run, for the third star and the time bonus; see timeLimit().
  supereasy: { hp: 0.45, dmg: 0.3, spd: 0.75, time: 1.8, target: 0.6, lives: 9, place: 4, race: 0.84, score: 0.5 },
  easy: { hp: 0.7, dmg: 0.6, spd: 0.88, time: 1.4, target: 0.8, lives: 5, place: 3, race: 0.91, score: 0.75 },
  normal: { hp: 1, dmg: 1, spd: 1, time: 1.12, target: 1, lives: 3, place: 3, race: 0.97, score: 1 },
  hard: { hp: 1.3, dmg: 1.4, spd: 1.1, time: 1, target: 1.15, lives: 3, place: 2, race: 1.0, score: 1.5 },
  superhard: { hp: 1.6, dmg: 1.8, spd: 1.18, time: 0.9, target: 1.25, lives: 2, place: 1, race: 1.05, score: 2 },
  insane: { hp: 1.85, dmg: 2.2, spd: 1.3, time: 0.8, target: 1.4, lives: 1, place: 1, race: 1.1, score: 3 },
};
export const DIFF_IDS = Object.keys(DIFFS);

export const FOODS = ['donut', 'pizza', 'burger', 'fries', 'chicken', 'cookie', 'pasta'];
export const FOOD_PTS = { donut: 100, pizza: 120, burger: 130, fries: 90, chicken: 140, cookie: 160, pasta: 120, golden: 1000 };

export const TOOLS = {
  hammer: { dmg: 15, time: 0.36, reach: 2.9, arc: 1.25, vs: { crate: 3 }, unlock: 1 },
  spade: { dmg: 13, time: 0.32, reach: 3.2, arc: 1.5, vs: { mound: 4 }, unlock: 1 },
  pick: { dmg: 19, time: 0.45, reach: 2.9, arc: 0.95, vs: { rock: 3.2 }, unlock: 3 },
  saw: { dmg: 8, time: 0.17, reach: 2.8, arc: 0.9, vs: { log: 4 }, unlock: 6 },
  sledge: { dmg: 38, time: 0.78, reach: 3.6, arc: 1.9, vs: { rock: 2, crate: 2 }, unlock: 9 },
  spatula: { dmg: 22, time: 0.4, reach: 3.5, arc: 1.4, vs: {}, unlock: 16 },
};
export const TOOL_IDS = Object.keys(TOOLS);

export const BREAKABLES = { rock: { hp: 60, r: 1.4 }, log: { hp: 45, r: 1.5 }, mound: { hp: 40, r: 1.3 }, crate: { hp: 40, r: 1.0 } };

// behaviours: walk, hop, fly, shoot, roll
export const MONSTERS = {
  broccoli: { hp: 40, spd: 4.2, dmg: 12, r: 0.9, ai: 'walk', pts: 200 },
  jelly: { hp: 30, spd: 5, dmg: 10, r: 0.9, ai: 'hop', pts: 180 },
  forkbat: { hp: 22, spd: 6, dmg: 9, r: 0.7, ai: 'fly', pts: 220 },
  chili: { hp: 32, spd: 3.4, dmg: 12, r: 0.75, ai: 'shoot', pts: 260 },
  meatball: { hp: 48, spd: 3, dmg: 16, r: 1.0, ai: 'roll', pts: 260 },
  toaster: { hp: 36, spd: 4.5, dmg: 12, r: 0.9, ai: 'shootfly', pts: 300 },
  snail: { hp: 70, spd: 2.4, dmg: 16, r: 1.1, ai: 'walk', pts: 300 },
};

export const ROBOTS = ['chompo', 'frybot', 'hugbot', 'toastron'];
export const ROBOT_COST = 4;

export const WORLDS = {
  woods: { amp: 5, freq: 0.022, monsters: ['broccoli', 'jelly'], trees: ['oak', 'pine', 'mushroom'], dens: 1.1, liquid: 'water', bpm: 116, scale: 'major', groove: 'folk' },
  jungle: { amp: 6.5, freq: 0.027, monsters: ['jelly', 'forkbat', 'broccoli'], trees: ['palm', 'kapok', 'fern'], dens: 1.25, liquid: 'water', bpm: 124, scale: 'dorian', groove: 'samba' },
  desert: { amp: 5.5, freq: 0.017, monsters: ['chili', 'meatball', 'jelly'], trees: ['cactus', 'wafflerock', 'icecream'], dens: 0.65, liquid: 'milk', bpm: 108, scale: 'phrygian', groove: 'surf' },
  peaks: { amp: 9, freq: 0.022, monsters: ['meatball', 'forkbat', 'snail'], trees: ['snowpine', 'cheeserock', 'rigatoni'], dens: 0.9, liquid: 'ice', bpm: 120, scale: 'minor', groove: 'tarantella' },
  coast: { amp: 5, freq: 0.02, monsters: ['snail', 'chili', 'jelly'], trees: ['palm', 'candycane', 'barrel'], dens: 0.8, liquid: 'caramel', bpm: 132, scale: 'mixolydian', groove: 'shanty' },
  galaxy: { amp: 4.5, freq: 0.03, monsters: ['toaster', 'jelly', 'forkbat'], trees: ['crystal', 'antenna', 'saucerplant'], dens: 0.75, liquid: 'void', bpm: 128, scale: 'lydian', groove: 'synthwave' },
  planet: { amp: 1.2, freq: 0.05, monsters: ['toaster', 'chili', 'snail'], trees: ['lollipop', 'candycane', 'cupcake'], dens: 0.8, liquid: 'void', bpm: 140, scale: 'major', groove: 'disco', torus: true },
  lava: { amp: 6, freq: 0.03, monsters: ['chili', 'meatball', 'toaster'], trees: ['charred', 'obsidian', 'grill'], dens: 0.75, liquid: 'lava', bpm: 144, scale: 'harmonic', groove: 'metal' },
};
export const WORLD_IDS = Object.keys(WORLDS);

// goal: feast | fight | smash | robots | rescue | race | boss
const L = (world, goal, o = {}) => ({ world, goal, ...o });
export const LEVELS = [
  L('woods', 'feast', { food: 'donut', target: 38, time: 110 }),
  L('woods', 'fight', { target: 13, time: 130, food: 'donut' }),
  L('woods', 'race', { laps: 3, food: 'donut' }),
  L('woods', 'feast', { food: 'burger', target: 49, time: 115 }),
  L('woods', 'boss', { boss: 'stoneboss', food: 'donut' }),
  L('jungle', 'feast', { food: 'pizza', target: 53, time: 115 }),
  L('jungle', 'robots', { target: 2, time: 150, food: 'pizza' }),
  L('jungle', 'smash', { target: 17, time: 150, food: 'burger' }),
  L('jungle', 'race', { laps: 3, food: 'pizza' }),
  L('jungle', 'boss', { boss: 'donutcloud', food: 'donut' }),
  L('desert', 'feast', { food: 'fries', target: 61, time: 115 }),
  L('desert', 'rescue', { target: 5, time: 150, food: 'fries' }),
  L('desert', 'fight', { target: 22, time: 150, food: 'pizza' }),
  L('desert', 'race', { laps: 3, food: 'fries' }),
  L('desert', 'boss', { boss: 'pepperoni', food: 'pizza' }),
  L('peaks', 'feast', { food: 'pasta', target: 65, time: 120 }),
  L('peaks', 'smash', { target: 22, time: 160, food: 'pasta' }),
  L('peaks', 'boss', { boss: 'frostdragon', food: 'pasta', mini: true }),
  L('peaks', 'race', { laps: 3, food: 'pasta' }),
  L('peaks', 'boss', { boss: 'pastarotta', food: 'pasta' }),
  L('coast', 'feast', { food: 'chicken', target: 68, time: 120 }),
  L('coast', 'rescue', { target: 7, time: 160, food: 'chicken' }),
  L('coast', 'robots', { target: 3, time: 180, food: 'chicken' }),
  L('coast', 'race', { laps: 4, food: 'chicken' }),
  L('coast', 'boss', { boss: 'karamell', food: 'chicken' }),
  L('galaxy', 'feast', { food: 'cookie', target: 72, time: 120 }),
  L('galaxy', 'fight', { target: 32, time: 180, food: 'cookie' }),
  L('galaxy', 'boss', { boss: 'pepdragon', food: 'pizza', mini: true }),
  L('galaxy', 'race', { laps: 4, food: 'cookie' }),
  L('galaxy', 'boss', { boss: 'galaxyshark', food: 'cookie' }),
  L('planet', 'feast', { food: 'donut', target: 114, time: 140 }),
  L('planet', 'smash', { target: 28, time: 180, food: 'donut' }),
  L('planet', 'boss', { boss: 'drilldragon', food: 'donut', mini: true }),
  L('planet', 'race', { laps: 4, food: 'donut' }),
  L('planet', 'boss', { boss: 'sprinklezilla', food: 'donut' }),
  L('lava', 'feast', { food: 'mix', target: 104, time: 140 }),
  L('lava', 'robots', { target: 4, time: 200, food: 'cookie' }),
  L('lava', 'boss', { boss: 'lakrits', food: 'cookie', mini: true }),
  L('lava', 'race', { laps: 4, food: 'mix' }),
  L('lava', 'boss', { boss: 'lavaum', food: 'mix', mega: true }),
];

// Attack names map to functions in bosses.js. Each phase lists the attacks
// used in that phase; `shot`/`rain` choose the projectile look.
export const BOSSES = {
  stoneboss: { hp: 1550, r: 3.0, h: 6, spd: 3.2, dmg: 14, shot: 'rock', rain: 'rock', phases: [['slam', 'volley'], ['slam', 'rain', 'charge']] },
  donutcloud: { hp: 1900, r: 3.0, h: 6, spd: 4.2, dmg: 13, fly: 2.2, shot: 'donut', rain: 'donut', phases: [['rain', 'spiral'], ['rain', 'zap', 'spiral', 'summon']], minion: 'jelly' },
  pepperoni: { hp: 2400, r: 2.6, h: 6, spd: 4.6, dmg: 15, shot: 'pepperoni', rain: 'pepperoni', phases: [['volley', 'charge'], ['volley', 'spiral', 'charge', 'rain']] },
  frostdragon: { hp: 2500, r: 3.0, h: 6, spd: 4.4, dmg: 15, shot: 'ice', rain: 'ice', phases: [['breath', 'volley'], ['breath', 'rain', 'slam']] },
  pastarotta: { hp: 3100, r: 3.0, h: 7, spd: 3.6, dmg: 16, shot: 'meatball', rain: 'parmesan', phases: [['whirl', 'volley'], ['whirl', 'rain', 'slam', 'summon']], minion: 'meatball' },
  karamell: { hp: 3750, r: 2.8, h: 7, spd: 5, dmg: 17, shot: 'cannonball', rain: 'cannonball', phases: [['volley', 'charge', 'rain'], ['spiral', 'charge', 'puddles', 'rain']] },
  pepdragon: { hp: 4000, r: 3.1, h: 6, spd: 5, dmg: 17, shot: 'pepperoni', rain: 'pepperoni', phases: [['breath', 'spiral'], ['breath', 'charge', 'spiral', 'rain']] },
  galaxyshark: { hp: 4600, r: 3.2, h: 5, spd: 5.6, dmg: 18, fly: 1.2, shot: 'star', rain: 'star', phases: [['charge', 'spiral'], ['charge', 'whirl', 'spiral', 'zap']] },
  drilldragon: { hp: 4900, r: 3.0, h: 6, spd: 5, dmg: 18, shot: 'bolt', rain: 'bolt', phases: [['burrow', 'volley'], ['burrow', 'charge', 'spiral', 'slam']] },
  sprinklezilla: { hp: 5900, r: 3.4, h: 9, spd: 4.4, dmg: 19, shot: 'sprinkle', rain: 'donut', phases: [['spiral', 'slam', 'breath'], ['rain', 'breath', 'spiral', 'slam', 'summon']], minion: 'jelly' },
  lakrits: { hp: 5750, r: 3.0, h: 6, spd: 5.6, dmg: 19, shot: 'licorice', rain: 'licorice', phases: [['charge', 'breath', 'volley'], ['breath', 'puddles', 'charge', 'spiral']] },
  lavaum: { hp: 11000, r: 3.8, h: 9, spd: 5, dmg: 20, shot: 'fireball', rain: 'fireball', phases: [['breath', 'volley', 'slam'], ['rain', 'charge', 'puddles', 'spiral'], ['breath', 'rain', 'slam', 'spiral', 'summon']], minion: 'chili' },
};
export const BOSS_IDS = Object.keys(BOSSES);

export const RACERS = ['snail', 'broccoli', 'meatball', 'mini', 'toaster'];

// Seconds a level may take: at least four minutes on normal, and at least one
// more for each easier difficulty. Races and bosses have no limit.
export function timeLimit(level, diff) {
  if (!level.time) return 0; const normal = Math.max(240, level.time + 130);
  return Math.round(diff === 'normal' ? normal : diff === 'easy' ? normal * 1.25 : diff === 'supereasy' ? normal * 1.5 : level.time * DIFFS[diff].time);
}

export const CHARS = {
  duo: { speed: 9.6, hp: 110, jump: 11.5, tools: true, bite: true, r: 1.15 },
  meg: { speed: 10.4, hp: 120, jump: 11, tools: false, bite: true, r: 1.1 },
  bob: { speed: 9, hp: 100, jump: 12, tools: true, bite: false, r: 0.75 },
  mini: { speed: 9.8, hp: 80, jump: 13, tools: true, bite: false, r: 0.55 },
  // spikes: damage to a monster that touches it. float: hold jump to sink slowly
  puffer: { speed: 9.4, hp: 105, jump: 12, tools: false, bite: true, r: 0.95, spikes: 16, float: 3.2, attack: { dmg: 19, time: 0.42, reach: 2.8, arc: Math.PI, vs: { rock: 1.5, crate: 2, mound: 2, log: 2 } } },
};

export function newStats() { return { level: 0, xp: 0, strength: 10, stamina: 100, hp: 0 }; }
// Every win makes you stronger. Levels won for the first time give the most.
export function levelUp(stats, levelIndex, score, first) {
  const gain = { xp: Math.round(100 + levelIndex * 25 + score / 40), strength: first ? 2 : 1, stamina: first ? 4 : 2, hp: first ? 3 : 1 };
  return {
    gain,
    stats: {
      level: stats.level + 1, xp: stats.xp + gain.xp,
      strength: Math.min(120, stats.strength + gain.strength),
      stamina: Math.min(300, stats.stamina + gain.stamina),
      hp: Math.min(150, stats.hp + gain.hp),
    },
  };
}
export const xpRank = (xp) => Math.floor(Math.sqrt(xp / 100)) + 1;
