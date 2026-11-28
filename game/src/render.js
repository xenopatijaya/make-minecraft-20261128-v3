// All of FLIPSTEAD's art is drawn from code: block textures are generated once into small pixel
// canvases, the sky is a painted gradient with a low sun, and the explorer is a few shapes. No
// image file, no font file, nothing loaded from anywhere.
import { BLOCKS, MELT, SHARD, TILE, WORLD_H, WORLD_W } from './config.js';
import { mulberry32 } from './random.js';

export let textures = [];

const TEX_SIZE = 16;

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * k)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * k)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * k)));
  return `rgb(${r},${g},${b})`;
}

function hashRandom(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeTile(id) {
  const def = BLOCKS[id];
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const g = canvas.getContext('2d');
  const rnd = hashRandom(104729 + id * 7919);
  g.fillStyle = def.base;
  g.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  for (let y = 0; y < TEX_SIZE; y += 1) {
    for (let x = 0; x < TEX_SIZE; x += 1) {
      const n = rnd();
      if (n < 0.36) {
        g.fillStyle = shade(def.base, n < 0.18 ? 0.86 : 1.13);
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  if (def.style === 'turf') {
    g.fillStyle = def.edge;
    g.fillRect(0, 0, TEX_SIZE, 4);
    for (let x = 0; x < TEX_SIZE; x += 1) {
      if (rnd() < 0.45) g.fillRect(x, 4, 1, 1 + Math.floor(rnd() * 2));
    }
    g.fillStyle = shade(def.edge, 0.82);
    for (let x = 0; x < TEX_SIZE; x += 3) g.fillRect(x, 0, 1, 3);
  } else if (def.style === 'block') {
    g.fillStyle = def.edge;
    g.fillRect(0, 0, TEX_SIZE, 1);
    g.fillRect(0, 0, 1, TEX_SIZE);
    g.fillStyle = shade(def.base, 0.72);
    g.fillRect(0, TEX_SIZE - 1, TEX_SIZE, 1);
    g.fillRect(TEX_SIZE - 1, 0, 1, TEX_SIZE);
    for (let i = 0; i < 5; i += 1) {
      g.fillStyle = shade(def.base, 0.9);
      g.fillRect(Math.floor(rnd() * 12) + 2, Math.floor(rnd() * 12) + 2, 2, 1);
    }
  } else if (def.style === 'grain') {
    for (let x = 1; x < TEX_SIZE; x += 4) {
      g.fillStyle = shade(def.base, 0.85);
      g.fillRect(x, 0, 1, TEX_SIZE);
      g.fillStyle = def.edge;
      g.fillRect(x + 1, Math.floor(rnd() * 10), 1, 3 + Math.floor(rnd() * 4));
    }
  } else if (def.style === 'soil') {
    for (let i = 0; i < 11; i += 1) {
      g.fillStyle = i % 3 === 0 ? def.edge : shade(def.base, 0.8);
      const x = Math.floor(rnd() * 13);
      const y = Math.floor(rnd() * 13);
      g.fillRect(x, y, 2 + Math.floor(rnd() * 3), 1 + Math.floor(rnd() * 2));
    }
  } else if (def.style === 'dapple') {
    for (let i = 0; i < 9; i += 1) {
      g.fillStyle = i % 2 === 0 ? def.edge : shade(def.base, 0.78);
      const x = Math.floor(rnd() * 14);
      const y = Math.floor(rnd() * 14);
      g.fillRect(x, y, 2 + Math.floor(rnd() * 3), 2);
    }
  } else if (def.style === 'ore') {
    for (let i = 0; i < 3; i += 1) {
      const x = Math.floor(rnd() * 11) + 2;
      const y = Math.floor(rnd() * 11) + 2;
      g.fillStyle = def.edge;
      g.fillRect(x, y, 3, 2);
      g.fillStyle = shade(def.edge, 1.25);
      g.fillRect(x, y, 1, 1);
    }
  } else if (def.style === 'crystal') {
    g.fillStyle = shade(def.base, 0.7);
    g.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    g.fillStyle = def.edge;
    g.beginPath();
    g.moveTo(8, 1);
    g.lineTo(14, 8);
    g.lineTo(8, 15);
    g.lineTo(2, 8);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(7, 3, 2, 4);
    g.fillRect(5, 8, 2, 2);
  } else if (def.style === 'melt') {
    g.fillStyle = def.base;
    g.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    for (let y = 0; y < TEX_SIZE; y += 3) {
      g.fillStyle = y % 6 === 0 ? def.edge : shade(def.base, 1.18);
      g.fillRect(0, y, TEX_SIZE, 1);
      g.fillRect(Math.floor(rnd() * 10), y + 1, 4, 1);
    }
  }
  return canvas;
}

export function buildTextures() {
  textures = BLOCKS.map((def, id) => (id === 0 ? null : makeTile(id)));
  return textures;
}

const STARS = (() => {
  const rand = mulberry32(4242);
  const list = [];
  for (let i = 0; i < 90; i += 1) list.push({ x: rand(), y: rand() * 0.55, r: 0.6 + rand() * 1.6, p: rand() * 6.28 });
  return list;
})();

const CLOUDS = (() => {
  const rand = mulberry32(99);
  const list = [];
  for (let i = 0; i < 7; i += 1) list.push({ x: rand(), y: 0.1 + rand() * 0.5, w: 0.12 + rand() * 0.22, s: 0.3 + rand() * 0.5 });
  return list;
})();

export function drawSky(ctx, game) {
  const { w, h } = game.view;
  const camX = game.camera.x;
  const camY = game.camera.y;
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#101533');
  grad.addColorStop(0.34, '#2b2a55');
  grad.addColorStop(0.6, '#6b4870');
  grad.addColorStop(0.82, '#c4765f');
  grad.addColorStop(1, '#f2b076');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  for (const star of STARS) {
    const sx = (star.x * w - camX * 0.02 + w) % w;
    const sy = star.y * h - camY * 0.01;
    if (sy > h * 0.6) continue;
    const tw = 0.35 + 0.35 * Math.sin(game.time * 1.6 + star.p);
    ctx.fillStyle = `rgba(226,232,255,${tw * 0.8})`;
    ctx.fillRect(sx, sy, star.r, star.r);
  }

  const sunX = w * 0.66 - camX * 0.04;
  const sunY = h * 0.52 - camY * 0.05;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 300);
  glow.addColorStop(0, 'rgba(255,231,176,0.95)');
  glow.addColorStop(0.28, 'rgba(255,186,112,0.32)');
  glow.addColorStop(1, 'rgba(255,150,92,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 300, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe8bc';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();

  for (const cloud of CLOUDS) {
    const drift = (game.time * cloud.s + cloud.x * 3) % 3;
    const cx = ((cloud.x + drift * 0.32) % 1.2 - 0.1) * w - camX * 0.05;
    const cy = cloud.y * h - camY * 0.04;
    ctx.fillStyle = 'rgba(36,30,58,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cloud.w * w * 0.6, cloud.w * w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Far ridges: a still silhouette that gives the sky depth behind both islands.
  ctx.fillStyle = 'rgba(30,25,50,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 32) {
    const y = h * 0.78 - Math.sin((x + camX * 0.06) * 0.004) * 26 - Math.sin((x + camX * 0.06) * 0.011) * 12;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

function drawTiles(ctx, game) {
  const { camera, world, view } = game;
  const z = camera.zoom;
  const left = Math.max(0, Math.floor(camera.x / TILE) - 1);
  const right = Math.min(WORLD_W - 1, Math.ceil((camera.x + view.w / z) / TILE) + 1);
  const top = Math.max(0, Math.floor(camera.y / TILE) - 1);
  const bottom = Math.min(WORLD_H - 1, Math.ceil((camera.y + view.h / z) / TILE) + 1);
  ctx.imageSmoothingEnabled = false;
  for (let ty = top; ty <= bottom; ty += 1) {
    for (let tx = left; tx <= right; tx += 1) {
      const id = world.get(tx, ty);
      if (id === 0) continue;
      const px = tx * TILE;
      const py = ty * TILE;
      ctx.drawImage(textures[id], px, py, TILE, TILE);
      if (id === MELT) {
        const wave = 0.14 + 0.1 * Math.sin(game.time * 3 + tx * 0.8 + ty * 0.4);
        ctx.fillStyle = `rgba(255,196,104,${wave})`;
        ctx.fillRect(px, py, TILE, TILE);
      }
    }
  }
}

function drawShardGlow(ctx, game) {
  const { world, camera, view } = game;
  const z = camera.zoom;
  for (const shard of world.shards) {
    if (world.get(shard.x, shard.y) !== SHARD) continue;
    const cx = shard.x * TILE + TILE / 2;
    const cy = shard.y * TILE + TILE / 2;
    if (cx < camera.x - TILE * 4 || cx > camera.x + view.w / z + TILE * 4) continue;
    if (cy < camera.y - TILE * 4 || cy > camera.y + view.h / z + TILE * 4) continue;
    const pulse = 0.62 + 0.38 * Math.sin(game.time * 2.6 + shard.x * 0.7);
    const radius = 26 + 10 * pulse;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius + 44);
    glow.addColorStop(0, `rgba(255,236,168,${0.55 * pulse + 0.2})`);
    glow.addColorStop(0.5, `rgba(255,196,96,${0.22 * pulse})`);
    glow.addColorStop(1, 'rgba(255,180,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 44, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawExplorer(ctx, game) {
  const p = game.player;
  const bob = p.onGround ? Math.sin(p.walk * 6) * 1.2 : 0;
  ctx.save();
  ctx.translate(p.x + p.w / 2, p.y + p.h / 2 + bob);
  ctx.scale(1, p.gravity);

  // Lantern light pooling around the explorer.
  const light = ctx.createRadialGradient(12, 2, 2, 12, 2, 90);
  light.addColorStop(0, 'rgba(255,214,140,0.4)');
  light.addColorStop(1, 'rgba(255,198,110,0)');
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.arc(12, 2, 90, 0, Math.PI * 2);
  ctx.fill();

  // Backpack.
  ctx.fillStyle = '#4c3a2f';
  ctx.fillRect(-13, -7, 6, 15);
  // Legs.
  const stride = p.onGround ? Math.sin(p.walk * 9) * 3 : 1;
  ctx.fillStyle = '#26364a';
  ctx.fillRect(-8, 11 + stride * 0.4, 7, 8);
  ctx.fillRect(1, 11 - stride * 0.4, 7, 8);
  // Torso.
  ctx.fillStyle = '#2f6f8f';
  ctx.fillRect(-10, -7, 20, 20);
  ctx.fillStyle = '#3d88a8';
  ctx.fillRect(-10, -7, 20, 5);
  // Scarf.
  ctx.fillStyle = '#e8b64a';
  ctx.fillRect(-10, -8, 20, 5);
  ctx.fillRect(-12, -6, 5, 3);
  // Head and hood.
  ctx.fillStyle = '#e3d3b8';
  ctx.fillRect(-8, -19, 16, 12);
  ctx.fillStyle = '#d95f3c';
  ctx.fillRect(-9, -21, 18, 6);
  ctx.fillRect(-9, -16, 4, 9);
  ctx.fillStyle = '#1b1a26';
  ctx.fillRect(p.face > 0 ? 1 : -6, -14, 5, 3);
  // Belt.
  ctx.fillStyle = '#1f2a38';
  ctx.fillRect(-10, 8, 20, 4);
  // Lantern.
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(10, -2, 5, 6);
  ctx.fillStyle = '#ffeec2';
  ctx.fillRect(11, 0, 3, 3);
  ctx.restore();
}

export function drawParticles(ctx, game) {
  for (const p of game.particles) {
    const a = Math.max(0, Math.min(1, p.life / p.max));
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawCursor(ctx, game) {
  if (game.mode !== 'play') return;
  const cursor = game.cursorTile();
  const reach = game.inReach(cursor.x, cursor.y);
  const px = cursor.x * TILE;
  const py = cursor.y * TILE;
  ctx.lineWidth = 2;
  ctx.strokeStyle = reach ? 'rgba(255,244,204,0.85)' : 'rgba(255,140,110,0.55)';
  ctx.strokeRect(px + 1, py + 1, TILE - 2, TILE - 2);
  if (game.mineHeld && reach) {
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(px, py, TILE, TILE);
  }
}

export function drawScene(ctx, game) {
  const { w, h } = game.view;
  drawSky(ctx, game);
  const shakeX = (Math.random() - 0.5) * game.camera.shake;
  const shakeY = (Math.random() - 0.5) * game.camera.shake;
  ctx.save();
  ctx.scale(game.camera.zoom, game.camera.zoom);
  ctx.translate(-Math.round(game.camera.x) + shakeX, -Math.round(game.camera.y) + shakeY);
  drawTiles(ctx, game);
  drawShardGlow(ctx, game);
  drawParticles(ctx, game);
  drawExplorer(ctx, game);
  drawCursor(ctx, game);
  ctx.restore();

  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(6,6,18,0.55)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
}
