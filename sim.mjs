// Practice sim: play full games headlessly (bot vs enemy AI) on each map,
// using the exact logic files the browser game uses. Prints win rate,
// turn counts and survivor counts so the tuning can be checked, not guessed.
// Usage: node sim.mjs [seeds] [mapIndex]   (defaults: 60 seeds, all maps)
import { MAPS } from './game/src/config.js';
import { makeRng } from './game/src/random.js';
import { makeUnit, resetIds } from './game/src/units.js';
import { enemyAct, botAct } from './game/src/ai.js';

function playGame(mapDef, seed, turnCap = 60) {
  resetIds();
  const rng = makeRng(seed);
  const units = [
    ...mapDef.player.map((p) => makeUnit('player', p.type, p.x, p.y)),
    ...mapDef.enemy.map((p) => makeUnit('enemy', p.type, p.x, p.y)),
  ];
  const state = { map: mapDef, units, rng, turn: 1, events: [], phase: 'player' };
  let turns = 0;
  while (turns < turnCap) {
    turns++;
    // Player phase: bot acts each ready unit once.
    for (const u of [...units]) {
      if (u.alive && u.side === 'player' && !(u.moved && u.acted)) botAct(state, u);
    }
    if (!units.some((u) => u.alive && u.side === 'enemy')) return { winner: 'player', turns };
    if (!units.some((u) => u.alive && u.side === 'player')) return { winner: 'enemy', turns };
    // Enemy phase.
    for (const u of [...units].sort((a, b) => b.speed - a.speed)) {
      if (u.alive && u.side === 'enemy') enemyAct(state, u);
    }
    if (!units.some((u) => u.alive && u.side === 'player')) return { winner: 'enemy', turns };
    if (!units.some((u) => u.alive && u.side === 'enemy')) return { winner: 'player', turns };
    for (const u of units) {
      if (!u.alive) continue;
      u.moved = false; u.acted = false; u.shieldwall = false;
      if (u.abilityCd > 0) u.abilityCd--;
    }
    state.turn++;
  }
  return { winner: 'unfinished', turns };
}

const seeds = parseInt(process.argv[2] || '60', 10);
const onlyMap = process.argv[3] ? parseInt(process.argv[3], 10) : null;

for (const [i, mapDef] of MAPS.entries()) {
  if (onlyMap !== null && i !== onlyMap) continue;
  const results = [];
  for (let s = 1; s <= seeds; s++) results.push(playGame(mapDef, s * 7919 + i));
  const wins = results.filter((r) => r.winner === 'player').length;
  const winTurns = results.filter((r) => r.winner === 'player').map((r) => r.turns);
  const avgTurns = winTurns.length ? (winTurns.reduce((a, b) => a + b, 0) / winTurns.length).toFixed(1) : '-';
  const unfinished = results.filter((r) => r.winner === 'unfinished').length;
  console.log(`map ${i + 1} ${mapDef.name}: player wins ${wins}/${seeds} (${Math.round(wins / seeds * 100)}%), ` +
    `avg win in ${avgTurns} turns, unfinished ${unfinished}`);
}
