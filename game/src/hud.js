// The screen layer: run HUD, title card, pause, defeat and win screens. Big shapes and big type,
// so the frame still reads when it is shrunk into a thumbnail.
import { HOTBAR, SHARDS_TO_WIN, BLOCKS } from './config.js';
import { textures } from './render.js';

const INK = '#f7efdb';
const DIM = 'rgba(247,239,219,0.62)';
const GOLD = '#ffce6a';
const TEAL = '#6fe3c2';
const WARN = '#ff8f6b';
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function setFont(ctx, size, weight = 700, family = FONT) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function text(ctx, str, x, y, { size = 16, weight = 700, color = INK, align = 'left', family = FONT } = {}) {
  setFont(ctx, size, weight, family);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function panel(ctx, x, y, w, h, alpha = 0.5, radius = 14) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = `rgba(12,12,28,${alpha})`;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,240,210,0.16)';
  ctx.stroke();
}

function diamond(ctx, cx, cy, r, fill, stroke = 'rgba(20,16,30,0.65)') {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function arrow(ctx, cx, cy, up, color) {
  ctx.beginPath();
  if (up) {
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx + 9, cy + 5);
    ctx.lineTo(cx - 9, cy + 5);
  } else {
    ctx.moveTo(cx, cy + 9);
    ctx.lineTo(cx + 9, cy - 5);
    ctx.lineTo(cx - 9, cy - 5);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function drawHud(ctx, game) {
  const { w, h } = game.view;

  panel(ctx, 20, 18, 252, 78);
  diamond(ctx, 58, 57, 19, GOLD);
  diamond(ctx, 58, 57, 11, '#fff3c0', 'rgba(0,0,0,0)');
  text(ctx, 'SUN SHARDS', 88, 40, { size: 12, color: DIM });
  text(ctx, `${game.shards} / ${SHARDS_TO_WIN}`, 88, 66, { size: 27 });

  panel(ctx, w - 292, 18, 272, 78);
  text(ctx, 'SCORE', w - 272, 40, { size: 12, color: DIM });
  text(ctx, String(game.score).padStart(4, '0'), w - 272, 66, { size: 27 });
  text(ctx, 'LIVES', w - 40, 40, { size: 12, color: DIM, align: 'right' });
  for (let i = 0; i < 3; i += 1) {
    diamond(ctx, w - 142 + i * 32, 64, 11, i < game.lives ? WARN : 'rgba(255,255,255,0.13)');
  }

  const up = game.player.gravity < 0;
  const pillW = 214;
  panel(ctx, (w - pillW) / 2, 18, pillW, 50, 0.55, 25);
  arrow(ctx, w / 2 - 74, 43, up, up ? GOLD : TEAL);
  text(ctx, up ? 'GRAVITY UP' : 'GRAVITY DOWN', w / 2 - 56, 43, { size: 16, color: up ? GOLD : TEAL });

  const minutes = Math.floor(game.runTime / 60);
  const seconds = Math.floor(game.runTime % 60);
  text(ctx, `TIME ${minutes}:${String(seconds).padStart(2, '0')}`, w - 24, 118, { size: 14, color: DIM, align: 'right' });
  text(ctx, `MINED ${game.mined}   PLACED ${game.placed}`, w - 24, 138, { size: 13, color: 'rgba(247,239,219,0.45)', align: 'right' });

  const slotSize = 58;
  const gap = 7;
  const barW = HOTBAR.length * slotSize + (HOTBAR.length - 1) * gap;
  const bx = (w - barW) / 2;
  const by = h - slotSize - 20;
  for (let i = 0; i < HOTBAR.length; i += 1) {
    const x = bx + i * (slotSize + gap);
    const active = i === game.slot;
    panel(ctx, x, by, slotSize, slotSize, active ? 0.72 : 0.44, 12);
    if (active) {
      ctx.beginPath();
      ctx.roundRect(x - 2, by - 2, slotSize + 4, slotSize + 4, 13);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = GOLD;
      ctx.stroke();
    }
    const id = HOTBAR[i];
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(textures[id], x + 13, by + 6, 32, 32);
    const count = game.counts[id] || 0;
    text(ctx, String(count), x + slotSize - 9, by + slotSize - 12, { size: 14, align: 'right', color: count ? INK : WARN });
    text(ctx, String(i + 1), x + 9, by + 12, { size: 12, color: DIM });
  }

  text(ctx, 'WASD / ARROWS move · SPACE jump · LMB mine · RMB place · 1-5 blocks', 24, h - 84, { size: 13, color: 'rgba(247,239,219,0.6)' });
  text(ctx, 'F flips gravity · P pause · M mute · R restart', 24, h - 64, { size: 13, color: 'rgba(247,239,219,0.6)' });
  text(ctx, game.sfx.muted ? 'SOUND OFF' : 'SOUND ON', w - 24, h - 26, { size: 12, color: 'rgba(247,239,219,0.35)', align: 'right' });

  if (game.messageTimer > 0) {
    const alpha = Math.min(1, game.messageTimer);
    ctx.globalAlpha = alpha;
    panel(ctx, (w - 420) / 2, 96, 420, 46, 0.6, 22);
    text(ctx, game.message, w / 2, 119, { size: 19, align: 'center', color: GOLD });
    ctx.globalAlpha = 1;
  }

  if (game.mineHeld || game.placeHeld) {
    const cursor = game.cursorTile();
    if (!game.inReach(cursor.x, cursor.y)) {
      text(ctx, 'out of reach', w / 2, h - 108, { size: 13, align: 'center', color: WARN });
    }
  }
}

export function drawTitle(ctx, game) {
  const { w, h } = game.view;
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(8,8,20,0.72)');
  shade.addColorStop(0.45, 'rgba(8,8,20,0.18)');
  shade.addColorStop(1, 'rgba(8,8,20,0.78)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.letterSpacing = '10px';
  const size = Math.min(118, w * 0.092);
  setFont(ctx, size, 900);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ty = h * 0.235;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(12,10,26,0.85)';
  ctx.strokeText('FLIPSTEAD', w / 2 + 5, ty);
  const grad = ctx.createLinearGradient(0, ty - size / 2, 0, ty + size / 2);
  grad.addColorStop(0, '#fff6d4');
  grad.addColorStop(0.5, GOLD);
  grad.addColorStop(1, '#e07a44');
  ctx.fillStyle = grad;
  ctx.fillText('FLIPSTEAD', w / 2 + 5, ty);
  ctx.restore();

  ctx.save();
  ctx.letterSpacing = '3px';
  text(ctx, 'TWO ISLANDS · ONE GRAVITY SWITCH', w / 2, ty + size * 0.72, { size: 20, color: TEAL, align: 'center' });
  ctx.restore();

  const bw = Math.min(640, w - 80);
  const bx = (w - bw) / 2;
  const by = h * 0.5;
  panel(ctx, bx, by, bw, 150, 0.62, 18);
  const rows = [
    ['DIG & BUILD', 'break blocks, place them back, on either island'],
    ['PRESS F', 'gravity flips and you fall upward to the sky slab'],
    ['GOAL', 'mine all six sun shards sealed in both islands'],
  ];
  rows.forEach(([head, body], i) => {
    const y = by + 30 + i * 40;
    text(ctx, head, bx + 28, y, { size: 15, color: GOLD });
    text(ctx, body, bx + 172, y, { size: 15, color: INK, weight: 400 });
  });

  const pulse = 0.6 + 0.4 * Math.sin(game.time * 3.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO PLAY', w / 2, h * 0.79, { size: 26, align: 'center', color: '#ffffff' });
  ctx.globalAlpha = 1;
  text(ctx, 'WASD move · SPACE jump · F flip · P pause · M mute · R restart', w / 2, h * 0.87, { size: 14, align: 'center', color: DIM });
  text(ctx, '3 lives · 6 sun shards · dig upward or downward, the rules hold either way', w / 2, h * 0.94, { size: 12, align: 'center', color: 'rgba(247,239,219,0.4)' });
}

export function drawPause(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(6,6,16,0.62)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, (w - 420) / 2, h / 2 - 96, 420, 192, 0.72, 20);
  text(ctx, 'PAUSED', w / 2, h / 2 - 44, { size: 44, align: 'center', color: GOLD });
  text(ctx, 'P to resume · M mute · R restart', w / 2, h / 2 + 16, { size: 16, align: 'center', color: INK });
  text(ctx, 'gravity holds while you think', w / 2, h / 2 + 50, { size: 13, align: 'center', color: DIM });
}

export function drawGameOver(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(24,6,12,0.66)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, (w - 560) / 2, h / 2 - 150, 560, 300, 0.78, 22);
  text(ctx, game.deathReason === 'melt' ? 'THE MELT TOOK YOU' : 'THE VOID TOOK YOU', w / 2, h / 2 - 96, { size: 40, align: 'center', color: WARN });
  text(ctx, 'three falls and the run is over', w / 2, h / 2 - 52, { size: 15, align: 'center', color: DIM });
  text(ctx, `SCORE ${game.score}`, w / 2, h / 2 + 6, { size: 34, align: 'center', color: INK });
  text(ctx, `sun shards ${game.shards} / ${SHARDS_TO_WIN}   ·   ${Math.floor(game.runTime / 60)}m ${Math.floor(game.runTime % 60)}s`, w / 2, h / 2 + 50, { size: 16, align: 'center', color: DIM });
  text(ctx, 'PRESS R TO RUN IT BACK', w / 2, h / 2 + 108, { size: 22, align: 'center', color: GOLD });
}

export function drawWin(ctx, game) {
  const { w, h } = game.view;
  ctx.fillStyle = 'rgba(8,14,26,0.6)';
  ctx.fillRect(0, 0, w, h);
  panel(ctx, (w - 620) / 2, h / 2 - 170, 620, 340, 0.8, 24);
  for (let i = 0; i < 6; i += 1) diamond(ctx, w / 2 - 125 + i * 50, h / 2 - 118, 18, GOLD);
  text(ctx, 'SIX SUNS SEALED', w / 2, h / 2 - 58, { size: 46, align: 'center', color: GOLD });
  text(ctx, 'both islands mined from the inside out', w / 2, h / 2 - 14, { size: 15, align: 'center', color: TEAL });
  text(ctx, `SCORE ${game.score}`, w / 2, h / 2 + 42, { size: 34, align: 'center', color: INK });
  text(ctx, `in ${Math.floor(game.runTime / 60)}m ${Math.floor(game.runTime % 60)}s · ${game.mined} blocks mined · ${game.placed} placed`, w / 2, h / 2 + 82, { size: 15, align: 'center', color: DIM });
  text(ctx, 'PRESS R TO RUN IT BACK', w / 2, h / 2 + 132, { size: 22, align: 'center', color: GOLD });
}

export function drawFlashes(ctx, game) {
  const { w, h } = game.view;
  if (game.hurtFlash > 0) {
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.8);
    g.addColorStop(0, 'rgba(255,60,60,0)');
    g.addColorStop(1, `rgba(255,40,40,${0.55 * game.hurtFlash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  if (game.gravityFlash > 0) {
    ctx.fillStyle = `rgba(150,220,255,${0.18 * game.gravityFlash})`;
    ctx.fillRect(0, 0, w, h);
  }
  if (game.shardFlash > 0) {
    ctx.fillStyle = `rgba(255,214,120,${0.22 * game.shardFlash})`;
    ctx.fillRect(0, 0, w, h);
  }
}

export function blockName(id) {
  return BLOCKS[id] ? BLOCKS[id].name : '';
}
