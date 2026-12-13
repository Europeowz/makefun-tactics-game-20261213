// Emberfall Tactics — state machine, input handling, turn flow, loop.
// The game: 4 wardens vs the Ashen Horde, 3 maps, grid tactics.
import { MAPS, COMBAT, TILE, COLS, ROWS } from './config.js';
import { makeRng, rollInt } from './random.js';
import { sfx, toggleMute, isMuted } from './audio.js';
import {
  makeUnit, resetIds, reachable, inAttackRange, rollAttack, applyDamage,
  healUnit, blastArea, manhattan, terrainAt,
} from './units.js';
import { enemyAct, botAct } from './ai.js';
import { drawBoard } from './scene.js';
import {
  drawTopBar, drawUnit, drawSidePanel, drawBottomBar, drawFloatingText,
  drawTitle, drawMapIntro, drawVictory, drawDefeat, layoutButtons,
} from './render.js';
import { tileFromEvent, keyAction, BOARD_X, BOARD_Y } from './input.js';
import { scriptedState, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10);
const shot = params.get('shot');
const auto = params.get('auto') === '1';
const autoSeconds = parseInt(params.get('autoSeconds') || '90', 10);

let state = null;

function newGame(mapIndex) {
  resetIds();
  const map = MAPS[mapIndex];
  const units = [
    ...map.player.map((p) => makeUnit('player', p.type, p.x, p.y)),
    ...map.enemy.map((p) => makeUnit('enemy', p.type, p.x, p.y)),
  ];
  return {
    map, mapIndex, units, turn: 1, phase: 'player',
    screen: 'intro', selected: null, hover: null,
    log: [`${map.name} — defeat every enemy.`],
    events: [], abilityMode: null, aoePreview: null, aoeTiles: [],
    rng: makeRng(seed + mapIndex * 101), muted: isMuted(),
    enemyQueue: [], enemyTimer: 0, autoDone: false,
  };
}

function log(state, line) {
  state.log.push(line);
  if (state.log.length > 40) state.log.shift();
}

function floatText(state, kind, x, y, text) {
  state.events.push({ kind, x, y, text, age: 0 });
}

function checkEnd(state) {
  const players = state.units.filter((u) => u.alive && u.side === 'player').length;
  const enemies = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  if (enemies === 0 && state.screen === 'play') {
    state.screen = 'victory';
    state.selected = null; state.abilityMode = null;
    sfx.win();
    log(state, `${state.map.name} is clear!`);
  } else if (players === 0 && state.screen === 'play') {
    state.screen = 'defeat';
    state.selected = null; state.abilityMode = null;
    sfx.lose();
    log(state, 'The wardens have fallen.');
  }
  return state.screen;
}

function startPlayerPhase(state) {
  state.phase = 'player';
  for (const u of state.units) {
    if (!u.alive) continue;
    u.moved = false; u.acted = false; u.shieldwall = false;
    if (u.abilityCd > 0) u.abilityCd--;
    // Ember vents heal whoever stands on one.
    if (terrainAt(state.map, u.x, u.y) && state.map.rows[u.y][u.x] === 'E') {
      const healed = healUnit(u, COMBAT.ventHeal);
      if (healed > 0) { floatText(state, 'heal', u.x, u.y, `+${healed}`); }
    }
  }
  state.selected = null; state.abilityMode = null;
}

function endTurn(state) {
  if (state.phase !== 'player' || state.screen !== 'play') return;
  state.selected = null; state.abilityMode = null;
  state.phase = 'enemy';
  state.enemyQueue = state.units.filter((u) => u.alive && u.side === 'enemy')
    .sort((a, b) => b.speed - a.speed);
  state.enemyTimer = 0;
  sfx.turn();
  log(state, `— Enemy phase, turn ${state.turn} —`);
}

function runEnemyStep(state) {
  const unit = state.enemyQueue.shift();
  if (!unit) {
    state.turn++;
    startPlayerPhase(state);
    log(state, `Turn ${state.turn} — your move.`);
    return;
  }
  if (!unit.alive) return;
  const lines = enemyAct(state, unit);
  for (const line of lines) log(state, line);
  if (lines.some((l) => l.includes('hits') || l.includes('slams'))) sfx.hit();
  checkEnd(state);
}

