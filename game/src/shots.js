// The staged frames behind ?shot=start|play|flip|goal. Each one sets up a real state of the real
// game — same world generator, same blocks, same HUD — so the four screenshots are renders of the
// game itself, never drawings.
import { AIR, CANOPY, DEEPSTONE, LOAM, SHALE, SHARD, SKYLOAM, TILE, TRUNK } from './config.js';

function wipe(world, x, y) {
  if (world.get(x, y) !== DEEPSTONE) world.set(x, y, AIR);
}

function stock(game) {
  game.counts = { [LOAM]: 12, [SHALE]: 9, [TRUNK]: 4, [CANOPY]: 6, [SKYLOAM]: 5 };
}

function frameCamera(game, zoom, focusX, focusY, heightBias) {
  const { w, h } = game.view;
  game.shotCamera = { zoom, x: focusX - w / (2 * zoom), y: focusY - (h / zoom) * heightBias };
  game.snapCamera();
}

function aimAt(game, tx, ty) {
  game.mouse.x = (tx * TILE + TILE / 2 - game.camera.x) * game.camera.zoom;
  game.mouse.y = (ty * TILE + TILE / 2 - game.camera.y) * game.camera.zoom;
}

export function stageShot(name, game) {
  if (name !== 'play' && name !== 'flip' && name !== 'goal') {
    game.mode = 'title';
    game.shotCamera = null;
    game.camera.zoom = 0.46;
    game.snapCamera();
    return;
  }

  game.mode = 'play';
  game.startRun(game.seed);
  game.mode = 'play';
  const world = game.world;
  const player = game.player;
  stock(game);
  game.mined = 34;
  game.placed = 7;
  game.lives = 3;
  game.shards = 2;

  if (name === 'play') {
    const x = 20;
    player.x = x * TILE + 4;
    player.y = world.lowTop[x] * TILE - player.h - 2;
    const top = world.lowTop[23];
    wipe(world, 21, top);
    wipe(world, 22, top);
    wipe(world, 22, top + 1);
    for (let tx = 23; tx <= 27; tx += 1) {
      wipe(world, tx, top);
      wipe(world, tx, top + 1);
      wipe(world, tx, top + 2);
    }
    wipe(world, 24, top + 3);
    wipe(world, 25, top + 3);
    // A trunk bridge carried over the quarry, and stone stacked on its far lip.
    for (let tx = 22; tx <= 27; tx += 1) world.set(tx, top - 1, TRUNK);
    world.set(28, top - 1, SHALE);
    world.set(28, top - 2, SHALE);
    world.set(29, top - 2, SKYLOAM);
    world.set(21, top - 1, SHALE);
    world.set(21, top - 2, LOAM);
    game.slot = 2;
    game.shards = 2;
    game.lives = 3;
    frameCamera(game, 0.95, 24 * TILE, top * TILE, 0.62);
    aimAt(game, 25, top + 1);
    game.notice('sun shard 2 of 6 · two more sleep under the sky slab');
  }

  if (name === 'flip' || name === 'goal') {
    const px = name === 'goal' ? 61 : 62;
    const face = world.skyBottom[px];
    player.gravity = -1;
    player.x = px * TILE - player.w / 2;
    player.y = (face + 1) * TILE + 1;
    player.onGround = true;
    game.lives = 2;
    game.slot = 4;
    for (let tx = px - 2; tx <= px + 2; tx += 1) wipe(world, tx, world.skyBottom[tx] - 1);

    if (name === 'flip') {
      game.shards = 3;
      // A walkway built onto the underside, hanging out over the drop.
      for (let tx = px + 3; tx <= px + 7; tx += 1) world.set(tx, face + 1, SKYLOAM);
      for (let i = 2; i <= 4; i += 1) world.set(px + 7, face + i, SKYLOAM);
      world.set(px + 6, face + 2, SHALE);
      world.set(px + 4, face + 2, TRUNK);
      world.set(px + 4, face + 3, CANOPY);
      world.set(px - 3, face + 1, TRUNK);
      world.set(px - 3, face + 2, CANOPY);
      world.set(px - 4, face + 3, CANOPY);
      frameCamera(game, 0.72, px * TILE, face * TILE, 0.3);
      aimAt(game, px + 4, face + 2);
      game.notice('gravity up · the slab is your floor now');
    } else {
      game.shards = 5;
      const cav = px + 1;
      const cavFace = world.skyBottom[cav];
      world.set(cav, cavFace - 3, SHALE);
      world.set(cav, cavFace - 2, SHARD);
      wipe(world, cav, cavFace);
      wipe(world, cav, cavFace - 1);
      for (let i = 1; i <= 2; i += 1) world.set(cav + 2, cavFace + i, SKYLOAM);
      world.set(cav + 3, cavFace + 3, SKYLOAM);
      world.set(px - 3, face + 1, TRUNK);
      world.set(px - 3, face + 2, TRUNK);
      world.set(px - 4, face + 3, CANOPY);
      frameCamera(game, 0.8, cav * TILE, cavFace * TILE, 0.32);
      aimAt(game, cav, cavFace - 2);
      game.notice('one shard left · it is set into the ceiling');
    }
  }
}
