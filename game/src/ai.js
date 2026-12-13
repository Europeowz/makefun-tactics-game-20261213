// Enemy AI and the autopilot bot that plays the player side.
// Both are pure logic over the same state the game uses, so the Node
// practice sim can run full games headlessly.
import { COMBAT } from './config.js';
import {
  reachable, manhattan, inAttackRange, rollAttack, applyDamage,
  healUnit, blastArea, terrainAt, nearestEnemyDist, bfsDist,
} from './units.js';

// Pick the living enemy unit with the lowest HP in range; ties -> nearest.
// Healers (cleric, shaman) are focused first: a human would do the same.
export function pickTarget(map, rng, attacker, units) {
  const foes = units.filter((u) => u.alive && u.side !== attacker.side
    && inAttackRange(attacker, u.x, u.y));
  if (!foes.length) return null;
  const healer = (u) => (u.type === 'cleric' || u.type === 'shaman') ? 0 : 1;
  foes.sort((a, b) => (healer(a) - healer(b)) || (a.hp - b.hp) || (manhattan(attacker.x, attacker.y, a.x, a.y)
    - manhattan(attacker.x, attacker.y, b.x, b.y)));
  return foes[0];
}

// One enemy unit's turn. Returns a list of log strings.
export function enemyAct(state, unit) {
  const { map, units, rng } = state;
  const log = [];
  if (!unit.alive) return log;
  const foes = units.filter((u) => u.alive && u.side === 'player');
  if (!foes.length) return log;

  // Shaman: mend the most hurt ally (not itself) in range 3 instead of attacking.
  if (unit.type === 'shaman') {
    const hurt = units.filter((u) => u.alive && u.side === 'enemy' && u !== unit && u.hp < u.maxHp
      && manhattan(unit.x, unit.y, u.x, u.y) <= 3)
      .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    if (hurt) {
      const healed = healUnit(hurt, COMBAT.shamanHeal);
      log.push(`${unit.name} mends ${hurt.name} +${healed}`);
      state.events.push({ kind: 'heal', x: hurt.x, y: hurt.y, text: `+${healed}` });
      return log;
    }
  }

  // Boss slam every 3rd enemy turn: hit the densest 3x3 of player units.
  if (unit.type === 'boss' && state.turn % COMBAT.bossSlamEvery === 0) {
    let best = null, bestCount = 0;
    for (const f of foes) {
      const area = blastArea(f.x, f.y);
      const count = foes.filter((o) => area.some((t) => t.x === o.x && t.y === o.y)).length;
      if (count > bestCount) { bestCount = count; best = f; }
    }
    if (best && bestCount >= 2) {
      const area = blastArea(best.x, best.y);
      for (const f of foes) {
        if (area.some((t) => t.x === f.x && t.y === f.y)) {
          applyDamage(f, COMBAT.bossSlamDmg);
          state.events.push({ kind: 'hit', x: f.x, y: f.y, text: `-${COMBAT.bossSlamDmg}` });
          if (!f.alive) log.push(`${f.name} falls to the Ember Slam!`);
        }
      }
      log.push(`Cinder Tyrant slams the ground (${bestCount} wardens caught)!`);
      return log;
    }
  }

  // Move toward the nearest player unit, stopping on a tile in attack range.
  const target = foes.slice().sort((a, b) =>
    manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  if (!inAttackRange(unit, target.x, target.y)) {
    const reach = reachable(map, units, unit.x, unit.y, unit.move);
    let bestTile = null, bestScore = Infinity;
    for (const tile of reach.values()) {
      // BFS path distance: manhattan strands units across rivers.
      const d = bfsDist(map, tile.x, tile.y, target.x, target.y);
      // Prefer a tile in attack range; among those, the closest to the target.
      const score = (inAttackRange({ ...unit, x: tile.x, y: tile.y }, target.x, target.y) ? 0 : 100) + d;
      if (score < bestScore) { bestScore = score; bestTile = tile; }
    }
    if (bestTile) {
      unit.x = bestTile.x; unit.y = bestTile.y;
      state.events.push({ kind: 'move', x: unit.x, y: unit.y });
    }
  }

  // Attack the weakest player unit in range.
  const victim = pickTarget(map, rng, unit, units);
  if (victim) {
    const { dmg, hit } = rollAttack(map, rng, unit, victim);
    if (hit) {
      applyDamage(victim, dmg);
      state.events.push({ kind: 'hit', x: victim.x, y: victim.y, text: `-${dmg}` });
      log.push(`${unit.name} hits ${victim.name} for ${dmg}`);
      if (!victim.alive) log.push(`${victim.name} falls!`);
    } else {
      state.events.push({ kind: 'miss', x: victim.x, y: victim.y, text: 'miss' });
      log.push(`${unit.name} misses ${victim.name}`);
    }
  }
  return log;
}

// The autopilot plays the player side greedily: move toward the nearest
// enemy, attack the weakest in range, use abilities when they clearly help.
// Used by the practice sim and by ?shot=play&auto=1 in the browser.
export function botAct(state, unit) {
  const { map, units, rng } = state;
  const log = [];
  if (!unit.alive) return log;
  const foes = units.filter((u) => u.alive && u.side === 'enemy');
  if (!foes.length) return log;

  // Cleric: heal the most hurt ally in range 3 before anything else.
  if (unit.type === 'cleric' && unit.abilityCd === 0) {
    const hurt = units.filter((u) => u.alive && u.side === 'player' && u.hp < u.maxHp * 0.6
      && manhattan(unit.x, unit.y, u.x, u.y) <= 3)
      .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    if (hurt) {
      const healed = healUnit(hurt, COMBAT.mendHeal);
      unit.abilityCd = unit.ability.cd; unit.acted = true;
      state.events.push({ kind: 'heal', x: hurt.x, y: hurt.y, text: `+${healed}` });
      log.push(`${unit.name} mends ${hurt.name} +${healed}`);
      return log;
    }
  }

  // Mage: fireball when 2+ enemies sit in one 3x3.
  if (unit.type === 'mage' && unit.abilityCd === 0) {
    let best = null, bestCount = 0;
    for (const f of foes) {
      if (manhattan(unit.x, unit.y, f.x, f.y) > 3) continue;
      const area = blastArea(f.x, f.y);
      const count = foes.filter((o) => area.some((t) => t.x === o.x && t.y === o.y)).length;
      if (count > bestCount) { bestCount = count; best = f; }
    }
    if (best && bestCount >= 2) {
      const area = blastArea(best.x, best.y);
      for (const f of foes) {
        if (area.some((t) => t.x === f.x && t.y === f.y)) {
          applyDamage(f, COMBAT.fireballDmg);
          state.events.push({ kind: 'hit', x: f.x, y: f.y, text: `-${COMBAT.fireballDmg}` });
          if (!f.alive) log.push(`${f.name} burns!`);
        }
      }
      unit.abilityCd = unit.ability.cd; unit.acted = true;
      log.push(`${unit.name} casts Fireball (${bestCount} caught)`);
      return log;
    }
  }

  // Archer: longshot when the nearest foe is just out of normal range.
  if (unit.type === 'archer' && unit.abilityCd === 0) {
    const nearest = foes.slice().sort((a, b) =>
      manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
    const d = manhattan(unit.x, unit.y, nearest.x, nearest.y);
    if (d > unit.range && d <= unit.range + COMBAT.longshotBonusRange) {
      unit.longshot = true;
      unit.abilityCd = unit.ability.cd;
    }
  }

  // Knight: shield wall when an enemy stands adjacent — and hold the line
  // instead of charging alone into a crowd.
  if (unit.type === 'knight' && unit.abilityCd === 0) {
    if (foes.some((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 2)) {
      unit.shieldwall = true;
      unit.abilityCd = unit.ability.cd;
    }
  }
  const crowded = foes.filter((f) => manhattan(unit.x, unit.y, f.x, f.y) <= 3).length >= 2;
  const hold = unit.type === 'knight' && unit.shieldwall && crowded;

  // Move toward the nearest foe, stopping on a tile in attack range.
  // Prefer tiles near an ally (hold formation) over a lonely advance.
  const target = foes.slice().sort((a, b) =>
    manhattan(unit.x, unit.y, a.x, a.y) - manhattan(unit.x, unit.y, b.x, b.y))[0];
  if (!hold && !inAttackRange(unit, target.x, target.y)) {
    const reach = reachable(map, units, unit.x, unit.y, unit.move);
    let bestTile = null, bestScore = Infinity;
    for (const tile of reach.values()) {
      const d = bfsDist(map, tile.x, tile.y, target.x, target.y);
      const allyDist = Math.min(...units.filter((u) => u.alive && u.side === 'player' && u !== unit)
        .map((u) => manhattan(tile.x, tile.y, u.x, u.y)));
      const formation = allyDist > 3 ? (allyDist - 3) * 2 : 0;
      const score = (inAttackRange({ ...unit, x: tile.x, y: tile.y }, target.x, target.y) ? 0 : 100) + d + formation;
      if (score < bestScore) { bestScore = score; bestTile = tile; }
    }
    if (bestTile) {
      unit.x = bestTile.x; unit.y = bestTile.y;
      state.events.push({ kind: 'move', x: unit.x, y: unit.y });
    }
  }
  unit.moved = true;

  const victim = pickTarget(map, rng, unit, units);
  if (victim) {
    const { dmg, hit } = rollAttack(map, rng, unit, victim);
    if (hit) {
      applyDamage(victim, dmg);
      state.events.push({ kind: 'hit', x: victim.x, y: victim.y, text: `-${dmg}` });
      log.push(`${unit.name} hits ${victim.name} for ${dmg}`);
      if (!victim.alive) log.push(`${victim.name} falls!`);
    } else {
      state.events.push({ kind: 'miss', x: victim.x, y: victim.y, text: 'miss' });
      log.push(`${unit.name} misses ${victim.name}`);
    }
  }
  unit.acted = true;
  unit.longshot = false;
  return log;
}

export { nearestEnemyDist };
