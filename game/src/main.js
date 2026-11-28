// FLIPSTEAD's shell: the run state machine, the two-way gravity rule, mining and building, the
// camera, input and the frame loop. Open it with a shot name (?shot=play) to stage a still.
import {
  AIR,
  BLOCKS,
  CANOPY,
  DEEPSTONE,
  DIG_INTERVAL,
  HOTBAR,
  LOAM,
  MELT,
  MINE_SCORE,
  PHYS,
  PLACE_INTERVAL,
  PLACE_SCORE,
  REACH,
  SHALE,
  SHARD,
  SHARD_SCORE,
  SHARDS_TO_WIN,
  SKYLOAM,
  START_LIVES,
  START_STOCK,
  TILE,
  TRUNK,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { World } from './world.js';
import { Player, stepBody } from './player.js';
import { Sfx } from './audio.js';
import { buildTextures, drawScene } from './render.js';
import { drawFlashes, drawGameOver, drawHud, drawPause, drawTitle, drawWin } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
buildTextures();

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : 7;

export class Game {
  constructor() {
    this.canvas = canvas;
    this.ctx = ctx;
    this.view = { w: 1280, h: 720 };
    this.dpr = 1;
    this.seed = seed;
    this.sfx = new Sfx();
    this.time = 0;
    this.mode = 'title';
    this.camera = { x: 0, y: 0, zoom: 0.46, shake: 0 };
    this.particles = [];
    this.message = '';
    this.messageTimer = 0;
    this.mouse = { x: 0, y: 0 };
    this.keys = new Set();
    this.mineHeld = false;
    this.placeHeld = false;
    this.mineTimer = 0;
    this.placeTimer = 0;
    this.jumpQueued = false;
    this.flipQueued = false;
    this.flipLock = 0;
    this.gravityFlash = 0;
    this.hurtFlash = 0;
    this.shardFlash = 0;
    this.deathReason = 'void';
    this.shotCamera = null;
    this.startRun(seed);
    this.bind();
    this.resize();
    this.mode = 'title';
    this.snapCamera();
  }

  startRun(runSeed = this.seed) {
    this.world = new World(runSeed);
    this.player = new Player();
    this.player.reset(this.world);
    this.counts = { ...START_STOCK };
    this.slot = 0;
    this.shards = 0;
    this.lives = START_LIVES;
    this.mined = 0;
    this.placed = 0;
    this.runTime = 0;
    this.particles = [];
    this.message = '';
    this.messageTimer = 0;
    this.mineHeld = false;
    this.placeHeld = false;
    this.mineTimer = 0;
    this.placeTimer = 0;
    this.gravityFlash = 0;
    this.hurtFlash = 0;
    this.shardFlash = 0;
    this.camera.zoom = this.mode === 'play' ? 1 : 0.46;
    this.camera.shake = 0;
  }

  get score() {
    return this.shards * SHARD_SCORE + this.mined * MINE_SCORE + this.placed * PLACE_SCORE;
  }

  isDown(...names) {
    return names.some((name) => this.keys.has(name));
  }

  notice(message) {
    this.message = message;
    this.messageTimer = 2.8;
  }

  cursorTile() {
    const zoom = this.camera.zoom;
    return {
      x: Math.floor((this.camera.x + this.mouse.x / zoom) / TILE),
      y: Math.floor((this.camera.y + this.mouse.y / zoom) / TILE),
    };
  }

  inReach(tx, ty) {
    const cx = tx * TILE + TILE / 2;
    const cy = ty * TILE + TILE / 2;
    return Math.hypot(cx - this.player.cx, cy - this.player.cy) <= REACH * TILE;
  }

  digAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return false;
    const id = this.world.get(tx, ty);
    if (id === AIR) return false;
    if (!this.inReach(tx, ty)) return false;
    if (id === DEEPSTONE) {
      this.notice('deepstone holds · dig around it');
      return false;
    }
    this.world.set(tx, ty, AIR);
    this.counts[id] = (this.counts[id] || 0) + 1;
    this.mined += 1;
    this.spawnBreak(tx, ty, id);
    if (id === SHARD) {
      this.shards += 1;
      this.shardFlash = 1;
      this.camera.shake = 9;
      this.sfx.shard();
      this.spawnShards(tx, ty);
      this.notice(this.shards >= SHARDS_TO_WIN ? 'the sixth sun shard!' : `sun shard ${this.shards} of ${SHARDS_TO_WIN}`);
      if (this.shards >= SHARDS_TO_WIN) {
        this.mode = 'win';
        this.sfx.win();
      }
    } else {
      this.sfx.dig();
    }
    return true;
  }

  placeAt(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return false;
    if (this.world.get(tx, ty) !== AIR) return false;
    if (!this.inReach(tx, ty)) return false;
    const id = HOTBAR[this.slot];
    const held = this.counts[id] || 0;
    if (held <= 0) {
      this.notice(`no ${BLOCKS[id].name} left · mine some`);
      return false;
    }
    const holds = this.world.isSolid(tx - 1, ty) || this.world.isSolid(tx + 1, ty) || this.world.isSolid(tx, ty - 1) || this.world.isSolid(tx, ty + 1);
    if (!holds) {
      this.notice('nothing to attach that block to');
      return false;
    }
    const p = this.player;
    const overlapX = tx * TILE + TILE > p.x && tx * TILE < p.x + p.w;
    const overlapY = ty * TILE + TILE > p.y && ty * TILE < p.y + p.h;
    if (overlapX && overlapY) return false;
    this.world.set(tx, ty, id);
    this.counts[id] = held - 1;
    this.placed += 1;
    this.sfx.place();
    for (let i = 0; i < 4; i += 1) {
      this.particles.push({
        x: tx * TILE + Math.random() * TILE,
        y: ty * TILE + Math.random() * TILE,
        vx: (Math.random() - 0.5) * 70,
        vy: -Math.random() * 60,
        grav: 500,
        life: 0.35,
        max: 0.35,
        size: 3,
        color: BLOCKS[id].edge,
      });
    }
    return true;
  }

  doFlip() {
    if (this.mode !== 'play' || this.flipLock > 0) return;
    const p = this.player;
    p.gravity *= -1;
    p.vy = p.gravity * 110;
    p.onGround = false;
    this.flipLock = PHYS.flipCooldown;
    this.gravityFlash = 1;
    this.camera.shake = 11;
    this.sfx.flip();
    for (let i = 0; i < 22; i += 1) {
      const angle = (i / 22) * Math.PI * 2;
      this.particles.push({
        x: p.cx,
        y: p.cy,
        vx: Math.cos(angle) * 210,
        vy: Math.sin(angle) * 210,
        grav: 0,
        life: 0.5,
        max: 0.5,
        size: 3,
        color: i % 2 ? '#9fe4ff' : '#ffe6a8',
      });
    }
    this.notice(p.gravity < 0 ? 'gravity up · fall to the sky slab' : 'gravity down · the lowland pulls you back');
  }

  hurt(reason) {
    if (this.mode !== 'play') return;
    this.lives -= 1;
    this.deathReason = reason;
    this.hurtFlash = 1;
    this.camera.shake = 17;
    this.sfx.hurt();
    for (let i = 0; i < 26; i += 1) {
      this.particles.push({
        x: this.player.cx,
        y: this.player.cy,
        vx: (Math.random() - 0.5) * 280,
        vy: (Math.random() - 0.5) * 280,
        grav: 300,
        life: 0.6,
        max: 0.6,
        size: 4,
        color: reason === 'melt' ? '#ffb15a' : '#ff6a6a',
      });
    }
    if (this.lives <= 0) {
      this.mode = 'dead';
      return;
    }
    this.player.reset(this.world);
    this.flipLock = 0;
    this.notice(reason === 'melt' ? 'the melt burns · one life gone' : 'the void swallows you · one life gone');
    this.snapCamera();
  }

  spawnBreak(tx, ty, id) {
    const def = BLOCKS[id];
    for (let i = 0; i < 11; i += 1) {
      this.particles.push({
        x: tx * TILE + Math.random() * TILE,
        y: ty * TILE + Math.random() * TILE,
        vx: (Math.random() - 0.5) * 170,
        vy: -Math.random() * 190,
        grav: 780,
        life: 0.35 + Math.random() * 0.4,
        max: 0.75,
        size: 2 + Math.random() * 4,
        color: Math.random() < 0.35 ? def.edge : def.base,
      });
    }
  }

  spawnShards(tx, ty) {
    for (let i = 0; i < 26; i += 1) {
      this.particles.push({
        x: tx * TILE + TILE / 2,
        y: ty * TILE + TILE / 2,
        vx: (Math.random() - 0.5) * 260,
        vy: (Math.random() - 0.5) * 260,
        grav: 120,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        size: 3 + Math.random() * 3,
        color: Math.random() < 0.5 ? '#fff3c0' : '#ffce6a',
      });
    }
  }

  touchingMelt() {
    const p = this.player;
    const x0 = Math.floor(p.x / TILE);
    const x1 = Math.floor((p.x + p.w - 1) / TILE);
    const y0 = Math.floor(p.y / TILE);
    const y1 = Math.floor((p.y + p.h - 1) / TILE);
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        if (this.world.get(tx, ty) === MELT) return true;
      }
    }
    return false;
  }

  updateTools(dt) {
    const cursor = this.cursorTile();
    if (this.mineHeld) {
      this.mineTimer -= dt;
      if (this.mineTimer <= 0) {
        this.mineTimer = DIG_INTERVAL;
        this.digAt(cursor.x, cursor.y);
      }
    } else {
      this.mineTimer = 0;
    }
    if (this.placeHeld) {
      this.placeTimer -= dt;
      if (this.placeTimer <= 0) {
        this.placeTimer = PLACE_INTERVAL;
        this.placeAt(cursor.x, cursor.y);
      }
    } else {
      this.placeTimer = 0;
    }
  }

  updatePlay(dt) {
    const p = this.player;
    this.flipLock = Math.max(0, this.flipLock - dt);
    if (this.flipQueued) {
      this.flipQueued = false;
      this.doFlip();
    }
    const input = {
      left: this.isDown('a', 'arrowleft'),
      right: this.isDown('d', 'arrowright'),
      jump: this.jumpQueued,
    };
    this.jumpQueued = false;
    stepBody(p, this.world, input, dt);
    p.x = Math.max(0, Math.min(WORLD_W * TILE - p.w, p.x));
    if (p.y > WORLD_H * TILE + 260 || p.y < -340) this.hurt('void');
    else if (this.touchingMelt()) this.hurt('melt');
    this.updateTools(dt);
  }

  cameraTarget() {
    const { w, h } = this.view;
    if (this.shotCamera) return this.shotCamera;
    if (this.mode === 'title') {
      const zoom = 0.46;
      const midY = ((this.world.skyBottom[60] + this.world.lowTop[60]) / 2) * TILE;
      return {
        zoom,
        x: (WORLD_W * TILE) / 2 - w / (2 * zoom),
        y: midY - h / (2 * zoom) + 40,
      };
    }
    const zoom = 1;
    const p = this.player;
    const bias = p.gravity < 0 ? -46 : 30;
    const x = Math.max(0, Math.min(WORLD_W * TILE - w / zoom, p.cx - w / (2 * zoom)));
    const y = Math.max(-320, Math.min(WORLD_H * TILE - h / zoom, p.cy - h / (2 * zoom) + bias));
    return { zoom, x, y };
  }

  updateCamera(dt, snap = false) {
    const target = this.cameraTarget();
    const k = snap ? 1 : 1 - Math.exp(-dt * 5.5);
    this.camera.zoom += (target.zoom - this.camera.zoom) * k;
    this.camera.x += (target.x - this.camera.x) * k;
    this.camera.y += (target.y - this.camera.y) * k;
    this.camera.shake = snap ? 0 : this.camera.shake * Math.exp(-dt * 6);
    if (this.camera.shake < 0.2) this.camera.shake = 0;
  }

  snapCamera() {
    this.updateCamera(0, true);
  }

  tick(dt) {
    this.time += dt;
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.grav * dt;
      p.vx *= 0.99;
    }
    if (this.particles.length && this.particles[0].life <= 0) {
      this.particles = this.particles.filter((p) => p.life > 0);
    }
    if (this.mode === 'play') {
      this.runTime += dt;
      this.updatePlay(dt);
    } else if (this.mode === 'title') {
      this.player.walk += dt * 0.5;
    }
    this.messageTimer = Math.max(0, this.messageTimer - dt);
    this.gravityFlash = Math.max(0, this.gravityFlash - dt * 2.2);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 1.5);
    this.shardFlash = Math.max(0, this.shardFlash - dt * 1.7);
    this.updateCamera(dt);
  }

  render() {
    const { ctx: c, view } = this;
    const dpr = this.dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, view.w, view.h);
    drawScene(c, this);
    drawFlashes(c, this);
    if (this.mode === 'title') {
      drawTitle(c, this);
      return;
    }
    drawHud(c, this);
    if (this.mode === 'pause') drawPause(c, this);
    if (this.mode === 'dead') drawGameOver(c, this);
    if (this.mode === 'win') drawWin(c, this);
  }

  begin() {
    this.startRun(this.seed);
    this.mode = 'play';
    this.camera.zoom = 1;
    this.snapCamera();
    this.sfx.unlock();
    this.sfx.place();
    this.notice('six sun shards · three in the lowland, three in the slab');
  }

  restart() {
    this.startRun(this.seed);
    this.mode = 'play';
    this.camera.zoom = 1;
    this.snapCamera();
  }

  resize() {
    const w = Math.max(480, Math.floor(window.innerWidth));
    const h = Math.max(320, Math.floor(window.innerHeight));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.view = { w, h };
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.imageSmoothingEnabled = false;
    this.snapCamera();
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      const key = event.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
      this.keys.add(key);
      if (event.repeat) return;
      this.sfx.unlock();
      switch (key) {
        case 'enter':
          if (this.mode === 'title') this.begin();
          else if (this.mode === 'dead' || this.mode === 'win') this.restart();
          break;
        case ' ':
        case 'w':
        case 'arrowup':
          if (this.mode === 'play') this.jumpQueued = true;
          break;
        case 'f':
          if (this.mode === 'play') this.flipQueued = true;
          break;
        case 'p':
        case 'escape':
          if (this.mode === 'play') this.mode = 'pause';
          else if (this.mode === 'pause') this.mode = 'play';
          break;
        case 'm':
          this.sfx.muted = !this.sfx.muted;
          this.notice(this.sfx.muted ? 'sound off' : 'sound on');
          break;
        case 'r':
          if (this.mode !== 'title') this.restart();
          break;
        case '1':
        case '2':
        case '3':
        case '4':
        case '5':
          this.slot = Number(key) - 1;
          break;
        default:
          break;
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mineHeld = false;
      this.placeHeld = false;
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    this.canvas.addEventListener('mousedown', (event) => {
      event.preventDefault();
      this.sfx.unlock();
      if (this.mode === 'title') {
        this.begin();
        return;
      }
      if (this.mode !== 'play') return;
      if (event.button === 0) {
        this.mineHeld = true;
        this.mineTimer = 0;
      } else if (event.button === 2) {
        this.placeHeld = true;
        this.placeTimer = 0;
      }
    });
    window.addEventListener('mouseup', (event) => {
      if (event.button === 0) this.mineHeld = false;
      if (event.button === 2) this.placeHeld = false;
    });
    window.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this.mouse.x = (event.clientX - rect.left) * (this.view.w / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (this.view.h / rect.height);
    });
    window.addEventListener('wheel', (event) => {
      if (this.mode !== 'play') return;
      const step = event.deltaY > 0 ? 1 : -1;
      this.slot = (this.slot + step + HOTBAR.length) % HOTBAR.length;
    });
    window.addEventListener('resize', () => this.resize());
  }
}

const game = new Game();
const shot = params.get('shot');
if (shot) stageShot(shot, game);
window.FLIPSTEAD = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.tick(dt);
  game.render();
  if (!game.ready) {
    game.ready = true;
    window.__ready = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
