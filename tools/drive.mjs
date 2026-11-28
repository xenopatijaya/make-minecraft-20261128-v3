// Local dev driver: opens the served game in headless Chromium over the DevTools protocol,
// captures the four screenshots at exactly 1280x720, and runs a short scripted playtest that
// reports page errors and network requests. Not part of the entry.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const PORT = 9333;
const BASE = process.env.GAME_URL ?? 'http://127.0.0.1:8080';

const mode = process.argv[2] ?? 'shots';

const chrome = spawn(CHROME, [
  '--headless=new',
  '--no-sandbox',
  '--disable-gpu',
  '--hide-scrollbars',
  '--mute-audio',
  '--window-size=1280,720',
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=/tmp/flipstead-chrome',
  'about:blank',
], { stdio: 'ignore' });

let ws;
let nextId = 1;
const pending = new Map();
const events = [];

function send(method, params = {}) {
  const id = nextId++;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    setTimeout(() => { if (pending.delete(id)) reject(new Error(`timeout ${method}`)); }, 15000);
  });
}

async function main() {
  let target;
  for (let i = 0; i < 60 && !target; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await res.json();
      target = list.find((t) => t.type === 'page');
    } catch {
      await sleep(200);
    }
  }
  if (!target) throw new Error('no chrome target');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) {
      const { resolve, reject } = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) reject(new Error(data.error.message));
      else resolve(data.result);
      return;
    }
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') events.push({ kind: 'console', text: JSON.stringify(data.params.args.map((a) => a.value ?? a.description)) });
    if (data.method === 'Runtime.exceptionThrown') events.push({ kind: 'exception', text: data.params.exceptionDetails.exception?.description ?? data.params.exceptionDetails.text });
    if (data.method === 'Log.entryAdded') events.push({ kind: 'log', text: `${data.params.entry.level}: ${data.params.entry.text}` });
    if (data.method === 'Network.requestWillBeSent') events.push({ kind: 'net', text: data.params.request.url });
  };
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  if (mode === 'shots') await shootAll();
  else if (mode === 'dump') await dump();
  else await playtest();

  const bad = events.filter((e) => e.kind !== 'net');
  const nets = events.filter((e) => e.kind === 'net' && !e.text.startsWith(BASE) && !e.text.startsWith('data:'));
  console.log('page errors:', bad.length ? JSON.stringify(bad, null, 1) : 'none');
  console.log('foreign network requests:', nets.length ? JSON.stringify(nets, null, 1) : 'none');
  ws.close();
  chrome.kill('SIGKILL');
  if (bad.length || nets.length) process.exitCode = 1;
}

async function open(url) {
  events.length = 0;
  await send('Page.navigate', { url });
  for (let i = 0; i < 100; i += 1) {
    const res = await send('Runtime.evaluate', { expression: 'window.__ready === true', returnByValue: true });
    if (res.result.value === true) return;
    await sleep(100);
  }
  throw new Error('game never became ready');
}

async function grab(file) {
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, captureBeyondViewport: false });
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
  const size = statSync(file).size;
  console.log(`${file} ${size} bytes`);
}

async function probe(file) {
  const res = await send('Runtime.evaluate', {
    expression: `(() => {
      const c = document.getElementById('game');
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, sum2 = 0, n = 0;
      const colors = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) {
        const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
        sum += v; sum2 += v * v; n++;
        colors.add((d[i] >> 3) + ',' + (d[i + 1] >> 3) + ',' + (d[i + 2] >> 3));
      }
      const mean = sum / n;
      return { w: c.width, h: c.height, mean: +mean.toFixed(1), sd: +Math.sqrt(sum2 / n - mean * mean).toFixed(1), colors: colors.size, mode: window.FLIPSTEAD.mode };
    })()`,
    returnByValue: true,
  });
  console.log(file, JSON.stringify(res.result.value));
  return res.result.value;
}

async function shootAll() {
  mkdirSync('screenshots', { recursive: true });
  const shots = [
    ['1-cover.jpg', '?shot=start&seed=7'],
    ['2-mining.jpg', '?shot=play&seed=7'],
    ['3-flipped.jpg', '?shot=flip&seed=7'],
    ['4-goal.jpg', '?shot=goal&seed=7'],
  ];
  for (const [file, query] of shots) {
    await open(`${BASE}/${query}`);
    await sleep(700);
    const info = await probe(file);
    if (info.w !== 1280 || info.h !== 720 || info.colors < 40 || info.sd < 8) console.log('WARNING: frame looks wrong');
    await grab(`screenshots/${file}`);
  }
}

async function keyDown(key, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function keyUp(key, code, vk) {
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function press(key, code, vk, hold = 60) {
  await keyDown(key, code, vk);
  await sleep(hold);
  await keyUp(key, code, vk);
}
async function evaluate(expression) {
  const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
  return res.result.value;
}
async function click(x, y, button = 'left') {
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'none' });
  await sleep(40);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button, buttons: button === 'left' ? 1 : 2, clickCount: 1 });
  await sleep(220);
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button, buttons: 0, clickCount: 1 });
  await sleep(120);
}

