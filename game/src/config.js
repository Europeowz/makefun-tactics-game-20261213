// Emberfall Tactics — all data and tuning in one place.
// A turn-based tactics game: 4 ember-wardens vs the Ashen Horde across 3 maps.
// Original idea, art, sounds and names. No assets, no libraries, no network.

export const TILE = 64;
export const COLS = 12;
export const ROWS = 8;
export const BOARD_W = COLS * TILE; // 768
export const BOARD_H = ROWS * TILE; // 512

// Terrain legend (one char per tile in a map's rows):
//  '.' plain   'F' forest (-2 damage taken, -10% to be hit)
//  'H' hill    (+1 damage dealt, +5% to hit from here)
//  '~' water   (impassable)   'X' rubble (impassable)
//  'E' ember vent (heals the unit standing on it +3 at the start of its turn)
//  'R' road    (plain, drawn as road)
export const TERRAIN = {
  '.': { name: 'Meadow', pass: true, def: 0, evade: 0, atk: 0 },
  R: { name: 'Road', pass: true, def: 0, evade: 0, atk: 0 },
  F: { name: 'Forest', pass: true, def: 2, evade: 10, atk: 0 },
  H: { name: 'Hill', pass: true, def: 0, evade: 0, atk: 1 },
  E: { name: 'Ember vent', pass: true, def: 0, evade: 0, atk: 0 },
  '~': { name: 'Water', pass: false, def: 0, evade: 0, atk: 0 },
  X: { name: 'Rubble', pass: false, def: 0, evade: 0, atk: 0 },
};

// Player unit types. move/range in tiles; dmg is the base damage.
export const PLAYER_TYPES = {
  knight: {
    name: 'Aldric', title: 'Warden-Knight', glyph: 'K', color: '#e8b64c',
    hp: 30, move: 4, range: 1, dmg: 8, speed: 5,
    ability: { id: 'shieldwall', name: 'Shield Wall', cd: 2,
      desc: 'Halve damage taken until your next turn.' },
    blurb: 'Holds the line. Hits hard up close.',
  },
  archer: {
    name: 'Lyra', title: 'Ember-Archer', glyph: 'A', color: '#7fd08a',
    hp: 16, move: 5, range: 4, dmg: 6, speed: 7,
    ability: { id: 'longshot', name: 'Longshot', cd: 2,
      desc: 'Next attack: +2 range, +3 damage.' },
    blurb: 'Picks off the horde from the treeline.',
  },
  mage: {
    name: 'Pell', title: 'Spark-Mage', glyph: 'M', color: '#8ab4ff',
    hp: 15, move: 4, range: 3, dmg: 7, speed: 6,
    ability: { id: 'fireball', name: 'Fireball', cd: 3,
      desc: 'Blast a 3x3 area for 6 damage.' },
    blurb: 'Fire answers fire.',
  },
  cleric: {
    name: 'Mira', title: 'Dawn-Cleric', glyph: 'C', color: '#f2e6c9',
    hp: 15, move: 4, range: 3, dmg: 4, speed: 4,
    ability: { id: 'mend', name: 'Mend', cd: 2,
      desc: 'Heal an ally within 3 for 12.' },
    blurb: 'Keeps the wardens standing.',
  },
};

export const ENEMY_TYPES = {
  grunt: {
    name: 'Ashen Grunt', glyph: 'G', color: '#c96a4a',
    hp: 16, move: 3, range: 1, dmg: 7, speed: 4,
    blurb: 'Shambles forward and swings.',
  },
  wolf: {
    name: 'Ashen Wolf', glyph: 'W', color: '#b08a5a',
    hp: 11, move: 6, range: 1, dmg: 6, speed: 8,
    blurb: 'Fast. Flanks the slow.',
  },
  shaman: {
    name: 'Ashen Shaman', glyph: 'S', color: '#a678d8',
    hp: 12, move: 3, range: 3, dmg: 6, speed: 5,
    blurb: 'Casts cinders; mends its allies.',
  },
  boss: {
    name: 'Cinder Tyrant', glyph: 'T', color: '#ff5a3c',
    hp: 26, move: 3, range: 2, dmg: 8, speed: 6,
    blurb: 'The horde answers to it. Every 4th turn it slams the ground.',
  },
};

