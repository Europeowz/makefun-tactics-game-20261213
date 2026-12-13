// Mouse + keyboard input: converts canvas pixels to board tiles and
// normalises keys. The game logic in main.js decides what a click means.
import { TILE } from './config.js';

export const BOARD_X = 24;
export const BOARD_Y = 96;

export function tileFromEvent(e, canvas) {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (canvas.width / rect.width);
  const py = (e.clientY - rect.top) * (canvas.height / rect.height);
  const tx = Math.floor((px - BOARD_X) / TILE);
  const ty = Math.floor((py - BOARD_Y) / TILE);
  return { tx, ty, px, py, inside: tx >= 0 && ty >= 0 && tx < 12 && ty < 8 };
}

// Keys the game listens to. Returns a normalised action string or null.
export function keyAction(e) {
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') return 'confirm';
  if (k === 'escape') return 'cancel';
  if (k === 'tab') return 'cycle';
  if (k === 'm') return 'mute';
  if (k === 'r') return 'restart';
  if (k === 'q') return 'ability';
  if (k === 'arrowup' || k === 'w') return 'up';
  if (k === 'arrowdown' || k === 's') return 'down';
  if (k === 'arrowleft' || k === 'a') return 'left';
  if (k === 'arrowright' || k === 'd') return 'right';
  return null;
}