async function dump() {
  await open(`${BASE}/?seed=7`);
  await click(640, 360);
  await sleep(1200);
  const res = await evaluate(`(() => {
    const g = FLIPSTEAD, p = g.player, w = g.world;
    const tx = Math.floor((p.x + p.w / 2) / 32);
    const ty = Math.floor((p.y + p.h + 4) / 32);
    const col = [];
    for (let y = ty - 3; y <= ty + 3; y++) col.push(w.get(tx, y));
    return { p: { x: +p.x.toFixed(1), y: +p.y.toFixed(1), vy: +p.vy.toFixed(1), onGround: p.onGround }, tx, ty, lowTop: w.lowTop[tx], skyBottom: w.skyBottom[tx], column: col, lives: g.lives, mode: g.mode, cam: { x: Math.round(g.camera.x), y: Math.round(g.camera.y), z: g.camera.zoom }, mouse: g.mouse };
  })()`);
  console.log(JSON.stringify(res, null, 1));
}

async function playtest() {
  await open(`${BASE}/?seed=7`);
  const out = {};
  const grounded = async () => {
    for (let i = 0; i < 80; i += 1) {
      if (await evaluate('FLIPSTEAD.player.onGround')) return true;
      await sleep(50);
    }
    return false;
  };
  out.title = await evaluate('FLIPSTEAD.mode');
  await click(640, 360);
  out.afterClick = await evaluate('FLIPSTEAD.mode');
  out.landed = await grounded();
  const before = await evaluate('({x: FLIPSTEAD.player.x, y: FLIPSTEAD.player.y})');
  await keyDown('d', 'KeyD', 68);
  await sleep(400);
  await keyUp('d', 'KeyD', 68);
  out.moved = +((await evaluate('FLIPSTEAD.player.x')) - before.x).toFixed(1);
  await grounded();

  await grounded();
  out.groundedBeforeJump = await evaluate('FLIPSTEAD.player.onGround');
  await press(' ', 'Space', 32);
  await sleep(90);
  out.jumped = await evaluate('FLIPSTEAD.player.vy < 0');
  await grounded();

  const target = await evaluate(`(() => {
    const g = FLIPSTEAD, p = g.player, w = g.world;
    const ptx = Math.floor((p.x + p.w / 2) / 32);
    const pty = Math.floor((p.y + p.h / 2) / 32);
    let best = null;
    for (let r = 1; r <= 3 && !best; r += 1) {
      for (let dy = -r; dy <= r && !best; dy += 1) {
        for (let dx = -r; dx <= r && !best; dx += 1) {
          const tx = ptx + dx, ty = pty + dy;
          const id = w.get(tx, ty);
          if (id === 0 || id === 9) continue;
          if (!g.inReach(tx, ty)) continue;
          best = { tx, ty, id };
        }
      }
    }
    const c = g.camera;
    best.sx = (best.tx * 32 + 16 - c.x) * c.zoom;
    best.sy = (best.ty * 32 + 16 - c.y) * c.zoom;
    best.mined = g.mined;
    return best;
  })()`);
  out.mineTarget = { tx: target.tx, ty: target.ty, idBefore: target.id };
  await click(target.sx, target.sy);
  out.mined = await evaluate(`(() => ({ after: FLIPSTEAD.mined, tileNow: FLIPSTEAD.world.get(${target.tx}, ${target.ty}), cursor: FLIPSTEAD.cursorTile() }))()`);
  await press('2', 'Digit2', 50);
  await click(target.sx, target.sy, 'right');
  out.placed = await evaluate(`(() => ({ id: FLIPSTEAD.world.get(${target.tx}, ${target.ty}), placed: FLIPSTEAD.placed, slot: FLIPSTEAD.slot }))()`);

  await press('f', 'KeyF', 70);
  await sleep(200);
  out.gravity = await evaluate('FLIPSTEAD.player.gravity');
  await sleep(1500);
  out.fellUp = await evaluate('({ y: Math.round(FLIPSTEAD.player.y), gravity: FLIPSTEAD.player.gravity, vy: Math.round(FLIPSTEAD.player.vy) })');
  await press('f', 'KeyF', 70);
  await sleep(300);
  out.gravityBack = await evaluate('FLIPSTEAD.player.gravity');
  await press('p', 'KeyP', 80);
  out.paused = await evaluate('FLIPSTEAD.mode');
  await press('p', 'KeyP', 80);
  out.resumed = await evaluate('FLIPSTEAD.mode');

  // The goal: one shard short, mine a real sun shard and the run should end in a win.
  await press('r', 'KeyR', 82);
  await sleep(200);
  out.goal = await evaluate(`(() => {
    const g = FLIPSTEAD, s = g.world.shards[0], p = g.player;
    g.shards = 5;
    p.x = s.x * 32 + 5; p.y = s.y * 32 + 5; p.vx = 0; p.vy = 0;
    const dug = g.digAt(s.x, s.y);
    return { dug, shards: g.shards, mode: g.mode };
  })()`);
  // The fail: fall into the void, lose a life and come back at the spawn.
  await press('r', 'KeyR', 82);
  await sleep(200);
  out.voidDeath = await evaluate(`(() => {
    const g = FLIPSTEAD;
    g.player.y = -420;
    return new Promise((resolve) => setTimeout(() => resolve({ lives: g.lives, mode: g.mode, atSpawn: Math.round(g.player.y) > 0 }), 260));
  })()`);
  await press('r', 'KeyR', 82);
  await sleep(200);
  out.restarted = await evaluate('({ mode: FLIPSTEAD.mode, time: Math.round(FLIPSTEAD.runTime), shards: FLIPSTEAD.shards, lives: FLIPSTEAD.lives })');
  await sleep(400);
  out.frames = await probe('playtest');
  console.log(JSON.stringify(out, null, 1));
}

main().catch((error) => {
  console.error('driver failed:', error.message);
  process.exitCode = 1;
  try { chrome.kill('SIGKILL'); } catch {}
  process.exit(1);
});