// Maps: rows of 12 chars, plus where each side deploys.
export const MAPS = [
  {
    id: 1, name: 'Greenvale Meadow', sub: 'The horde crosses the river at dawn.',
    rows: [
      '............',
      '.F...~~...F.',
      '...F.~~.H...',
      '.H....~~....',
      '....F..~~.F.',
      '.F....~~....',
      '......~~..H.',
      '............',
    ],
    player: [ { type: 'knight', x: 2, y: 6 }, { type: 'archer', x: 4, y: 7 },
              { type: 'mage', x: 6, y: 6 }, { type: 'cleric', x: 8, y: 7 } ],
    enemy: [ { type: 'grunt', x: 3, y: 1 }, { type: 'grunt', x: 8, y: 1 },
             { type: 'wolf', x: 5, y: 0 }, { type: 'wolf', x: 7, y: 0 },
             { type: 'shaman', x: 6, y: 2 } ],
  },
  {
    id: 2, name: 'Ashen Ruins', sub: 'Burned streets. The shaman calls the pack.',
    rows: [
      '.X....~~....',
      '...F..~~.X..',
      '.H....~~.F..',
      '......~~....',
      '.F.~~....H..',
      '...~~..F....',
      '.X.~~...X.F.',
      '....~~......',
    ],
    player: [ { type: 'knight', x: 2, y: 6 }, { type: 'archer', x: 4, y: 7 },
              { type: 'mage', x: 6, y: 6 }, { type: 'cleric', x: 8, y: 7 } ],
    enemy: [ { type: 'grunt', x: 2, y: 0 }, { type: 'grunt', x: 6, y: 1 },
             { type: 'grunt', x: 9, y: 0 }, { type: 'wolf', x: 4, y: 2 },
             { type: 'wolf', x: 8, y: 2 }, { type: 'shaman', x: 6, y: 0 } ],
  },
  {
    id: 3, name: 'Cinder Keep', sub: 'The Tyrant waits on the ember throne.',
    rows: [
      '.X...E......',
      '....EEE.....',
      '.F..E.E..F..',
      '....EEE.....',
      '......~~....',
      '.H....~~.H..',
      '......~~....',
      '............',
    ],
    player: [ { type: 'knight', x: 2, y: 6 }, { type: 'archer', x: 4, y: 7 },
              { type: 'mage', x: 6, y: 6 }, { type: 'cleric', x: 8, y: 7 } ],
    enemy: [ { type: 'boss', x: 6, y: 1 }, { type: 'grunt', x: 4, y: 1 },
             { type: 'grunt', x: 8, y: 1 }, { type: 'wolf', x: 5, y: 3 },
             { type: 'shaman', x: 7, y: 0 } ],
  },
];

// Combat tuning.
export const COMBAT = {
  hitBase: 95,        // % to hit, before terrain
  hitForestEvade: 10, // target in forest is harder to hit
  hitHillBonus: 5,    // attacker on a hill aims better
  dmgVariance: 1,     // damage rolls base +/- this
  forestDef: 2,       // damage shaved off when the defender stands in forest
  hillAtk: 1,         // extra damage when the attacker stands on a hill
  ventHeal: 3,        // ember vent heals this much at a unit's turn start
  fireballDmg: 6,
  mendHeal: 12,
  longshotBonusDmg: 3,
  longshotBonusRange: 2,
  shamanHeal: 3,      // shaman mends its most hurt ally in range 3
  bossSlamEvery: 4,   // boss slams every 4th enemy turn
  bossSlamDmg: 5,
};

export const PRIZE_NOTE = 'Top 50 share $100. First place $20.';