function useAbility(state, unit) {
  if (!unit || unit.side !== 'player' || state.phase !== 'player') return;
  if (unit.acted || unit.abilityCd > 0) return;
  if (unit.type === 'knight') {
    unit.shieldwall = true; unit.abilityCd = unit.ability.cd; unit.acted = true;
    sfx.heal(); log(state, `${unit.name} raises Shield Wall.`);
  } else if (unit.type === 'archer') {
    unit.longshot = true; unit.abilityCd = unit.ability.cd;
    sfx.select(); log(state, `${unit.name} takes aim — Longshot ready. Attack now.`);
  } else if (unit.type === 'mage') {
    state.abilityMode = state.abilityMode === 'fireball' ? null : 'fireball';
    sfx.select(); log(state, state.abilityMode ? 'Fireball armed — click a tile within 3.' : 'Fireball cancelled.');
  } else if (unit.type === 'cleric') {
    state.abilityMode = state.abilityMode === 'mend' ? null : 'mend';
    sfx.select(); log(state, state.abilityMode ? 'Mend armed — click an ally within 3.' : 'Mend cancelled.');
  }
}

function castFireball(state, unit, tx, ty) {
  const area = blastArea(tx, ty);
  let caught = 0;
  for (const f of state.units) {
    if (!f.alive || f.side !== 'enemy') continue;
    if (area.some((t) => t.x === f.x && t.y === f.y)) {
      applyDamage(f, COMBAT.fireballDmg);
      floatText(state, 'hit', f.x, f.y, `-${COMBAT.fireballDmg}`);
      caught++;
      if (!f.alive) log(state, `${f.name} burns!`);
    }
  }
  unit.abilityCd = unit.ability.cd; unit.acted = true;
  state.abilityMode = null; state.aoePreview = null; state.aoeTiles = [];
  sfx.fire();
  log(state, `${unit.name} casts Fireball — ${caught} caught in the blast.`);
  checkEnd(state);
}

function castMend(state, unit, target) {
  const healed = healUnit(target, COMBAT.mendHeal);
  unit.abilityCd = unit.ability.cd; unit.acted = true;
  state.abilityMode = null;
  floatText(state, 'heal', target.x, target.y, `+${healed}`);
  sfx.heal();
  log(state, `${unit.name} mends ${target.name} +${healed}.`);
}

function attack(state, attacker, defender) {
  const { dmg, hit } = rollAttack(state.map, state.rng, attacker, defender);
  attacker.acted = true;
  attacker.longshot = false;
  if (hit) {
    applyDamage(defender, dmg);
    floatText(state, 'hit', defender.x, defender.y, `-${dmg}`);
    sfx.hit();
    log(state, `${attacker.name} hits ${defender.name} for ${dmg}.`);
    if (!defender.alive) { log(state, `${defender.name} falls!`); sfx.die(); }
  } else {
    floatText(state, 'miss', defender.x, defender.y, 'miss');
    sfx.miss();
    log(state, `${attacker.name} misses ${defender.name}.`);
  }
  checkEnd(state);
}

function moveUnit(state, unit, tx, ty) {
  const reach = reachable(state.map, state.units, unit.x, unit.y, unit.move);
  const step = reach.get(`${tx},${ty}`);
  if (!step) return false;
  unit.x = tx; unit.y = ty; unit.moved = true;
  sfx.move();
  return true;
}

function computeHighlights(state) {
  const h = { move: [], attack: [], aoe: [], selected: null };
  const sel = state.selected;
  if (!sel || state.phase !== 'player' || state.screen !== 'play') return h;
  h.selected = { x: sel.x, y: sel.y };
  if (!sel.moved) {
    const reach = reachable(state.map, state.units, sel.x, sel.y, sel.move);
    h.move = [...reach.values()].map((t) => ({ x: t.x, y: t.y }));
  }
  if (!sel.acted) {
    for (const u of state.units) {
      if (u.alive && u.side === 'enemy' && inAttackRange(sel, u.x, u.y)) {
        h.attack.push({ x: u.x, y: u.y });
      }
    }
  }
  if (state.abilityMode === 'fireball' && state.aoeTiles.length) h.aoe = state.aoeTiles;
  return h;
}

