// Units, HUD, turn order, panels and screens. Canvas 2D only.
import { TILE, COLS, ROWS } from './config.js';
import { BOARD_X, BOARD_Y } from './input.js';
import { terrainName } from './scene.js';

export const PANEL_X = 816;
export const PANEL_W = 440;
const TOP_H = 88;

export function layoutButtons() {
  return [
    { id: 'endTurn', x: 1080, y: 16, w: 176, h: 52, label: 'End Turn  [Space]' },
    { id: 'ability', x: 816, y: 452, w: 210, h: 44, label: 'Ability  [Q]' },
    { id: 'wait', x: 1034, y: 452, w: 222, h: 44, label: 'Wait (end unit)' },
  ];
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = '#1d1420';
  ctx.fillRect(0, 0, 1280, TOP_H);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBERFALL TACTICS', 24, 36);
  ctx.fillStyle = '#d8c9a8';
  ctx.font = '15px Georgia, serif';
  ctx.fillText(`${state.map.name}  —  ${state.map.sub}`, 24, 62);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f2e6c9';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`Turn ${state.turn}`, 1060, 38);
  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = state.phase === 'player' ? '#7fd08a' : '#ff8a6a';
  ctx.fillText(state.phase === 'player' ? 'Your move' : 'Enemy phase…', 1060, 62);
  // End Turn button
  const b = layoutButtons()[0];
  ctx.fillStyle = state.phase === 'player' ? '#3f6b34' : '#3a3a3a';
  roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + 32);
  ctx.textAlign = 'left';
}

