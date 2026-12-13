// Unit state, movement (BFS), range and combat math. Pure logic: no DOM here,
// so the Node practice sim can import this file unchanged.
import { COLS, ROWS, TERRAIN, PLAYER_TYPES, ENEMY_TYPES, COMBAT } from './config.js';
import { rollInt } from './random.js';

let nextId = 1;

export function makeUnit(side, type, x, y) {
  const def = side === 'player' ? PLAYER_TYPES[type] : ENEMY_TYPES[type];
  return {
    id: nextId++, side, type, ...def,
    x, y, hp: def.hp, maxHp: def.hp,
    moved: false, acted: false, abilityCd: 0,
    shieldwall: false, longshot: false, alive: true,
  };
}

export function resetIds() { nextId = 1; }

export function tileAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return map.rows[y][x];
}

export function terrainAt(map, x, y) {
  const ch = tileAt(map, x, y);
  return ch ? TERRAIN[ch] : null;
}

export function passable(map, x, y, units) {
  const t = terrainAt(map, x, y);
  if (!t || !t.pass) return false;
  return !units.some((u) => u.alive && u.x === x && u.y === y);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// All tiles reachable within `range` moves, with the path to each.
// Occupied tiles are not enterable; the start tile is excluded from results.
export function reachable(map, units, fromX, fromY, range) {
  const seen = new Map();
  const start = `${fromX},${fromY}`;
  seen.set(start, { x: fromX, y: fromY, dist: 0, path: [] });
  const queue = [{ x: fromX, y: fromY, dist: 0, path: [] }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.dist >= range) continue;
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      if (!passable(map, nx, ny, units)) continue;
      const step = { x: nx, y: ny, dist: cur.dist + 1, path: [...cur.path, { x: nx, y: ny }] };
      seen.set(key, step);
      queue.push(step);
    }
  }
  seen.delete(start);
  return seen; // Map "x,y" -> {x, y, dist, path}
}

// BFS distance between two tiles over passable terrain only (units ignored).
// Greedy manhattan scoring strands units across rivers; this does not.
export function bfsDist(map, fromX, fromY, toX, toY) {
  if (fromX === toX && fromY === toY) return 0;
  const seen = new Set([`${fromX},${fromY}`]);
  const queue = [{ x: fromX, y: fromY, d: 0 }];
  while (queue.length) {
    const cur = queue.shift();
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx === toX && ny === toY) return cur.d + 1;
      const key = `${nx},${ny}`;
      if (seen.has(key)) continue;
      const t = terrainAt(map, nx, ny);
      if (!t || !t.pass) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return Infinity;
}

export function manhattan(ax, ay, bx, by) { return Math.abs(ax - bx) + Math.abs(ay - by); }

// Tiles a unit can attack from (x, y) with its current range.
export function attackRange(unit) {
  let r = unit.range;
  if (unit.longshot) r += COMBAT.longshotBonusRange;
  return r;
}

export function inAttackRange(attacker, tx, ty) {
  return manhattan(attacker.x, attacker.y, tx, ty) <= attackRange(attacker);
}

// Hit chance % for attacker -> defender on this map.
export function hitChance(map, attacker, defender) {
  let c = COMBAT.hitBase;
  if (terrainAt(map, defender.x, defender.y)?.evade) c -= COMBAT.hitForestEvade;
  if (terrainAt(map, attacker.x, attacker.y)?.atk) c += COMBAT.hitHillBonus;
  return Math.max(5, Math.min(95, c));
}

// Damage roll for attacker -> defender. Returns {dmg, hit}.
export function rollAttack(map, rng, attacker, defender) {
  const chance = hitChance(map, attacker, defender);
  if (rng() * 100 >= chance) return { dmg: 0, hit: false };
  let dmg = attacker.dmg + rollInt(rng, -COMBAT.dmgVariance, COMBAT.dmgVariance);
  if (terrainAt(map, attacker.x, attacker.y)?.atk) dmg += COMBAT.hillAtk;
  if (attacker.longshot) dmg += COMBAT.longshotBonusDmg;
  if (terrainAt(map, defender.x, defender.y)?.def) dmg -= COMBAT.forestDef;
  if (defender.shieldwall) dmg = Math.ceil(dmg / 2);
  return { dmg: Math.max(1, dmg), hit: true };
}

export function applyDamage(target, dmg) {
  target.hp = Math.max(0, target.hp - dmg);
  if (target.hp === 0) target.alive = false;
  return target.alive;
}

export function healUnit(target, amount) {
  if (!target.alive) return 0;
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  return healed;
}

// The 3x3 area around (cx, cy), clipped to the board.
export function blastArea(cx, cy) {
  const out = [];
  for (let y = cy - 1; y <= cy + 1; y++)
    for (let x = cx - 1; x <= cx + 1; x++)
      if (x >= 0 && y >= 0 && x < COLS && y < ROWS) out.push({ x, y });
  return out;
}

// Distance from a tile to the nearest living unit of `side`.
export function nearestEnemyDist(map, units, side, x, y) {
  let best = Infinity;
  for (const u of units) {
    if (!u.alive || u.side === side) continue;
    best = Math.min(best, manhattan(x, y, u.x, u.y));
  }
  return best;
}