function clickTile(state, tx, ty) {
  if (state.screen !== 'play' || state.phase !== 'player') return;
  const sel = state.selected;
  const clicked = state.units.find((u) => u.alive && u.x === tx && u.y === ty);

  if (state.abilityMode === 'fireball' && sel) {
    if (manhattan(sel.x, sel.y, tx, ty) <= 3) { castFireball(state, sel, tx, ty); }
    else { state.abilityMode = null; }
    return;
  }
  if (state.abilityMode === 'mend' && sel) {
    if (clicked && clicked.side === 'player' && manhattan(sel.x, sel.y, tx, ty) <= 3) {
      castMend(state, sel, clicked);
    } else { state.abilityMode = null; }
    return;
  }

  // Attack an enemy in range.
  if (sel && !sel.acted && clicked && clicked.side === 'enemy'
      && inAttackRange(sel, tx, ty)) {
    attack(state, sel, clicked);
    return;
  }
  // Move to a reachable tile.
  if (sel && !sel.moved && !clicked) {
    if (moveUnit(state, sel, tx, ty)) return;
  }
  // Select one of your wardens.
  if (clicked && clicked.side === 'player') {
    state.selected = clicked;
    state.abilityMode = null;
    sfx.select();
    return;
  }
  state.selected = null;
  state.abilityMode = null;
}

function handleClick(e) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  // Screen overlays: any click advances.
  if (state.screen === 'title') { state.screen = 'intro'; return; }
  if (state.screen === 'intro') { state.screen = 'play'; sfx.turn(); return; }
  if (state.screen === 'victory') {
    if (state.mapIndex + 1 >= MAPS.length) { state = newGame(0); }
    else { state = newGame(state.mapIndex + 1); }
    return;
  }
  if (state.screen === 'defeat') { state = newGame(state.mapIndex); return; }
  // Buttons.
  for (const b of layoutButtons()) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      if (b.id === 'endTurn') endTurn(state);
      if (b.id === 'ability') useAbility(state, state.selected);
      if (b.id === 'wait' && state.selected) {
        state.selected.moved = true; state.selected.acted = true;
        state.selected = null; state.abilityMode = null;
      }
      return;
    }
  }
  const t = tileFromEvent(e, canvas);
  if (t.inside) clickTile(state, t.tx, t.ty);
}

function handleKey(e) {
  const action = keyAction(e);
  if (!action) return;
  e.preventDefault();
  if (action === 'mute') { toggleMute(); state.muted = isMuted(); return; }
  if (action === 'restart' && (state.screen === 'play' || state.screen === 'defeat')) {
    state = newGame(state.mapIndex); return;
  }
  if (state.screen === 'title' || state.screen === 'intro') {
    if (action === 'confirm') handleClick({ clientX: 640, clientY: 360 });
    return;
  }
  if (state.screen === 'victory' || state.screen === 'defeat') {
    if (action === 'confirm') handleClick({ clientX: 640, clientY: 360 });
    return;
  }
  if (action === 'confirm' && state.phase === 'player') endTurn(state);
  if (action === 'cancel') { state.selected = null; state.abilityMode = null; }
  if (action === 'ability') useAbility(state, state.selected);
  if (action === 'cycle') {
    const ready = state.units.filter((u) => u.alive && u.side === 'player' && !(u.moved && u.acted));
    if (ready.length) {
      const i = ready.indexOf(state.selected);
      state.selected = ready[(i + 1) % ready.length];
      sfx.select();
    }
  }
  if (['up', 'down', 'left', 'right'].includes(action)) {
    const h = state.hover || { tx: 5, ty: 4 };
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[action];
    state.hover = {
      tx: Math.max(0, Math.min(COLS - 1, h.tx + d[0])),
      ty: Math.max(0, Math.min(ROWS - 1, h.ty + d[1])),
      inside: true,
    };
    if (state.abilityMode === 'fireball' && state.selected) {
      state.aoePreview = { x: state.hover.tx, y: state.hover.ty };
      state.aoeTiles = blastArea(state.hover.tx, state.hover.ty);
    }
  }
}