export function drawUnit(ctx, u, selected) {
  const cx = BOARD_X + u.x * TILE + TILE / 2;
  const cy = BOARD_Y + u.y * TILE + TILE / 2;
  const dim = u.moved && u.acted;
  ctx.globalAlpha = dim ? 0.55 : 1;
  // Token
  ctx.fillStyle = u.side === 'player' ? '#2c2118' : '#3a1410';
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = selected ? '#ffd76a' : (u.side === 'player' ? u.color : '#ff6a4a');
  ctx.stroke();
  if (u.shieldwall) { ctx.strokeStyle = '#6ab4ff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 28, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = u.color;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(u.glyph, cx, cy + 1);
  // HP bar
  const w = 44, h = 6;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(cx - w / 2, cy + 28, w, h);
  ctx.fillStyle = u.hp / u.maxHp > 0.5 ? '#7fd08a' : (u.hp / u.maxHp > 0.25 ? '#e8b64c' : '#ff5a3c');
  ctx.fillRect(cx - w / 2, cy + 28, w * (u.hp / u.maxHp), h);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px Georgia, serif';
  ctx.fillText(`${u.hp}/${u.maxHp}`, cx, cy + 46);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
}

export function drawSidePanel(ctx, state) {
  const x = PANEL_X, w = PANEL_W;
  ctx.fillStyle = '#241a20';
  ctx.fillRect(x, BOARD_Y, w, 512);
  ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, BOARD_Y + 0.5, w - 1, 511);
  // Turn order (first 8 by speed; the rest are counted in the heading).
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px Georgia, serif';
  const orderAll = [...state.units].filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || a.id - b.id);
  const order = orderAll.slice(0, 8);
  const extra = orderAll.length - order.length;
  ctx.fillText('TURN ORDER' + (extra > 0 ? `  ·  +${extra} more` : ''), x + 16, BOARD_Y + 26);
  order.forEach((u, i) => {
    const y = BOARD_Y + 44 + i * 22;
    ctx.fillStyle = u.side === 'player' ? '#7fd08a' : '#ff8a6a';
    ctx.beginPath(); ctx.arc(x + 26, y - 4, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = (u.moved && u.acted) ? '#8a7a6a' : '#f2e6c9';
    ctx.font = '14px Georgia, serif';
    ctx.fillText(`${u.name}  ·  ${u.title || u.type}`, x + 40, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${u.hp}/${u.maxHp}`, x + w - 16, y);
    ctx.textAlign = 'left';
  });
  // Selected unit card
  const sel = state.selected;
  const cy = BOARD_Y + 44 + order.length * 22 + 16;
  ctx.strokeStyle = '#4a3a2a';
  ctx.beginPath(); ctx.moveTo(x + 12, cy); ctx.lineTo(x + w - 12, cy); ctx.stroke();
  if (sel) {
    ctx.fillStyle = sel.color; ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(`${sel.name} — ${sel.title || sel.type}`, x + 16, cy + 26);
    ctx.fillStyle = '#d8c9a8'; ctx.font = '14px Georgia, serif';
    ctx.fillText(`HP ${sel.hp}/${sel.maxHp}   Move ${sel.move}   Range ${sel.range}   Damage ${sel.dmg}`, x + 16, cy + 50);
    ctx.fillText(sel.blurb, x + 16, cy + 72);
    const t = terrainName(state.map, sel.x, sel.y);
    ctx.fillText(`Standing on: ${t}`, x + 16, cy + 94);
    ctx.fillStyle = sel.abilityCd > 0 ? '#8a7a6a' : '#ffd76a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(sel.abilityCd > 0
      ? `${sel.ability.name} — ready in ${sel.abilityCd} turn${sel.abilityCd > 1 ? 's' : ''}`
      : `${sel.ability.name} — ready [Q]: ${sel.ability.desc}`, x + 16, cy + 118);
  } else {
    ctx.fillStyle = '#8a7a6a'; ctx.font = '14px Georgia, serif';
    ctx.fillText('Click one of your wardens to command it.', x + 16, cy + 26);
    ctx.fillText('Click a blue tile to move, a red tile to attack.', x + 16, cy + 50);
  }
  // Action buttons
  for (const b of layoutButtons().slice(1)) {
    ctx.fillStyle = state.phase === 'player' && sel ? '#3f6b34' : '#3a3a3a';
    roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 29);
    ctx.textAlign = 'left';
  }
  // Log
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('BATTLE LOG', x + 16, 524);
  ctx.font = '13px Georgia, serif';
  const lines = state.log.slice(-4);
  lines.forEach((line, i) => {
    ctx.fillStyle = i === lines.length - 1 ? '#f2e6c9' : '#a89880';
    ctx.fillText(line.slice(0, 58), x + 16, 544 + i * 18);
  });
}

export function drawBottomBar(ctx, state) {
  ctx.fillStyle = '#1d1420';
  ctx.fillRect(0, 624, 1280, 96);
  ctx.fillStyle = '#a89880'; ctx.font = '14px Georgia, serif';
  ctx.fillText('Mouse: select · move · attack      Tab: next unit      Q: ability      Space: end turn      R: restart map      M: mute', 24, 652);
  ctx.fillText(state.muted ? 'Sound: off [M]' : 'Sound: on [M]', 24, 678);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#d8c9a8';
  ctx.fillText(`Wardens ${state.units.filter((u) => u.alive && u.side === 'player').length}  ·  Horde ${state.units.filter((u) => u.alive && u.side === 'enemy').length}  ·  Map ${state.mapIndex + 1}/3`, 1256, 652);
  ctx.fillText('Emberfall Tactics — an original game. No network, no assets.', 1256, 678);
  ctx.textAlign = 'left';
}

export function drawFloatingText(ctx, events) {
  ctx.font = 'bold 18px Georgia, serif';
  ctx.textAlign = 'center';
  for (const ev of events) {
    const cx = BOARD_X + ev.x * TILE + TILE / 2;
    const cy = BOARD_Y + ev.y * TILE + 8 - ev.age * 14;
    ctx.globalAlpha = Math.max(0, 1 - ev.age / 40);
    ctx.fillStyle = ev.kind === 'heal' ? '#7fd08a' : (ev.kind === 'miss' ? '#d8c9a8' : '#ff8a6a');
    ctx.fillText(ev.text, cx, cy);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function dimScreen(ctx) {
  ctx.fillStyle = 'rgba(10,6,10,0.82)';
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawTitle(ctx) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL TACTICS', 640, 220);
  ctx.fillStyle = '#f2e6c9'; ctx.font = '22px Georgia, serif';
  ctx.fillText('Four wardens. One valley. The Ashen Horde is coming.', 640, 272);
  ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#d8c9a8';
  ctx.fillText('A turn-based tactics game: move on the grid, strike in range,', 640, 330);
  ctx.fillText('spend abilities wisely, and hold all three maps.', 640, 356);
  ctx.fillStyle = '#7fd08a'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Click or press Enter to begin', 640, 430);
  ctx.fillStyle = '#8a7a6a'; ctx.font = '15px Georgia, serif';
  ctx.fillText('Mouse + keyboard · sound on (M to mute) · no network needed', 640, 470);
  ctx.textAlign = 'left';
}

export function drawMapIntro(ctx, state) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(`MAP ${state.mapIndex + 1} OF 3`, 640, 220);
  ctx.fillStyle = '#f2e6c9'; ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText(state.map.name, 640, 280);
  ctx.font = '20px Georgia, serif'; ctx.fillStyle = '#d8c9a8';
  ctx.fillText(state.map.sub, 640, 324);
  ctx.font = '17px Georgia, serif';
  ctx.fillText(`Defeat every enemy. Forests shelter you, hills sharpen your aim, ember vents heal.`, 640, 380);
  ctx.fillStyle = '#7fd08a'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Click or press Enter to deploy', 640, 440);
  ctx.textAlign = 'left';
}

export function drawVictory(ctx, state) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd08a'; ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(state.mapIndex + 1 >= 3 ? 'THE VALLEY IS SAFE' : 'MAP WON', 640, 250);
  ctx.fillStyle = '#f2e6c9'; ctx.font = '22px Georgia, serif';
  if (state.mapIndex + 1 >= 3) {
    ctx.fillText('All three maps held. The ember burns on.', 640, 300);
  } else {
    ctx.fillText(`${state.map.name} is clear. The horde falls back — for now.`, 640, 300);
  }
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#d8c9a8';
  ctx.fillText(`Turns taken: ${state.turn}    Wardens standing: ${state.units.filter((u) => u.alive && u.side === 'player').length}/4`, 640, 350);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(state.mapIndex + 1 >= 3 ? 'Click or press Enter to play again' : 'Click or press Enter for the next map', 640, 420);
  ctx.textAlign = 'left';
}

export function drawDefeat(ctx, state) {
  dimScreen(ctx);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff6a4a'; ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText('THE WARDENS FALL', 640, 250);
  ctx.fillStyle = '#f2e6c9'; ctx.font = '22px Georgia, serif';
  ctx.fillText(`${state.map.name} is lost to the horde.`, 640, 300);
  ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#d8c9a8';
  ctx.fillText(`The horde stood ${state.units.filter((u) => u.alive && u.side === 'enemy').length} strong on turn ${state.turn}.`, 640, 350);
  ctx.fillStyle = '#ffd76a'; ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Click or press R to try the map again', 640, 420);
  ctx.textAlign = 'left';
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
