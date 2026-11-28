// FLIPSTEAD's rulebook in numbers: the tile grid, the block table and palette, the body physics,
// and the run's goal. Everything a tuning change touches lives here.

export const TILE = 32;
export const WORLD_W = 120;
export const WORLD_H = 90;
export const PLAYER_W = 22;
export const PLAYER_H = 38;

export const AIR = 0;
export const SOD = 1;
export const LOAM = 2;
export const SHALE = 3;
export const TRUNK = 4;
export const CANOPY = 5;
export const EMBER = 6;
export const SHARD = 7;
export const MELT = 8;
export const DEEPSTONE = 9;
export const SKYLOAM = 10;

export const BLOCKS = [
  { name: 'air', solid: false, base: '#000000', edge: '#000000', style: 'none' },
  { name: 'sod', solid: true, base: '#469a6b', edge: '#7fdd9c', style: 'turf' },
  { name: 'loam', solid: true, base: '#8c5b3d', edge: '#b67c53', style: 'soil' },
  { name: 'shale', solid: true, base: '#5c6383', edge: '#8790b1', style: 'block' },
  { name: 'trunk', solid: true, base: '#6d3c35', edge: '#9a584b', style: 'grain' },
  { name: 'canopy', solid: true, base: '#2e7f75', edge: '#52b6a3', style: 'dapple' },
  { name: 'ember ore', solid: true, base: '#6f5f4a', edge: '#f2a63d', style: 'ore' },
  { name: 'sun shard', solid: true, base: '#e8c15e', edge: '#fff4b8', style: 'crystal' },
  { name: 'melt', solid: false, base: '#e2692f', edge: '#ffb85c', style: 'melt' },
  { name: 'deepstone', solid: true, base: '#292838', edge: '#43425c', style: 'block' },
  { name: 'sky loam', solid: true, base: '#4f9b6a', edge: '#8ce0a4', style: 'turf' },
];

export const PHYS = {
  gravity: 1500,
  move: 218,
  jump: 468,
  maxFall: 980,
  groundAccel: 2600,
  airAccel: 1500,
  flipCooldown: 0.32,
};

export const REACH = 6.5;
export const SHARDS_TO_WIN = 6;
export const START_LIVES = 3;
export const HOTBAR = [LOAM, SHALE, TRUNK, CANOPY, SKYLOAM];
export const START_STOCK = { [LOAM]: 8, [SHALE]: 6 };
export const SHARD_SCORE = 250;
export const MINE_SCORE = 5;
export const PLACE_SCORE = 2;
export const DIG_INTERVAL = 0.14;
export const PLACE_INTERVAL = 0.16;