function render() {
  ctx.fillStyle = '#14101a';
  ctx.fillRect(0, 0, 1280, 720);
  const highlights = computeHighlights(state);
  drawBoard(ctx, state.map, highlights, state.hover);
  for (const u of state.units) {
    if (u.alive) drawUnit(ctx, u, state.selected === u);
  }
  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawBottomBar(ctx, state);
  drawFloatingText(ctx, state.events);
  if (state.screen === 'title') drawTitle(ctx);
  if (state.screen === 'intro') drawMapIntro(ctx, state);
  if (state.screen === 'victory') drawVictory(ctx, state);
  if (state.screen === 'defeat') drawDefeat(ctx, state);
}

// Autopilot: play the whole game with the bot, then report into the page.
function autoStep() {
  if (state.autoDone) return;
  if (state.screen === 'intro' || state.screen === 'title') { state.screen = 'play'; }
  if (state.screen !== 'play') { finishAuto(); return; }
  if (state.phase === 'enemy') {
    // Defensive drain: the enemy phase is always run to completion here.
    while (state.phase === 'enemy') runEnemyStep(state);
  }
  if (state.phase === 'player') {
    const next = state.units.find((u) => u.alive && u.side === 'player' && !(u.moved && u.acted));
    if (next) {
      const lines = botAct(state, next);
      for (const l of lines) log(state, l);
      checkEnd(state);
    } else {
      endTurn(state);
      // Run the whole enemy phase at once in autopilot.
      while (state.phase === 'enemy' && state.enemyQueue.length) runEnemyStep(state);
      if (state.phase === 'enemy') runEnemyStep(state);
    }
  }
  if (state.turn > 40) finishAuto();
}

function finishAuto() {
  state.autoDone = true;
  const winner = state.units.some((u) => u.alive && u.side === 'enemy')
    ? (state.units.some((u) => u.alive && u.side === 'player') ? 'unfinished' : 'enemy')
    : 'player';
  const report = `AUTOPILOT winner=${winner} turns=${state.turn} screen=${state.screen} ` +
    `wardens=${state.units.filter((u) => u.alive && u.side === 'player').length} ` +
    `horde=${state.units.filter((u) => u.alive && u.side === 'enemy').length}`;
  document.title = report;
  const el = document.getElementById('report');
  if (el) el.textContent = report;
}

let last = 0;
function loop(t) {
  const dt = Math.min(100, t - last); last = t;
  for (const ev of state.events) ev.age += dt / 16;
  state.events = state.events.filter((ev) => ev.age < 40);
  if (auto) {
    // Step the bot a few actions per frame so virtual time finishes fast.
    for (let i = 0; i < 3 && !state.autoDone; i++) autoStep();
  } else if (state.phase === 'enemy' && state.screen === 'play') {
    state.enemyTimer += dt;
    if (state.enemyTimer > 320) { state.enemyTimer = 0; runEnemyStep(state); }
  }
  render();
  requestAnimationFrame(loop);
}

function init() {
  if (shot) {
    const mapIndex = shot === 'ruins' ? 1 : shot === 'boss' ? 2 : 0;
    state = scriptedState(mapIndex, seed);
    state.rng = makeRng(seed + mapIndex * 101);
    state.muted = true;
    applyShot(state, shot);
    if (state.screen !== 'victory') state.screen = 'play';
  } else {
    state = newGame(0);
    if (auto) state.screen = 'play';
  }
  state.muted = shot ? true : state.muted;
  canvas.addEventListener('click', handleClick);
  canvas.addEventListener('mousemove', (e) => {
    const t = tileFromEvent(e, canvas);
    state.hover = t;
    if (state.abilityMode === 'fireball' && state.selected && t.inside) {
      state.aoePreview = { x: t.tx, y: t.ty };
      state.aoeTiles = blastArea(t.tx, t.ty);
    }
  });
  window.addEventListener('keydown', handleKey);
  window.__game = { get state() { return state; }, newGame, endTurn, useAbility };
  if (auto) {
    // Play the whole game synchronously: rAF pacing under virtual time is
    // too slow for a headless autopilot run, so do not wait for frames.
    let guard = 0;
    while (!state.autoDone && guard++ < 5000) autoStep();
    if (!state.autoDone) finishAuto();
  }
  requestAnimationFrame(loop);
}

init();
