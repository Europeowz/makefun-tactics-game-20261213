// Board rendering: terrain tiles, grid, highlights, floating combat text.
// Canvas 2D only; all art is drawn, nothing is loaded.
import { TILE, COLS, ROWS, TERRAIN } from './config.js';
import { BOARD_X, BOARD_Y } from './input.js';

const TERRAIN_FILL = {
  '.': '#4d7a3d', R: '#6b5a3e', F: '#2f5d2a', H: '#7a6a45',
  E: '#8a3d1e', '~': '#2c5f8a', X: '#4a4a52',
};

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}

export function drawBoard(ctx, map, highlights, hover) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const ch = map.rows[y][x];
      const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE;
      ctx.fillStyle = TERRAIN_FILL[ch] || '#4d7a3d';
      ctx.fillRect(px, py, TILE, TILE);
      // Texture: a few deterministic speckles per tile.
      const seed = (x * 31 + y * 17) % 5;
      ctx.fillStyle = shade(TERRAIN_FILL[ch] || '#4d7a3d', 14);
      ctx.fillRect(px + 8 + seed * 6, py + 10 + seed * 4, 10, 6);
      ctx.fillRect(px + 40 - seed * 4, py + 44 - seed * 3, 12, 5);
      if (ch === 'F') drawTree(ctx, px, py);
      if (ch === 'H') drawHill(ctx, px, py);
      if (ch === '~') drawWater(ctx, px, py, x, y);
      if (ch === 'E') drawVent(ctx, px, py);
      if (ch === 'X') drawRubble(ctx, px, py);
      if (ch === 'R') { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(px, py + 26, TILE, 12); }
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
  // Highlights: move (blue), attack (red), ability AoE (orange), hover (white).
  if (highlights) {
    for (const t of highlights.move || []) fillTile(ctx, t.x, t.y, 'rgba(90,160,255,0.35)');
    for (const t of highlights.attack || []) fillTile(ctx, t.x, t.y, 'rgba(255,70,50,0.35)');
    for (const t of highlights.aoe || []) fillTile(ctx, t.x, t.y, 'rgba(255,150,40,0.45)');
    if (highlights.selected) outlineTile(ctx, highlights.selected.x, highlights.selected.y, '#ffd76a', 3);
  }
  if (hover && hover.inside) outlineTile(ctx, hover.tx, hover.ty, 'rgba(255,255,255,0.7)', 2);
}

function fillTile(ctx, x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
}

function outlineTile(ctx, x, y, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w;
  ctx.strokeRect(BOARD_X + x * TILE + w / 2, BOARD_Y + y * TILE + w / 2, TILE - w, TILE - w);
}

function drawTree(ctx, px, py) {
  ctx.fillStyle = '#1e4d1c';
  ctx.beginPath(); ctx.arc(px + 32, py + 26, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath(); ctx.arc(px + 26, py + 30, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5a3d22'; ctx.fillRect(px + 29, py + 38, 6, 14);
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = '#8a7a50';
  ctx.beginPath(); ctx.moveTo(px + 8, py + 52); ctx.quadraticCurveTo(px + 32, py + 12, px + 56, py + 52); ctx.fill();
  ctx.fillStyle = '#a89468';
  ctx.beginPath(); ctx.moveTo(px + 22, py + 52); ctx.quadraticCurveTo(px + 32, py + 26, px + 42, py + 52); ctx.fill();
}

function drawWater(ctx, px, py, x, y) {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  const off = (x + y) % 3;
  ctx.beginPath(); ctx.moveTo(px + 10, py + 22 + off * 8);
  ctx.quadraticCurveTo(px + 24, py + 18 + off * 8, px + 38, py + 22 + off * 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(px + 26, py + 44 - off * 6);
  ctx.quadraticCurveTo(px + 40, py + 40 - off * 6, px + 54, py + 44 - off * 6); ctx.stroke();
}

function drawVent(ctx, px, py) {
  ctx.fillStyle = '#ff7a2a';
  ctx.beginPath(); ctx.arc(px + 32, py + 34, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath(); ctx.arc(px + 32, py + 34, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,150,60,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px + 32, py + 18); ctx.lineTo(px + 32, py + 8); ctx.stroke();
}

function drawRubble(ctx, px, py) {
  ctx.fillStyle = '#33333a';
  ctx.beginPath(); ctx.moveTo(px + 12, py + 50); ctx.lineTo(px + 24, py + 30); ctx.lineTo(px + 36, py + 50); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px + 34, py + 50); ctx.lineTo(px + 46, py + 34); ctx.lineTo(px + 56, py + 50); ctx.fill();
}

export function terrainName(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '';
  return TERRAIN[map.rows[y][x]]?.name || '';
}
