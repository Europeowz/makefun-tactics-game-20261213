// Screenshot scenes (?shot=...) and the in-page autopilot report.
// Every scene is a deterministic, scripted state of the real game code:
// the screenshots are renders of the game itself, never composites.
import { MAPS } from './config.js';
import { makeUnit, resetIds, blastArea } from './units.js';

// Build a fresh state for a map, then script it into a scene.
export function scriptedState(mapIndex, seed) {
  resetIds();
  const map = MAPS[mapIndex];
  const units = [
    ...map.player.map((p) => makeUnit('player', p.type, p.x, p.y)),
    ...map.enemy.map((p) => makeUnit('enemy', p.type, p.x, p.y)),
  ];
  return {
    map, mapIndex, units, turn: 1, phase: 'player',
    screen: 'play', selected: null, hover: null,
    log: [], events: [], abilityMode: null, aoePreview: null,
    rng: null, muted: true, seed,
  };
}

function find(units, type, side = 'player') {
  return units.find((u) => u.type === type && u.side === side);
}

// Apply a ?shot= scene to a state. Returns the state (mutated).
export function applyShot(state, shot) {
  const { units } = state;
  if (shot === 'cover') {
    // Map 1, mid-battle: wardens advanced, Lyra selected with move + attack shown.
    state.turn = 3;
    const knight = find(units, 'knight'), archer = find(units, 'archer');
    const mage = find(units, 'mage'), cleric = find(units, 'cleric');
    knight.x = 4; knight.y = 4; knight.hp = 22;
    archer.x = 5; archer.y = 5; archer.hp = 15;
    mage.x = 6; mage.y = 6; mage.hp = 13;
    cleric.x = 7; cleric.y = 6; cleric.hp = 15;
    const g1 = find(units, 'grunt', 'enemy'), g2 = units.filter((u) => u.type === 'grunt' && u.side === 'enemy')[1];
    const wolf = find(units, 'wolf', 'enemy'), shaman = find(units, 'shaman', 'enemy');
    g1.x = 5; g1.y = 2; g1.hp = 9;
    g2.x = 8; g2.y = 3; g2.hp = 14;
    wolf.x = 7; wolf.y = 4; wolf.hp = 11;
    shaman.x = 6; shaman.y = 1; shaman.hp = 12;
    state.selected = archer;
    state.log = ['Turn 3 — Lyra has the high ground in sight.',
      'Aldric holds the treeline. The wolf circles.',
      'Pell is one tile from fireball range.',
      'The shaman chants behind its grunts.'];
    state.events = [{ kind: 'hit', x: 5, y: 2, text: '-5', age: 12 }];
  } else if (shot === 'ruins') {
    // Map 2: Pell armed with Fireball, AoE preview over two grunts.
    state.turn = 2;
    const mage = find(units, 'mage'), knight = find(units, 'knight');
    const archer = find(units, 'archer'), cleric = find(units, 'cleric');
    mage.x = 5; mage.y = 5;
    knight.x = 4; knight.y = 4; knight.hp = 20;
    archer.x = 6; archer.y = 6;
    cleric.x = 7; cleric.y = 6;
    const grunts = units.filter((u) => u.type === 'grunt' && u.side === 'enemy');
    grunts[0].x = 5; grunts[0].y = 3; grunts[0].hp = 10;
    grunts[1].x = 6; grunts[1].y = 3; grunts[1].hp = 14;
    grunts[2].x = 7; grunts[2].y = 2;
    const wolves = units.filter((u) => u.type === 'wolf' && u.side === 'enemy');
    wolves[0].x = 4; wolves[0].y = 2; wolves[1].x = 8; wolves[1].y = 4;
    const shaman = find(units, 'shaman', 'enemy'); shaman.x = 6; shaman.y = 1;
    state.selected = mage;
    state.abilityMode = 'fireball';
    state.aoePreview = { x: 6, y: 3 };
    state.aoeTiles = blastArea(6, 3);
    state.log = ['Turn 2 — two grunts bunch up in the ruins.',
      'Pell raises a hand. Fireball armed — pick a tile.',
      'Aldric keeps the wolf off the mage.',
      'The shaman is out of reach. For now.'];
  } else if (shot === 'boss') {
    // Map 3: the Cinder Tyrant, Aldric shield-walled in front of it.
    state.turn = 5;
    const knight = find(units, 'knight'), archer = find(units, 'archer');
    const mage = find(units, 'mage'), cleric = find(units, 'cleric');
    knight.x = 6; knight.y = 4; knight.hp = 18; knight.shieldwall = true;
    archer.x = 8; archer.y = 5; archer.hp = 12;
    mage.x = 5; mage.y = 6; mage.hp = 10;
    cleric.x = 7; cleric.y = 7; cleric.hp = 15;
    const boss = find(units, 'boss', 'enemy');
    boss.x = 6; boss.y = 2; boss.hp = 21;
    const grunts = units.filter((u) => u.type === 'grunt' && u.side === 'enemy');
    grunts[0].x = 4; grunts[0].y = 2; grunts[1].x = 8; grunts[1].y = 2;
    const wolf = find(units, 'wolf', 'enemy'); wolf.x = 9; wolf.y = 4;
    const shaman = find(units, 'shaman', 'enemy'); shaman.x = 7; shaman.y = 1; shaman.hp = 8;
    state.selected = knight;
    state.log = ['Turn 5 — the Cinder Tyrant descends from its throne.',
      'Aldric raises Shield Wall. The slam is coming.',
      'Lyra has a clear shot from the ridge.',
      'Mira keeps the wardens on their feet.'];
    state.events = [{ kind: 'hit', x: 6, y: 2, text: '-6', age: 10 }];
  } else if (shot === 'victory') {
    // Map 1 won: victory screen over the cleared meadow.
    state.turn = 6;
    const foes = units.filter((u) => u.side === 'enemy');
    for (const f of foes) { f.alive = false; f.hp = 0; }
    const knight = find(units, 'knight'); knight.hp = 16;
    const archer = find(units, 'archer'); archer.hp = 15;
    const mage = find(units, 'mage'); mage.hp = 9;
    const cleric = find(units, 'cleric'); cleric.hp = 15;
    state.screen = 'victory';
    state.log = ['The last grunt falls. Greenvale Meadow is clear.',
      'Turns taken: 6. Wardens standing: 4/4.'];
  }
  return state;
}
