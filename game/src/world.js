// The world is one tile grid holding two islands that face each other: a warm lowland under a
// hanging sky slab whose trees grow downward. Both are solid from both sides, so a body that falls
// upward lands on the slab's underside and builds there just as well.
import {
  AIR,
  BLOCKS,
  CANOPY,
  DEEPSTONE,
  EMBER,
  LOAM,
  MELT,
  PLAYER_H,
  SHALE,
  SHARD,
  SKYLOAM,
  SOD,
  TILE,
  TRUNK,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { makeNoise, mulberry32 } from './random.js';

export class World {
  constructor(seed) {
    this.seed = seed;
    this.tiles = new Uint8Array(WORLD_W * WORLD_H);
    this.lowTop = new Uint8Array(WORLD_W);
    this.skyBottom = new Uint8Array(WORLD_W);
    this.shards = [];
    this.spawn = { x: 0, y: 0 };
    this.generate(seed);
  }

  get(x, y) {
    if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) return AIR;
    return this.tiles[y * WORLD_W + x];
  }

  set(x, y, id) {
    if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) return;
    this.tiles[y * WORLD_W + x] = id;
  }

  isSolid(x, y) {
    return BLOCKS[this.get(x, y)].solid === true;
  }

  surfaceAt(x) {
    return this.lowTop[Math.max(0, Math.min(WORLD_W - 1, Math.round(x)))];
  }

  ceilingAt(x) {
    return this.skyBottom[Math.max(0, Math.min(WORLD_W - 1, Math.round(x)))];
  }

  generate(seed) {
    const rand = mulberry32(seed);
    const lowHills = makeNoise(rand);
    const skyWaves = makeNoise(rand);
    const caps = makeNoise(rand);

    for (let x = 0; x < WORLD_W; x += 1) {
      this.lowTop[x] = Math.round(52 + (lowHills(x * 0.075) - 0.5) * 7);
      this.skyBottom[x] = Math.round(30 + (skyWaves(x * 0.062) - 0.5) * 5);
    }

    // Lowland: sod over loam over shale, sealed in deepstone at the base.
    for (let x = 6; x <= WORLD_W - 7; x += 1) {
      const top = this.lowTop[x];
      for (let y = top; y < WORLD_H; y += 1) {
        let id = SHALE;
        if (y === top) id = SOD;
        else if (y <= top + 3) id = LOAM;
        if (y >= WORLD_H - 2) id = DEEPSTONE;
        this.set(x, y, id);
      }
    }

    // A chasm splits the lowland down to a melt pool.
    for (let x = 56; x <= 66; x += 1) {
      const lip = Math.max(6, this.lowTop[x] - 2);
      for (let y = lip; y < WORLD_H; y += 1) this.set(x, y, y >= WORLD_H - 5 ? MELT : AIR);
      this.lowTop[x] = lip;
    }

    // Sky slab: a hanging ceiling with a sealed crown, sky loam along its lower face.
    for (let x = 10; x <= WORLD_W - 11; x += 1) {
      const bottom = this.skyBottom[x];
      const top = Math.max(1, Math.round(4 + caps(x * 0.09) * 2));
      for (let y = 0; y <= bottom; y += 1) {
        let id = SHALE;
        if (y <= top) id = DEEPSTONE;
        else if (y === bottom) id = SKYLOAM;
        else if (y >= bottom - 3) id = LOAM;
        this.set(x, y, id);
      }
    }

    // Ember veins through both islands.
    for (let i = 0; i < 50; i += 1) {
      const cx = 8 + Math.floor(rand() * (WORLD_W - 16));
      const cy = 58 + Math.floor(rand() * 26);
      for (let k = 0; k < 5; k += 1) {
        const x = cx + Math.floor(rand() * 3) - 1;
        const y = cy + Math.floor(rand() * 3) - 1;
        if (this.get(x, y) === SHALE) this.set(x, y, EMBER);
      }
    }
    for (let i = 0; i < 22; i += 1) {
      const x = 14 + Math.floor(rand() * (WORLD_W - 28));
      const y = 8 + Math.floor(rand() * 16);
      if (this.get(x, y) === SHALE) this.set(x, y, EMBER);
    }

    // Lowland trees reach up; sky trees hang down from the slab's face.
    for (let x = 12; x < WORLD_W - 12; x += 7 + Math.floor(rand() * 4)) {
      if (x > 53 && x < 70) continue;
      const top = this.lowTop[x];
      const height = 3 + Math.floor(rand() * 3);
      for (let y = 1; y <= height; y += 1) this.set(x, top - y, TRUNK);
      const crown = top - height;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = -2; dy <= 1; dy += 1) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue;
          if (this.get(x + dx, crown + dy) === AIR) this.set(x + dx, crown + dy, CANOPY);
        }
      }
    }
    for (let x = 15; x < WORLD_W - 15; x += 9 + Math.floor(rand() * 5)) {
      const face = this.skyBottom[x];
      const height = 3 + Math.floor(rand() * 3);
      for (let y = 1; y <= height; y += 1) {
        if (this.get(x, face + y) === AIR) this.set(x, face + y, TRUNK);
      }
      const crown = face + height;
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dy = -1; dy <= 2; dy += 1) {
          if (Math.abs(dx) + Math.abs(dy) > 3) continue;
          if (this.get(x + dx, crown + dy) === AIR) this.set(x + dx, crown + dy, CANOPY);
        }
      }
    }

    // A clearing at the spawn so the explorer starts on open ground, never inside a tree.
    for (let x = 17; x <= 25; x += 1) {
      for (let y = this.lowTop[x] - 1; y >= this.lowTop[x] - 8; y -= 1) {
        const id = this.get(x, y);
        if (id === TRUNK || id === CANOPY) this.set(x, y, AIR);
      }
    }

    // Six sun shards: three buried in the lowland, three set into the sky slab's belly.
    const lowSpots = [
      [22, 9],
      [44, 15],
      [92, 11],
    ];
    const skySpots = [
      [28, 3],
      [62, 4],
      [96, 3],
    ];
    for (const [x, depth] of lowSpots) {
      const y = Math.min(WORLD_H - 4, this.lowTop[x] + depth);
      this.set(x, y, SHARD);
      this.shards.push({ x, y });
    }
    for (const [x, up] of skySpots) {
      const y = Math.max(3, this.skyBottom[x] - up);
      this.set(x, y, SHARD);
      this.shards.push({ x, y });
    }

    this.spawn = { x: 20 * TILE + 5, y: this.lowTop[20] * TILE - PLAYER_H - 2 };
  }
}
