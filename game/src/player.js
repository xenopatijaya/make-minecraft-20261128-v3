// The explorer's body: a plain tile collision box whose gravity direction is a sign, so the same
// walk, jump and landing code runs whether the world pulls it down or up.
import { PHYS, TILE } from './config.js';

export class Player {
  constructor() {
    this.w = 22;
    this.h = 38;
    this.reset(null);
  }

  reset(world) {
    this.x = world ? world.spawn.x : 0;
    this.y = world ? world.spawn.y : 0;
    this.vx = 0;
    this.vy = 0;
    this.gravity = 1;
    this.onGround = false;
    this.face = 1;
    this.walk = 0;
    this.flipLock = 0;
    this.flash = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }
}

export function boxHits(world, x, y, w, h) {
  const x0 = Math.floor(x / TILE);
  const x1 = Math.floor((x + w - 1) / TILE);
  const y0 = Math.floor(y / TILE);
  const y1 = Math.floor((y + h - 1) / TILE);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

export function stepBody(p, world, input, dt) {
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const accel = (p.onGround ? PHYS.groundAccel : PHYS.airAccel) * dt;
  const target = dir * PHYS.move;
  p.vx += Math.max(-accel, Math.min(accel, target - p.vx));
  if (dir !== 0) p.face = dir;
  else if (p.onGround) p.vx += Math.max(-accel, Math.min(accel, -p.vx));

  if (input.jump && p.onGround) {
    p.vy = -p.gravity * PHYS.jump;
    p.onGround = false;
  }

  p.vy += PHYS.gravity * p.gravity * dt;
  p.vy = Math.max(-PHYS.maxFall, Math.min(PHYS.maxFall, p.vy));
  p.onGround = false;
  p.walk += Math.abs(p.vx) * dt * 0.12;
  moveBody(p, world, dt);
}

function moveBody(p, world, dt) {
  const dxTotal = p.vx * dt;
  const dyTotal = p.vy * dt;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dxTotal), Math.abs(dyTotal)) / 5));
  const sdt = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    const dx = p.vx * sdt;
    if (dx !== 0) {
      p.x += dx;
      if (boxHits(world, p.x, p.y, p.w, p.h)) {
        p.x -= dx;
        if (dx > 0) p.x = Math.floor((p.x + p.w) / TILE) * TILE - p.w - 0.01;
        else p.x = (Math.floor(p.x / TILE) + 1) * TILE + 0.01;
        p.vx = 0;
      }
    }
    const dy = p.vy * sdt;
    if (dy !== 0) {
      p.y += dy;
      if (boxHits(world, p.x, p.y, p.w, p.h)) {
        p.y -= dy;
        if (dy > 0) p.y = Math.floor((p.y + p.h) / TILE) * TILE - p.h - 0.01;
        else p.y = (Math.floor(p.y / TILE) + 1) * TILE + 0.01;
        if (Math.sign(dy) === Math.sign(p.gravity)) p.onGround = true;
        p.vy = 0;
      }
    }
  }
}
