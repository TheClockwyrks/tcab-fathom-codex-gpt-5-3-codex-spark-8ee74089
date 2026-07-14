const LOGICAL_W = 1280;
const LOGICAL_H = 720;
const TILE = 32;
const COLS = 36;
const ROWS = 18;
const OFFSET_X = 64;
const OFFSET_Y = 80;
const HUD_TOP = 80;
const HUD_BOTTOM = 656;
const WRAP_ROW = 12;
const START_DEPTH = 1;

const C = {
  trenchBg: '#03060c',
  floor: '#0a1422',
  wall: '#16293d',
  rim: '#24506b',
  glow: '#46f0e0',
  plankton: '#b8f5c8',
  sonar: '#5ef2ff',
  lantern: '#ffd166',
  drifter: '#ffd166',
  gloam: '#c46bff',
  flare: '#ff7a59',
  ink: '#0b0a1f',
  text: '#e6edf3',
  subtext: '#8a94a6',
};

const HUD_FONT = 'monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono"';

const MAZE_ROWS = [
  '000000000000000000000000000000000000',
  '000000000000000000000000000000000000',
  '001111111111111111111111111111111100',
  '001000010000100001000010000100000100',
  '001111111111111111111111111111111100',
  '001000010000100001000010000100000100',
  '001111111111111111111111111111111100',
  '001000010000101111111110000100000100',
  '001111111111111111111111111111111100',
  '001000010000101111111110000100000100',
  '001111111111111111111111111111111100',
  '001000010000100001000010000100000100',
  '001111111111111111111111111111111111',
  '001000010000100001000010000100000100',
  '001111111111111111111111111111111100',
  '001000010000100001000010000100000100',
  '001111111111111111111111111111111100',
  '000000000000000000000000000000000000',
];

const MAZE = MAZE_ROWS.map((row) => [...row].map((c) => c === '1'));
const DEN = { c1: 14, c2: 21, r1: 7, r2: 9, gateC: 17, gateR: 6 };
const START = { c: 18, r: 14 };

const STATE = {
  menu: 'menu',
  help: 'help',
  countdown: 'countdown',
  play: 'play',
  pause: 'pause',
  cleared: 'cleared',
  over: 'over',
};

const DIRS = [
  { name: 'up', dx: 0, dy: -1, angle: -Math.PI / 2 },
  { name: 'down', dx: 0, dy: 1, angle: Math.PI / 2 },
  { name: 'left', dx: -1, dy: 0, angle: Math.PI },
  { name: 'right', dx: 1, dy: 0, angle: 0 },
];
const DIR_BY_NAME = Object.fromEntries(DIRS.map((d) => [d.name, d]));
const DIR_NAMES = DIRS.map((d) => d.name);
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };

const KEY_TO_DIR = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right',
};

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

function tileKey(c, r) {
  return `${c},${r}`;
}

function wrapTunnel(c, r) {
  if (r !== WRAP_ROW) return c;
  if (c < 0) return COLS - 1;
  if (c >= COLS) return 0;
  return c;
}

function tileFromWorld(x, y) {
  return {
    c: Math.floor((x - OFFSET_X) / TILE),
    r: Math.floor((y - OFFSET_Y) / TILE),
  };
}

function tileCenter(c, r) {
  return {
    x: OFFSET_X + c * TILE + TILE / 2,
    y: OFFSET_Y + r * TILE + TILE / 2,
  };
}

function isDen(c, r) {
  return r >= DEN.r1 && r <= DEN.r2 && c >= DEN.c1 && c <= DEN.c2;
}

function isGate(c, r) {
  return c === DEN.gateC && r === DEN.gateR;
}

function isOpen(c, r, forPredator = false) {
  if (!Number.isFinite(c) || !Number.isFinite(r)) return false;
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return false;

  if (isDen(c, r)) return forPredator;
  if (isGate(c, r)) return true;
  return MAZE[r][c];
}

function isOpenTile(c, r, forPredator = false) {
  if (r === WRAP_ROW) c = wrapTunnel(c, r);
  return isOpen(c, r, forPredator);
}

function isWall(c, r) {
  return !isOpenTile(c, r);
}

function buildWallMask() {
  const m = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (isOpenTile(c, r) || isDen(c, r) || isGate(c, r)) continue;
      let bits = 0;
      if (!isWall(c, r - 1)) bits |= 1;
      if (!isWall(c + 1, r)) bits |= 2;
      if (!isWall(c, r + 1)) bits |= 4;
      if (!isWall(c - 1, r)) bits |= 8;
      m[r][c] = bits;
    }
  }
  return m;
}

const WALL_MASK = buildWallMask();

function hasLineOfSight(ax, ay, bx, by, allowThroughDen = false) {
  const steps = 20;
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    const c = Math.floor((x - OFFSET_X) / TILE);
    const r = Math.floor((y - OFFSET_Y) / TILE);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return false;
    if (!isOpenTile(c, r) && !isDen(c, r) && !isGate(c, r)) {
      if (i < steps) return false;
    }
    if (allowThroughDen && isDen(c, r)) continue;
  }
  return true;
}

function nearestDir(x, y, targetTile) {
  let best = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const d of DIRS) {
    const nx = x + d.dx;
    const ny = wrapTunnel(y + d.dy, y);
  }
  return best;
}

function distanceSq(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function buildPath(start, goal, forPredator = false) {
  const sk = tileKey(start.c, start.r);
  const gk = tileKey(goal.c, goal.r);
  if (sk === gk) return null;

  const q = [start];
  const seen = new Set([sk]);
  const parent = new Map();
  for (let qi = 0; qi < q.length; qi += 1) {
    const cur = q[qi];
    for (const d of DIRS) {
      const nc = wrapTunnel(cur.c + d.dx, cur.r + d.dy);
      const nr = cur.r + d.dy;
      if (!isOpenTile(nc, nr, forPredator)) continue;
      const nk = tileKey(nc, nr);
      if (seen.has(nk)) continue;
      seen.add(nk);
      parent.set(nk, { prev: tileKey(cur.c, cur.r), dir: d.name, from: cur });
      if (nk === gk) {
        let key = nk;
        while (parent.get(parent.get(key).prev)?.prev && parent.get(key).prev !== sk) {
          key = parent.get(key).prev;
        }
        return parent.get(key).dir;
      }
      q.push({ c: nc, r: nr });
    }
  }
  return null;
}

class SfxEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.ready = false;
  }

  ensure() {
    if (this.ready) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.2;
      this.master.connect(this.ctx.destination);
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ready && this.master) this.master.gain.value = this.muted ? 0 : 0.2;
  }

  beep(kind) {
    if (this.muted || !this.ready || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.connect(g);
    g.connect(this.master);

    const map = {
      plank: { a: [520, 640], d: 0.08, t: 'triangle', v: 0.11 },
      sonar: { a: [360, 840], d: 0.18, t: 'sine', v: 0.08 },
      ping: { a: [250, 540], d: 0.2, t: 'triangle', v: 0.07 },
      ink: { a: [180, 90], d: 0.35, t: 'sawtooth', v: 0.13 },
      caught: { a: [820, 80], d: 0.28, t: 'square', v: 0.16 },
      descend: { a: [220, 420], d: 0.5, t: 'triangle', v: 0.09 },
      flare: { a: [230, 860], d: 0.55, t: 'sawtooth', v: 0.1 },
    }[kind] || { a: [300, 300], d: 0.1, t: 'sine', v: 0.07 };

    osc.type = map.t;
    osc.frequency.setValueAtTime(map.a[0], now);
    osc.frequency.linearRampToValueAtTime(map.a[1], now + map.d);
    g.gain.setValueAtTime(map.v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + map.d);
    osc.start(now);
    osc.stop(now + map.d);
  }
}

class World {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.ctx.imageSmoothingEnabled = false;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;

    this.root = document.getElementById('app');
    this.root.appendChild(this.canvas);

    this.frame = 0;
    this.acc = 0;
    this.last = 0;

    this.keys = new Set();
    this.state = STATE.menu;
    this.menuIndex = 0;
    this.pauseIndex = 0;

    this.score = 0;
    this.depth = START_DEPTH;
    this.lives = 3;
    this.maxLives = 3;
    this.mode = 'KINDLE';

    this.sonar = { cooldown: 1.5, readyIn: 0 };
    this.ink = {
      cooldown: 8,
      readyIn: 0,
      activeTime: 3,
      remaining: 0,
      x: 0,
      y: 0,
      r: 80,
    };

    this.hold = 0;
    this.brightness = 0;

    this.visionRadius = 192;
    this.lightRadius = 96;

    const p = tileCenter(START.c, START.r);
    this.player = {
      x: p.x,
      y: p.y,
      dir: null,
      desired: null,
      speed: 128,
      anim: 0,
      frame: 0,
      invuln: 0,
    };

    this.predators = [
      this.makePredator('lantern', 0),
      this.makePredator('gloam', 5),
      this.makePredator('flare', 10),
    ];

    this.drifters = [];
    this.maxDrifters = 2;
    this.drifterCooldown = 25;
    this.drifterTimer = this.drifterCooldown;

    this.plankton = new Set();
    this.revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(0));

    this.visionTiles = new Set();
    this.lightLitTiles = new Set();
    this.flareLit = new Set();
    this.pulseMarks = new Map();
    this.alerts = [];
    this.waves = [];

    this.clearTrench({ refill: true, resetScore: true, resetLives: true, keepReveal: false });

    this.wallFrames = Array(19).fill(null);
    this.floorFrame = null;
    this.fogFrame = null;
    this.gateFrame = null;
    this.glimmer = [];
    this.lantern = [];
    this.gloam = [];
    this.flarefish = [];
    this.flareBloom = [];
    this.drifterFrames = [];

    this.audio = new SfxEngine();

    this.loadAssets().then(() => {
      this.resize();
    this.loop = this.loop.bind(this);
    requestAnimationFrame((t) => {
      this.last = t;
      requestAnimationFrame(this.loop);
    });

    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
      window.__fathom = this;
    }
    });

    window.addEventListener('keydown', this.onKeyDown.bind(this));
    window.addEventListener('keyup', this.onKeyUp.bind(this));
    window.addEventListener('resize', this.resize.bind(this));
  }

  makePredator(kind, spawnDelay) {
    const depthScale = Math.min(1 + 0.08 * (this.depth - 1), 1.4);
    return {
      kind,
      x: tileCenter(DEN.gateC, DEN.gateR).x,
      y: tileCenter(DEN.gateC, DEN.gateR).y,
      dir: null,
      state: 'den',
      spawnDelay,
      spawnedAt: 0,
      baseWander: kind === 'lantern' ? 64 : 116 * depthScale,
      baseChase: kind === 'lantern' ? 116 * depthScale : kind === 'gloam' ? 134 * depthScale : 116 * depthScale,
      speed: kind === 'lantern' ? 64 : 116 * depthScale,
      fix: null,
      fixUntil: 0,
      searchAt: 0,
      alertUntil: 0,
      lastTurn: null,
      turnDropAt: 0,
      nextPingAt: 0,
      flarePhase: 0,
      flareUntil: 0,
      flareNextAt: 7,
      frame: 0,
      frameTime: 0,
      lastTile: null,
      anim: 0,
    };
  }

  async loadAssets() {
    const loaded = import.meta.glob('../assets/**/*.{png}', { eager: true, import: 'default' });
    const buckets = {};
    for (const [path, url] of Object.entries(loaded)) {
      const parts = path.split('/');
      const folder = parts[parts.length - 2];
      const file = parts[parts.length - 1];
      const idx = parseInt(file, 10);
      if (!buckets[folder]) buckets[folder] = [];
      buckets[folder].push({ idx, url });
    }

    const mkImg = (entry) => {
      const img = new Image();
      img.src = entry.url;
      return img;
    };

    for (let i = 0; i <= 18; i += 1) {
      const e = (buckets['trench-walls'] || []).find((f) => f.idx === i);
      if (e) this.wallFrames[i] = mkImg(e);
    }
    this.floorFrame = this.wallFrames[16];
    this.fogFrame = this.wallFrames[17];
    this.gateFrame = this.wallFrames[18];

    const sortByIdx = (a, b) => a.idx - b.idx;
    const mkSet = (name) =>
      (buckets[name] || [])
        .sort(sortByIdx)
        .map((f) => mkImg(f));

    this.glimmer = mkSet('glimmerfin');
    this.lantern = mkSet('lanternjaw');
    this.gloam = mkSet('gloamfin');
    this.flarefish = mkSet('flarefish');
    this.flareBloom = mkSet('flare-bloom');

    this.drifterFrames = mkSet('drifter');
    if (!this.drifterFrames.length && this.lantern.length >= 16) {
      this.drifterFrames = this.lantern.slice(8, 16);
    }
  }

  tileNeighbors(c, r, forPred = false) {
    return DIRS
      .map((d) => ({ ...d, c: wrapTunnel(c + d.dx, r), r: r + d.dy }))
      .filter((n) => isOpenTile(n.c, n.r, forPred));
  }

  clearTrench({ refill, resetScore, resetLives, keepReveal }) {
    if (resetScore) this.score = 0;
    if (resetLives) {
      this.lives = 3;
      this.depth = START_DEPTH;
    }
    this.player.invuln = 0;
    this.player.x = tileCenter(START.c, START.r).x;
    this.player.y = tileCenter(START.c, START.r).y;
    this.player.dir = null;
    this.player.desired = null;
    this.player.frame = 0;
    this.player.anim = 0;

    if (!keepReveal) {
      this.revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    }
    this.lightTiles = new Set();
    this.visionTiles = new Set();
    this.pulseMarks = new Map();
    this.flareLit = new Set();
    this.visionMask = new Set();
    this.hints = [];
    this.waves = [];
    this.drifters = [];
    this.drifterTimer = this.drifterCooldown;

    const dMul = this.depthSpeed();
    for (const p of this.predators) {
      p.state = 'den';
      p.spawnDelay = p.kind === 'lantern' ? 0 : p.kind === 'gloam' ? 5 : 10;
      p.spawnedAt = performance.now() / 1000;
      p.baseWander = p.kind === 'lantern' ? 64 : 116 * dMul;
      p.baseChase = p.kind === 'lantern' ? 116 * dMul : p.kind === 'gloam' ? 134 * dMul : 116 * dMul;
      p.speed = p.baseWander;
      p.dir = null;
      p.fix = null;
      p.fixUntil = 0;
      p.searchAt = 0;
      p.alertUntil = 0;
      p.lastTurn = null;
      p.turnDropAt = 0;
      p.nextPingAt = performance.now() / 1000 + Math.random() * 2 + 1;
      p.flarePhase = 0;
      p.flareUntil = 0;
      p.flareNextAt = performance.now() / 1000 + 7;
      p.x = tileCenter(DEN.gateC, DEN.gateR).x;
      p.y = tileCenter(DEN.gateC, DEN.gateR).y;
      p.frame = 0;
      p.frameTime = 0;
    }

    if (refill) {
      this.plankton.clear();
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          if (!isOpenTile(c, r)) continue;
          if (isDen(c, r) || isGate(c, r)) continue;
          this.plankton.add(tileKey(c, r));
        }
      }
    }

    if (!keepReveal) {
      this.visionRadius = 192;
      this.lightRadius = 96;
      this.brightness = 0;
      this.hold = 0;
    }
  }

  depthSpeed() {
    return Math.min(1 + 0.08 * (this.depth - 1), 1.4);
  }

  pulseRange() {
    return Math.max(5, 9 - (this.depth - 1));
  }

  startNewDive(resetLives = true) {
    if (resetLives) {
      this.score = this.score;
      this.depth = START_DEPTH;
      this.lives = this.maxLives;
      this.revealed = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      this.brightness = 0;
      this.hold = 0;
      this.clearTrench({ refill: true, resetScore: false, resetLives: false, keepReveal: false });
    } else {
      this.clearTrench({ refill: false, resetScore: false, resetLives: false, keepReveal: true });
    }
    this.state = STATE.countdown;
    this.countdown = 2;
  }

  beginRestart() {
    this.score = this.score;
    this.clearTrench({ refill: false, resetScore: false, resetLives: true, keepReveal: true });
    this.state = STATE.countdown;
    this.countdown = 2;
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.scale = Math.min(this.canvas.width / LOGICAL_W, this.canvas.height / LOGICAL_H);
    this.offsetX = (this.canvas.width - LOGICAL_W * this.scale) / 2;
    this.offsetY = (this.canvas.height - LOGICAL_H * this.scale) / 2;
  }

  onKeyDown(e) {
    if (KEY_TO_DIR[e.code]) {
      this.keys.add(e.code);
      e.preventDefault();
      const dir = KEY_TO_DIR[e.code];

      if (this.state === STATE.play) this.player.desired = dir;
      if (this.state === STATE.menu) {
        if (dir === 'up') this.menuIndex = (this.menuIndex + 1) % 2;
        if (dir === 'down') this.menuIndex = (this.menuIndex + 1) % 2;
      }
      if (this.state === STATE.over) {
        if (dir === 'up') this.pauseIndex = (this.pauseIndex + 1) % 2;
        if (dir === 'down') this.pauseIndex = (this.pauseIndex + 1) % 2;
      }
      if (this.state === STATE.pause) {
        if (dir === 'up') this.pauseIndex = (this.pauseIndex + 2) % 3;
        if (dir === 'down') this.pauseIndex = (this.pauseIndex + 1) % 3;
      }
      return;
    }

    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (this.state === STATE.menu) {
        if (this.menuIndex === 0) this.startNewDive(true);
        else this.state = STATE.help;
      } else if (this.state === STATE.help) {
        this.state = STATE.menu;
      } else if (this.state === STATE.pause) {
        if (this.pauseIndex === 0) this.state = STATE.play;
        if (this.pauseIndex === 1) this.beginRestart();
        if (this.pauseIndex === 2) this.state = STATE.menu;
      } else if (this.state === STATE.play) {
        this.emitSonar();
      } else if (this.state === STATE.over) {
        if (this.pauseIndex === 0) {
          this.startNewDive(true);
        } else if (this.pauseIndex === 1) {
          this.state = STATE.menu;
        }
      }
      return;
    }

    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      if (this.state === STATE.play) this.emitInk();
      return;
    }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.state === STATE.play) {
          this.state = STATE.pause;
          this.pauseIndex = 0;
        } else if (this.state === STATE.pause) {
          this.state = STATE.play;
        } else if (this.state === STATE.over) {
          this.pauseIndex = 0;
          this.state = STATE.menu;
        }
        return;
    }

    if (e.code === 'KeyM') {
      this.audio.toggleMute();
      return;
    }
  }

  onKeyUp(e) {
    if (KEY_TO_DIR[e.code]) {
      this.keys.delete(e.code);
      if (this.state === STATE.play && this.player.desired) {
        this.player.desired = this.currentDesired();
      }
    }
  }

  currentDesired() {
    for (const k of this.keys) {
      if (KEY_TO_DIR[k]) return KEY_TO_DIR[k];
    }
    return null;
  }

  emitSonar() {
    if (this.sonar.readyIn > 0 || this.state !== STATE.play) return;
    const origin = tileFromWorld(this.player.x, this.player.y);
    const max = this.pulseRange();

    const q = [origin];
    const qd = [{ c: origin.c, r: origin.r, d: 0 }];
    const seen = new Set([tileKey(origin.c, origin.r)]);
    const distMap = new Map([[tileKey(origin.c, origin.r), 0]]);
    const fromDir = new Map();
    for (let i = 0; i < q.length; i += 1) {
      const cur = q[i];
      const curd = distMap.get(tileKey(cur.c, cur.r));
      if (curd >= max) continue;
      for (const d of DIRS) {
        let nc = cur.c + d.dx;
        let nr = cur.r + d.dy;
        nc = wrapTunnel(nc, nr);
        if (!isOpenTile(nc, nr, false)) continue;
        const key = tileKey(nc, nr);
        if (seen.has(key)) continue;
        seen.add(key);
        distMap.set(key, curd + 1);
        fromDir.set(key, d.name);
        q.push({ c: nc, r: nr });
      }
    }

    const targets = [...distMap.keys()].map((k) => {
      const [c, r] = k.split(',').map((x) => parseInt(x, 10));
      return { c, r, d: distMap.get(k), from: fromDir.get(k) };
    });

    this.waves.push({
      kind: 'player',
      duration: 0.75,
      time: 0,
      maxRange: max,
      targets,
      revealDone: new Set(),
      color: C.sonar,
    });

    this.sonar.readyIn = this.sonar.cooldown;
    this.audio.ensure();
    this.audio.beep('sonar');
  }

  emitGloamPing(srcPred, orange = false) {
    const source = tileFromWorld(srcPred.x, srcPred.y);
    const max = this.pulseRange();

    const q = [source];
    const seen = new Set([tileKey(source.c, source.r)]);
    const dist = new Map([[tileKey(source.c, source.r), 0]]);
    const fromDir = new Map();

    for (let qi = 0; qi < q.length; qi += 1) {
      const cur = q[qi];
      const cd = dist.get(tileKey(cur.c, cur.r));
      if (cd >= max) continue;
      for (const d of DIRS) {
        let nc = cur.c + d.dx;
        let nr = cur.r + d.dy;
        nc = wrapTunnel(nc, nr);
        if (!isOpenTile(nc, nr, true)) continue;
        const key = tileKey(nc, nr);
        if (seen.has(key)) continue;
        seen.add(key);
        dist.set(key, cd + 1);
        fromDir.set(key, d.name);
        q.push({ c: nc, r: nr });
      }
    }

    const targets = [...dist.keys()].map((k) => {
      const [c, r] = k.split(',').map((x) => parseInt(x, 10));
      return { c, r, d: dist.get(k), from: fromDir.get(k) };
    });

    this.waves.push({
      kind: orange ? 'orange' : 'gloam',
      duration: 0.95,
      time: 0,
      maxRange: max,
      targets,
      revealDone: new Set(),
      color: orange ? '#ff8c35' : C.gloam,
      silent: true,
      reveals: false,
    });

    this.audio.beep('ping');
  }

  emitFlare(pred) {
    pred.flareUntil = 1.5;
    pred.flarePhase = 0;
    this.audio.beep('flare');
  }

  emitInk() {
    if (this.ink.readyIn > 0) return;
    this.ink.readyIn = this.ink.cooldown;
    this.ink.remaining = this.ink.activeTime;
    this.ink.x = this.player.x;
    this.ink.y = this.player.y;
    this.audio.beep('ink');
  }

  updatePlayer(dt) {
    const desired = this.currentDesired() || this.player.desired;
    if (desired) this.player.desired = desired;

    const tile = tileFromWorld(this.player.x, this.player.y);
    const atCenter = Math.abs(this.player.x - (OFFSET_X + tile.c * TILE + TILE / 2)) < 0.01 &&
      Math.abs(this.player.y - (OFFSET_Y + tile.r * TILE + TILE / 2)) < 0.01;

    if (desired && (desired === OPP[this.player.dir] || this.player.dir === null || atCenter)) {
      const d = DIR_BY_NAME[desired];
      let nc = tile.c + d.dx;
      let nr = tile.r + d.dy;
      nc = wrapTunnel(nc, nr);
      if (isOpenTile(nc, nr, false)) this.player.dir = desired;
    }

    if (!this.player.dir) {
      this.player.frame = 0;
      return;
    }

    const move = this.player.speed * dt;
    const d = DIR_BY_NAME[this.player.dir];
    let nc = tile.c + d.dx;
    let nr = tile.r + d.dy;
    nc = wrapTunnel(nc, nr);

    if (!isOpenTile(nc, nr, false)) {
      this.player.dir = null;
      return;
    }

    this.player.x += d.dx * move;
    this.player.y += d.dy * move;

    if (tile.r === WRAP_ROW) {
      if (d.dx === -1 && tile.c === 0 && this.player.x < OFFSET_X + TILE / 2) {
        this.player.x = OFFSET_X + (COLS - 1) * TILE + TILE / 2;
      }
      if (d.dx === 1 && tile.c === COLS - 1 && this.player.x > OFFSET_X + (COLS - 1) * TILE + TILE / 2) {
        this.player.x = OFFSET_X + TILE / 2;
      }
    }

    const nowTile = tileFromWorld(this.player.x, this.player.y);
    if (nowTile.c !== tile.c || nowTile.r !== tile.r) {
      this.player.anim += dt;
      if (this.player.anim >= 0.09) {
        this.player.anim = 0;
        this.player.frame = 1 - (this.player.frame % 2);
      }
    }

    const key = tileKey(nowTile.c, nowTile.r);
    if (this.plankton.delete(key)) {
      this.revealed[nowTile.r][nowTile.c] = 1;
      this.score += 10;
      this.brightness = clamp(this.brightness + 0.34, 0, 1);
      this.hold = 1;
      this.audio.beep('plank');
    }
  }

  updateBrightness(dt) {
    if (this.hold > 0) {
      this.hold = Math.max(0, this.hold - dt);
    } else {
      this.brightness = this.brightness * Math.pow(0.5, dt / 0.9);
      if (this.brightness < 0.003) this.brightness = 0;
    }
    this.visionRadius = 192 + 128 * this.brightness;
    this.lightRadius = 96 + 64 * this.brightness;
  }

  isInkBlocking(ax, ay, bx, by) {
    if (this.ink.remaining <= 0) return false;
    const cx = this.ink.x;
    const cy = this.ink.y;
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    if (!len) return distanceSq(ax, ay, cx, cy) <= this.ink.r * this.ink.r;
    let t = ((cx - ax) * dx + (cy - ay) * dy) / len;
    t = clamp(t, 0, 1);
    const px = ax + dx * t;
    const py = ay + dy * t;
    return distanceSq(px, py, cx, cy) <= this.ink.r * this.ink.r;
  }

  updatePredators(dt, now) {
    for (const pred of this.predators) {
      if (pred.state === 'den') {
        if (now - pred.spawnedAt >= pred.spawnDelay) pred.state = 'wandering';
        continue;
      }

      const pTile = tileFromWorld(this.player.x, this.player.y);
      const predTile = tileFromWorld(pred.x, pred.y);
      const playerCenter = tileCenter(pTile.c, pTile.r);
      const predCenter = tileCenter(predTile.c, predTile.r);

      if (pred.kind === 'lantern') this.updateLantern(pred, pTile, playerCenter, predTile, predCenter, now);
      if (pred.kind === 'gloam') this.updateGloam(pred, pTile, playerCenter, predTile, predCenter, now);
      if (pred.kind === 'flare') this.updateFlare(pred, pTile, playerCenter, predTile, predCenter, now);

      this.moveCreature(pred, dt);
    }
  }

  startAlert(pred, color) {
    pred.alertUntil = performance.now() / 1000 + 0.5;
    pred.alertColor = color;
    this.audio.beep('ping');
  }

  updateLantern(pred, pTile, playerCenter, predTile, predCenter, now) {
    const range = 128 + 192 * this.brightness;
    const sees = distanceSq(pred.x, pred.y, playerCenter.x, playerCenter.y) <= range * range &&
      hasLineOfSight(pred.x, pred.y, playerCenter.x, playerCenter.y, true) &&
      !this.isInkBlocking(pred.x, pred.y, playerCenter.x, playerCenter.y);

    if (sees) {
      pred.state = 'chase';
      pred.fix = pTile;
      pred.fixUntil = now + 2;
      pred.speed = pred.baseChase;
      pred.lastTurn = null;
    } else if (pred.state === 'chase' && pred.fix) {
      if (hasLineOfSight(pred.x, pred.y, playerCenter.x, playerCenter.y, true)) {
        pred.fix = pTile;
        pred.fixUntil = now + 2;
      }
      if (now >= pred.fixUntil) {
        pred.state = 'wandering';
        pred.fix = null;
        pred.speed = pred.baseWander;
      }
    }

    if (this.ink.remaining > 0 && this.isInkBlocking(pred.x, pred.y, this.player.x, this.player.y)) {
      pred.state = 'wandering';
      pred.fix = null;
      pred.speed = pred.baseWander;
    }

    if (pred.state === 'wandering') {
      this.predWander(pred, true);
    }

    if (pred.state === 'chase' && pred.fix) {
      const d = buildPath(predTile, pred.fix, true);
      if (d) pred.dir = d;
    }
  }

  updateGloam(pred, pTile, playerCenter, predTile, predCenter, now) {
    const range = 128 + 192 * this.brightness;
    const hearing = distanceSq(pred.x, pred.y, this.player.x, this.player.y) <= (TILE * 2) ** 2;
    const seen = distanceSq(pred.x, pred.y, playerCenter.x, playerCenter.y) <= range * range &&
      hasLineOfSight(pred.x, pred.y, playerCenter.x, playerCenter.y, true);

    if (hearing && pred.state !== 'chase') {
      pred.state = 'chase';
      pred.fix = pTile;
      pred.fixUntil = now + 2;
      pred.speed = pred.baseChase;
      pred.lastTurn = pred.dir;
      pred.turnDropAt = 0;
      this.startAlert(pred, C.gloam);
    }

    if (pred.state === 'chase') {
      if (hearing) {
        pred.fix = pTile;
        pred.fixUntil = now + 2;
        pred.nextPingAt = now + 999;
      } else if (seen) {
        pred.fix = pTile;
        pred.fixUntil = now + 2;
      }

      if (!pred.fix) pred.fix = pTile;
      const pathDir = buildPath(predTile, pred.fix, true);
      if (pathDir) pred.dir = pathDir;

      if (pred.dir) {
        if (pred.lastTurn && pred.dir !== pred.lastTurn && OPP[pred.lastTurn] !== pred.dir) {
          pred.turnDropAt = now;
        }
        const cornerElapsed = now - (pred.turnDropAt || 0);
        const minSpeed = 115 * this.depthSpeed();
        const ramp = clamp(cornerElapsed / 2, 0, 1);
        pred.speed = pred.baseChase - (pred.baseChase - minSpeed) * (1 - ramp);
      }

      if (!hearing && pred.fix && predTile.c === pred.fix.c && predTile.r === pred.fix.r && !(predTile.c === pTile.c && predTile.r === pTile.r)) {
        pred.state = 'searching';
        pred.searchStarted = now;
        pred.orangeEmitted = false;
      } else if (!hearing && pred.fixUntil <= now) {
        pred.state = 'searching';
        pred.searchStarted = now;
        pred.orangeEmitted = false;
      }
    }

    if (pred.state === 'wandering') {
      this.predWander(pred, true);
      if (!hearing && now >= (pred.nextPingAt || 0) && now - (pred.lastPingAt || 0) >= 3) {
        this.emitGloamPing(pred, false);
        pred.lastPingAt = now;
        pred.nextPingAt = now + 4;
      }
      return;
    }

    if (pred.state === 'searching') {
      const elapsed = now - (pred.searchStarted || now);
      if (predTile.c === pTile.c && predTile.r === pTile.r) {
        pred.state = 'chase';
        pred.fix = pTile;
        pred.fixUntil = now + 2;
        return;
      }
      if (!hearing && !pred.orangeEmitted && elapsed >= 1.2 && now - (pred.lastPingAt || 0) >= 3) {
        pred.orangeEmitted = true;
        pred.lastPingAt = now;
        this.emitGloamPing(pred, true);
      }
      if (elapsed >= 5) {
        pred.state = 'wandering';
        pred.nextPingAt = now + 4;
        pred.fix = null;
        pred.fixUntil = 0;
      }
    }
  }

  updateFlare(pred, pTile, playerCenter, predTile, predCenter, now) {
    const range = 128 + 192 * this.brightness;
    const sees = distanceSq(pred.x, pred.y, playerCenter.x, playerCenter.y) <= range * range &&
      hasLineOfSight(pred.x, pred.y, playerCenter.x, playerCenter.y, true) &&
      !this.isInkBlocking(pred.x, pred.y, this.player.x, this.player.y);

    if (pred.state === 'wandering' && now >= pred.flareNextAt) {
      if (!pred.flareUntil) {
        pred.flareUntil = 1.5;
        pred.flarePhase = 0;
      }
    }

    if (pred.flareUntil > 0) {
      pred.flareUntil = Math.max(0, pred.flareUntil - (1 / 120));
      pred.speed = 0;

      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const tc = tileCenter(c, r);
          if (distanceSq(tc.x, tc.y, pred.x, pred.y) <= 192 ** 2) {
            this.revealed[r][c] = 1;
            this.flareLit.add(tileKey(c, r));
          }
        }
      }

      if (distanceSq(this.player.x, this.player.y, pred.x, pred.y) <= 192 ** 2) {
        pred.state = 'chase';
        pred.fix = pTile;
        pred.fixUntil = now + 2;
        pred.speed = pred.baseChase;
        this.startAlert(pred, C.flare);
      }

      if (pred.flareUntil <= 0) {
        pred.flareUntil = 0;
        pred.flarePhase = 0;
        pred.flareNextAt = now + 7;
      }
      return;
    }

    if (pred.state === 'chase') {
      if (sees) {
        pred.fix = pTile;
        pred.fixUntil = now + 2;
      } else if (pred.fix && predTile.c === pred.fix.c && predTile.r === pred.fix.r) {
        pred.fixUntil = now + 2;
      }
      if (pred.fix) {
        const d = buildPath(predTile, pred.fix, true);
        if (d) pred.dir = d;
      }
      if (sees) return;

      if (now >= pred.fixUntil) {
        pred.state = 'wandering';
        pred.fix = null;
        pred.speed = pred.baseWander;
        pred.flareNextAt = now + 7;
      }
      return;
    }

    if (pred.state === 'wandering') {
      this.predWander(pred, true);
    }
  }

  predWander(pred, forPredator) {
    const nowTile = tileFromWorld(pred.x, pred.y);
    const center = tileCenter(nowTile.c, nowTile.r);
    const atCenter = Math.abs(pred.x - center.x) < 0.25 && Math.abs(pred.y - center.y) < 0.25;

    if (!atCenter) return;

    const options = [];
    for (const d of DIRS) {
      let nc = nowTile.c + d.dx;
      let nr = nowTile.r + d.dy;
      nc = wrapTunnel(nc, nr);
      if (!isOpenTile(nc, nr, forPredator || pred.kind === 'gloam' || pred.kind === 'flare' || pred.kind === 'lantern')) continue;
      if (pred.dir && d.name === OPP[pred.dir]) {
        continue;
      }
      options.push(d.name);
    }

    if (!options.length) {
      for (const d of DIRS) {
        let nc = nowTile.c + d.dx;
        let nr = nowTile.r + d.dy;
        nc = wrapTunnel(nc, nr);
        if (isOpenTile(nc, nr, true)) options.push(d.name);
      }
    }

    if (options.length) pred.dir = options[Math.floor(Math.random() * options.length)];
  }

  moveCreature(pred, dt) {
    if (pred.state === 'den' || !pred.dir) return;
    const d = DIR_BY_NAME[pred.dir];
    let nx = pred.x + d.dx * pred.speed * dt;
    let ny = pred.y + d.dy * pred.speed * dt;

    const t = tileFromWorld(pred.x, pred.y);
    let tc = t.c + d.dx;
    let tr = t.r + d.dy;
    tc = wrapTunnel(tc, tr);

    if (!isOpenTile(tc, tr, true)) {
      pred.dir = null;
      return;
    }

    pred.lastTurn = pred.dir;
    pred.x = nx;
    pred.y = ny;

    if (tr === WRAP_ROW) {
      if (d.dx === -1 && t.c === 0 && pred.x < OFFSET_X + TILE / 2) pred.x = OFFSET_X + (COLS - 1) * TILE + TILE / 2;
      if (d.dx === 1 && t.c === COLS - 1 && pred.x > OFFSET_X + (COLS - 1) * TILE + TILE / 2) pred.x = OFFSET_X + TILE / 2;
    }

    pred.x = clamp(pred.x, OFFSET_X + 0.5, OFFSET_X + TILE * COLS - 0.5);
    pred.y = clamp(pred.y, OFFSET_Y + 0.5, OFFSET_Y + TILE * ROWS - 0.5);

    const atCenter = Math.abs(pred.x - centerize(pred.x, 0)) < 0.25 && Math.abs(pred.y - centerize(pred.y, 1)) < 0.25;
    if (atCenter) {
      pred.frameTime += dt;
      if (pred.frameTime >= 0.12) {
        pred.frameTime = 0;
        pred.frame = (pred.frame + 1) % 2;
      }
    }
  }

  spawnDrifters(dt) {
    if (this.plankton.size === 0 || this.drifters.length >= this.maxDrifters) return;
    this.drifterTimer -= dt;
    if (this.drifterTimer > 0) return;

    const start = tileCenter(DEN.gateC, DEN.gateR);
    this.drifters.push({
      x: start.x,
      y: start.y,
      dir: DIR_NAMES[Math.floor(Math.random() * DIR_NAMES.length)],
      speed: 64,
      frame: 0,
      t: 0,
      dirLockedAt: 0,
    });
    this.drifterTimer = this.drifterCooldown;
  }

  updateDrifters(dt) {
    for (const d of this.drifters) {
      const t = tileFromWorld(d.x, d.y);
      const center = tileCenter(t.c, t.r);
      const atCenter = Math.abs(d.x - center.x) < 0.2 && Math.abs(d.y - center.y) < 0.2;

      if (atCenter) {
        const options = [];
        for (const dir of DIRS) {
          let nc = t.c + dir.dx;
          let nr = t.r + dir.dy;
          nc = wrapTunnel(nc, nr);
          if (!isOpenTile(nc, nr, true)) continue;
          if (dir.name !== OPP[d.dir]) options.push(dir.name);
        }
        if (!options.length) {
          for (const dir of DIRS) {
            let nc = t.c + dir.dx;
            let nr = t.r + dir.dy;
            nc = wrapTunnel(nc, nr);
            if (isOpenTile(nc, nr, true)) options.push(dir.name);
          }
        }
        d.dir = options[Math.floor(Math.random() * options.length)];
      }

      const md = DIR_BY_NAME[d.dir];
      let nx = d.x + md.dx * d.speed * dt;
      let ny = d.y + md.dy * d.speed * dt;
      let tc = t.c + md.dx;
      let tr = t.r + md.dy;
      tc = wrapTunnel(tc, tr);
      if (isOpenTile(tc, tr, true)) {
        d.x = nx;
        d.y = ny;
        if (tr === WRAP_ROW) {
          if (md.dx === -1 && t.c === 0 && d.x < OFFSET_X + TILE / 2) d.x = OFFSET_X + (COLS - 1) * TILE + TILE / 2;
          if (md.dx === 1 && t.c === COLS - 1 && d.x > OFFSET_X + (COLS - 1) * TILE + TILE / 2) d.x = OFFSET_X + TILE / 2;
        }
      } else {
        d.dir = DIR_NAMES[Math.floor(Math.random() * DIR_NAMES.length)];
      }

      d.t += dt;
      if (d.t >= 0.12) {
        d.t = 0;
        d.frame = (d.frame + 1) % this.drifterFrames.length;
      }

      if (tileFromWorld(d.x, d.y).c === tileFromWorld(this.player.x, this.player.y).c && tileFromWorld(d.x, d.y).r === tileFromWorld(this.player.x, this.player.y).r) {
        const k = tileKey(tileFromWorld(d.x, d.y).c, tileFromWorld(d.x, d.y).r);
        if (this.plankton.has(k)) {
          this.plankton.delete(k);
          this.score += 200;
          this.revealed[parseInt(k.split(',')[1], 10)][parseInt(k.split(',')[0], 10)] = 1;
          this.audio.beep('plank');
        }
      }
    }

    this.drifters = this.drifters.filter((d) => {
      const pt = tileFromWorld(d.x, d.y);
      const pp = tileFromWorld(this.player.x, this.player.y);
      return !(pt.c === pp.c && pt.r === pp.r);
    });
  }

  updateWaves(dt, now) {
    const pTile = tileFromWorld(this.player.x, this.player.y);
    for (const w of this.waves) {
      w.time += dt;
      const frontDist = (w.time / w.duration) * w.maxRange;

      for (const t of w.targets) {
        if (t.d > frontDist) continue;
        const key = tileKey(t.c, t.r);
        if (!w.revealDone.has(key) && w.kind === 'player') {
          if (t.d <= w.maxRange) {
            this.revealed[t.r][t.c] = 1;
            if (w.kind === 'player') this.lightTiles.add(key);
            w.revealDone.add(key);
          }
        }

        if (this.waveCatchesPlayer(w, t, key, pTile)) {
          if (w.kind === 'player') {
            for (const pred of this.predators) {
              if (pred.kind !== 'gloam') continue;
              const predTile = tileFromWorld(pred.x, pred.y);
              if (predTile.c === t.c && predTile.r === t.r) {
                  pred.state = 'chase';
                  pred.fix = tileFromWorld(this.player.x, this.player.y);
                  pred.fixUntil = now + 2;
                  pred.speed = pred.baseChase;
                  this.startAlert(pred, C.gloam);
                  break;
                }
            }
          } else if (w.kind === 'gloam' || w.kind === 'orange') {
            const pred = this.predators.find((x) => x.kind === 'gloam');
            if (pred && pred.state !== 'chase') {
              pred.state = 'chase';
              pred.fix = tileFromWorld(this.player.x, this.player.y);
              pred.fixUntil = now + 2;
              pred.speed = pred.baseChase;
              pred.lastTurn = pred.dir;
              pred.nextPingAt = now + 3;
              this.startAlert(pred, C.gloam);
            }
          }
        }

        if (w.kind === 'player') this.pulseMarks.set(key, now + 1.5);
      }
    }

    this.waves = this.waves.filter((w) => {
      if (w.time >= w.duration) return false;
      return true;
    });

    for (const [k, t] of [...this.pulseMarks]) {
      if (t <= now) this.pulseMarks.delete(k);
    }
  }

  waveCatchesPlayer(wave, tile, key, pTile) {
    if (!key) return false;
    if (!wave.targets) return false;
    return tile.c === pTile.c && tile.r === pTile.r;
  }

  evaluateVision() {
    this.visionTiles = new Set();
    this.lightLitTiles = new Set();

    const pTile = tileFromWorld(this.player.x, this.player.y);
    const playerCenter = tileCenter(pTile.c, pTile.r);

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const center = tileCenter(c, r);
        if (distanceSq(center.x, center.y, this.player.x, this.player.y) <= this.lightRadius ** 2) {
          if (hasLineOfSight(this.player.x, this.player.y, center.x, center.y, true)) {
            this.lightLitTiles.add(tileKey(c, r));
          }
        }
      }
    }

    for (const [k] of this.pulseMarks) {
      if (this.visionTiles) this.visionTiles.add(k);
    }

    // flare-lit area
    this.flareLit = new Set();
    for (const p of this.predators.filter((x) => x.kind === 'flare' && x.flareUntil > 0)) {
      for (let r = 0; r < ROWS; r += 1) {
        for (let c = 0; c < COLS; c += 1) {
          const center = tileCenter(c, r);
          if (distanceSq(center.x, center.y, p.x, p.y) <= 192 ** 2) {
            this.flareLit.add(tileKey(c, r));
            this.revealed[r][c] = 1;
          }
        }
      }
    }

    for (const tile of [...this.lightLitTiles, ...this.flareLit, ...this.pulseMarks.keys()]) {
      const [c, r] = tile.split(',').map((x) => parseInt(x, 10));
      this.revealed[r][c] = 1;
    }

    this.visionTiles = new Set(this.lightLitTiles);
    for (const k of this.pulseMarks.keys()) this.visionTiles.add(k);
    for (const k of this.flareLit) this.visionTiles.add(k);
  }

  update(dt) {
    const now = performance.now() / 1000;
    if (this.state === STATE.menu || this.state === STATE.help) return;

    if (this.state === STATE.countdown) {
      this.countdown -= dt;
      if (this.countdown <= 0) this.state = STATE.play;
      return;
    }
    if (this.state === STATE.over) return;

    if (this.state === STATE.cleared) {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.depth += 1;
        this.score += 500;
        this.clearTrench({ refill: true, resetScore: false, resetLives: false, keepReveal: false });
        this.state = STATE.countdown;
        this.countdown = 2;
      }
      return;
    }

    if (this.state === STATE.pause) return;

    this.updateBrightness(dt);
    this.audio.ensure();

    this.sonar.readyIn = Math.max(0, this.sonar.readyIn - dt);
    this.ink.readyIn = Math.max(0, this.ink.readyIn - dt);
    if (this.ink.remaining > 0) this.ink.remaining = Math.max(0, this.ink.remaining - dt);

    this.player.invuln = Math.max(0, this.player.invuln - dt);

    this.evaluateVision();
    this.updateWaves(dt, now);
    this.updatePlayer(dt);
    this.spawnDrifters(dt);
    this.updateDrifters(dt);
    this.updatePredators(dt, now);

    this.checkCollisions();

    if (this.plankton.size === 0 && this.state === STATE.play) {
      this.state = STATE.cleared;
      this.countdown = 1.8;
      this.audio.beep('descend');
    }
  }

  checkCollisions() {
    const playerTile = tileFromWorld(this.player.x, this.player.y);

    for (const pred of this.predators) {
      if (pred.state === 'den') continue;
      const d = Math.hypot(pred.x - this.player.x, pred.y - this.player.y);
      if (d < 18 && this.player.invuln <= 0) {
        this.playerCaught();
      }
    }
  }

  playerCaught() {
    this.lives = Math.max(0, this.lives - 1);
    this.audio.beep('caught');
    if (this.lives <= 0) {
      this.state = STATE.over;
      this.pauseIndex = 0;
      this.waves = [];
      return;
    }

    this.player.invuln = 1;
    this.player.x = tileCenter(START.c, START.r).x;
    this.player.y = tileCenter(START.c, START.r).y;
    this.player.dir = null;
    this.player.desired = this.currentDesired();

    for (const p of this.predators) {
      p.state = 'den';
      p.spawnedAt = performance.now() / 1000;
      p.spawnDelay = p.kind === 'lantern' ? 0 : p.kind === 'gloam' ? 5 : 10;
      p.fix = null;
      p.fixUntil = 0;
      p.speed = p.baseWander;
      p.x = tileCenter(DEN.gateC, DEN.gateR).x;
      p.y = tileCenter(DEN.gateC, DEN.gateR).y;
      p.alertUntil = 0;
      p.flareUntil = 0;
    }

    this.drifters = [];
    this.state = STATE.countdown;
    this.countdown = 2;
    this.audio.beep('descend');
  }

  draw() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = C.trenchBg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.setTransform(this.scale, 0, 0, this.scale, this.offsetX, this.offsetY);

    this.drawEnvironment();
    this.drawEffects();

    this.drawHUD();

    if (this.state === STATE.menu) this.drawMenu();
    if (this.state === STATE.help) this.drawHelp();
    if (this.state === STATE.pause) this.drawPause();
    if (this.state === STATE.countdown) this.drawCountdown();
    if (this.state === STATE.cleared) this.drawCleared();
    if (this.state === STATE.over) this.drawOver();

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawEnvironment() {
    const ctx = this.ctx;

    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const key = tileKey(c, r);
        const center = tileCenter(c, r);
        const inVision = Math.hypot(center.x - this.player.x, center.y - this.player.y) <= this.visionRadius;
        const seen = this.revealed[r][c] === 1;
        const lit = this.visionTiles.has(key) || this.flareLit.has(key) || this.lightLitTiles.has(key);

        if (!inVision && !this.flareLit.has(key)) continue;

        let frame = 17;
        if (isOpenTile(c, r, false)) {
          frame = isGate(c, r) ? 18 : 16;
        } else if (isDen(c, r)) {
          frame = 16;
        } else if (isWall(c, r)) {
          frame = WALL_MASK[r][c] || 0;
        }

        const img = this.wallFrames[frame] || this.floorFrame;
        if (img?.complete) {
          ctx.save();
          const alpha = seen || this.flareLit.has(key)
            ? 1
            : lit || this.pulseMarks.has(key)
              ? 0.9
              : 0.35;
          ctx.globalAlpha = inVision ? alpha : 1;
          ctx.drawImage(img, OFFSET_X + c * TILE, OFFSET_Y + r * TILE, TILE, TILE);
          ctx.restore();
        }

        if (!seen && !lit && this.flareLit.has(key) && isOpenTile(c, r, false)) {
          if (img?.complete) {
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    this.drawPlankton();
    this.drawPredatorsAndDrifters();
    this.drawPlayer();
  }

  drawPlankton() {
    const ctx = this.ctx;
    const cx = this.player.x;
    const cy = this.player.y;
    for (const key of this.plankton) {
      const [c, r] = key.split(',').map((x) => parseInt(x, 10));
      const center = tileCenter(c, r);
      const inVision = Math.hypot(center.x - cx, center.y - cy) <= this.visionRadius;
      const known = this.revealed[r][c] === 1;
      if (!inVision || !known) continue;

      const alpha = this.visionTiles.has(key) ? 1 : 0.55;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = C.plankton;
      ctx.beginPath();
      ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawPredatorsAndDrifters() {
    const pt = tileFromWorld(this.player.x, this.player.y);
    for (const p of this.predators) {
      const key = tileKey(...Object.values(tileFromWorld(p.x, p.y)));
      const inVision = Math.hypot(p.x - this.player.x, p.y - this.player.y) <= this.visionRadius;
      const seen = this.visionTiles.has(key) || this.flareLit.has(key) || (p.alertUntil && p.alertUntil > performance.now() / 1000);
      const chaseGlow = seen ? (p.kind === 'lantern' ? C.lantern : p.kind === 'gloam' ? C.gloam : C.flare) : null;

      if (p.kind === 'lantern') {
        // always-visible bulb
        if (inVision) this.drawBulb(p.x, p.y, C.lantern);

        if (p.state === 'chase' && !seen) {
          // hide body in dark
        }
      }

      if (!seen && !p.alertUntil) continue;

      let frameSet = p.kind === 'lantern' ? this.lantern : p.kind === 'gloam' ? this.gloam : this.flarefish;
      if (p.kind === 'lantern') {
        if (p.state === 'chase') {
          const pair = { up: 0, down: 2, left: 4, right: 6 };
          const base = pair[p.dir] || 0;
          frameSet = this.lantern.slice(base, base + 2);
        } else {
          frameSet = this.lantern.slice(8, 16);
        }
      }

      const dir = p.dir || 'left';
      let index = 0;
      if (p.kind === 'lantern') {
        if (frameSet.length >= 2) index = p.frame % frameSet.length;
      } else {
        const base = { up: 2, down: 0, left: 4, right: 6 };
        index = base[dir] || 0;
        if (frameSet[index]) index += p.frame;
      }

      const spr = frameSet[index % Math.max(1, frameSet.length)];
      if (spr?.complete) {
        this.ctx.drawImage(spr, p.x - 16, p.y - 16, TILE, TILE);
      }

      if (chaseGlow) {
        this.ctx.fillStyle = chaseGlow;
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        this.ctx.fill();
      }

      if (p.alertUntil > performance.now() / 1000) {
        this.drawAlert(p.x, p.y, p.alertColor || C.gloam);
      }
    }

    for (const d of this.drifters) {
      const key = tileKey(...Object.values(tileFromWorld(d.x, d.y)));
      const inVision = Math.hypot(d.x - this.player.x, d.y - this.player.y) <= this.visionRadius;
      if (inVision) this.drawBulb(d.x, d.y, C.drifter);

      if (this.visionTiles.has(key) || this.flareLit.has(key)) {
        const spr = this.drifterFrames[d.frame] || this.lantern[8];
        if (spr?.complete) {
          this.ctx.drawImage(spr, d.x - 16, d.y - 16, TILE, TILE);
        }
      }
    }
  }

  drawPlayer() {
    const d = this.player.dir || 'left';
    const frameMap = { up: 2, down: 0, left: 4, right: 6 };
    const base = frameMap[d] || 0;
    const spr = this.glimmer[base + (this.player.frame % 2)];
    if (spr?.complete) {
      this.ctx.drawImage(spr, this.player.x - 16, this.player.y - 16, TILE, TILE);
    }

    const glow = this.ctx.createRadialGradient(this.player.x, this.player.y, 0, this.player.x, this.player.y, this.lightRadius);
    glow.addColorStop(0, 'rgba(70,240,224,0.45)');
    glow.addColorStop(1, 'rgba(70,240,224,0.0)');
    this.ctx.fillStyle = glow;
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, this.lightRadius, 0, Math.PI * 2);
    this.ctx.fill();

    const vis = this.ctx.createRadialGradient(this.player.x, this.player.y, 0, this.player.x, this.player.y, this.visionRadius);
    vis.addColorStop(0, 'rgba(70,240,224,0.2)');
    vis.addColorStop(1, 'rgba(3,6,12,0.98)');
    this.ctx.fillStyle = vis;
    this.ctx.beginPath();
    this.ctx.arc(this.player.x, this.player.y, this.visionRadius, 0, Math.PI * 2);
    this.ctx.fill();

    if (this.ink.remaining > 0) {
      const ink = this.ctx.createRadialGradient(this.ink.x, this.ink.y, 0, this.ink.x, this.ink.y, this.ink.r);
      ink.addColorStop(0, 'rgba(11,10,31,0.1)');
      ink.addColorStop(1, 'rgba(11,10,31,0.6)');
      this.ctx.fillStyle = ink;
      this.ctx.beginPath();
      this.ctx.arc(this.ink.x, this.ink.y, this.ink.r, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  drawEffects() {
    const now = performance.now() / 1000;
    const ctx = this.ctx;

    for (const p of this.waves) {
      const pprogress = p.time / p.duration;
      const front = p.maxRange * pprogress;
      for (const t of p.targets) {
        if (t.d > front) continue;
        const center = tileCenter(t.c, t.r);
        const age = front - t.d;
        const head = Math.max(0, 1 - age / 0.8);
        if (head <= 0) continue;
        if (age <= 0.2 && t.d > 0) {
          // crest near center only
        }

        const dir = t.from || null;
        ctx.strokeStyle = p.color.replace(')', `,${head})`).replace('rgb', 'rgba');
        ctx.lineWidth = 3;
        ctx.beginPath();
        const r = TILE * 0.45;
        if (!dir) {
          ctx.arc(center.x, center.y, r, 0, Math.PI * 2);
        } else if (dir === 'up') {
          ctx.arc(center.x, center.y, r, -1.3, 1.3);
        } else if (dir === 'down') {
          ctx.arc(center.x, center.y, r, 1.8, 4.6);
        } else if (dir === 'left') {
          ctx.arc(center.x, center.y, r, 1.5, 4.8);
        } else if (dir === 'right') {
          ctx.arc(center.x, center.y, r, -1.6, 1.6);
        }
        ctx.stroke();
      }
    }

    for (const p of this.predators) {
      if (p.kind !== 'flare' || p.flareUntil <= 0) continue;
      const frameIdx = Math.min(7, Math.floor(((1.5 - p.flareUntil) / 1.5) * 7));
      const bloom = this.flareBloom[frameIdx];
      if (!bloom?.complete) continue;
      const scale = (frameIdx < 3 ? 1 : 1.6) * (1 + frameIdx / 9);
      const size = 128 * scale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(bloom, p.x - size / 2, p.y - size / 2, size, size);
      ctx.restore();
    }
  }

  drawBulb(x, y, color) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, 9);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    this.ctx.fillStyle = g;
    this.ctx.beginPath();
    this.ctx.arc(x, y, 10, 0, Math.PI * 2);
    this.ctx.fill();
  }

  drawAlert(x, y, color) {
    const now = performance.now() / 1000;
    const age = now - (this.lastAlertAt || now);
    const radius = 18 + age * 40;
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.arc(x, y, radius, 0, Math.PI * 2);
    this.ctx.globalAlpha = 0.75;
    this.ctx.stroke();
    this.ctx.globalAlpha = 1;
  }

  drawHUD() {
    const ctx = this.ctx;
    ctx.fillStyle = C.rim;
    ctx.fillRect(0, 0, LOGICAL_W, HUD_TOP);
    ctx.fillStyle = 'rgba(3,6,12,0.65)';
    ctx.fillRect(0, HUD_BOTTOM, LOGICAL_W, LOGICAL_H - HUD_BOTTOM);

    ctx.fillStyle = C.text;
    ctx.font = `bold 48px ${HUD_FONT}`;
    ctx.fillText(`SCORE ${String(this.score).padStart(6, '0')}`, 18, 62);

    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillStyle = C.subtext;
    ctx.fillText(`MODE ${this.mode}`, LOGICAL_W - 190, 26);

    for (let i = 0; i < this.maxLives; i += 1) {
      const x = 24 + i * 28;
      const y = HUD_BOTTOM + 12;
      if (i < this.lives) {
        const life = this.glimmer[0];
        if (life?.complete) ctx.drawImage(life, x, y, 20, 20);
        else {
          ctx.fillStyle = C.drifter;
          ctx.fillRect(x, y, 20, 20);
        }
      } else {
        ctx.fillStyle = C.subtext;
        ctx.strokeStyle = C.subtext;
        ctx.strokeRect(x, y, 20, 20);
      }
    }

    ctx.fillStyle = C.text;
    ctx.font = `28px ${HUD_FONT}`;
    ctx.fillText(`DEPTH ${this.depth}`, LOGICAL_W - 210, HUD_BOTTOM + 36);

    const gaugeX = 280;
    const gaugeW = 190;
    const gaugeY1 = HUD_BOTTOM + 18;
    const gaugeY2 = HUD_BOTTOM + 44;
    ctx.fillStyle = C.subtext;
    ctx.fillRect(gaugeX, gaugeY1, gaugeW, 8);
    ctx.fillRect(gaugeX, gaugeY2, gaugeW, 8);

    const sonarReady = clamp(1 - this.sonar.readyIn / this.sonar.cooldown, 0, 1);
    ctx.fillStyle = C.sonar;
    ctx.fillRect(gaugeX, gaugeY1, gaugeW * sonarReady, 8);

    const inkReady = clamp(1 - this.ink.readyIn / this.ink.cooldown, 0, 1);
    ctx.fillStyle = C.ink;
    ctx.fillRect(gaugeX, gaugeY2, gaugeW * inkReady, 8);
  }

  drawMenu() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.9)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.fillStyle = C.text;
    ctx.font = `bold 96px ${HUD_FONT}`;
    ctx.fillText('FATHOM', 330, 170);
    ctx.font = `28px ${HUD_FONT}`;
    ctx.fillText('HUNT IN THE DARK', 356, 220);

    const items = ['DIVE', 'HOW TO PLAY'];
    for (let i = 0; i < items.length; i += 1) {
      ctx.fillStyle = i === this.menuIndex ? C.sonar : C.subtext;
      const y = 320 + i * 60;
      if (i === this.menuIndex) ctx.fillText('>', 450, y);
      ctx.fillText(items[i], 490, y);
    }
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillStyle = C.subtext;
    ctx.fillText('SPACE/ENTER to select', 430, 470);
  }

  drawHelp() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.9)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = C.text;
    ctx.font = `38px ${HUD_FONT}`;
    ctx.fillText('HOW TO PLAY', 470, 110);

    const lines = [
      'ARROW KEYS / WASD: move',
      'SPACE: sonar pulse (1.5s)',
      'SHIFT: drop ink (8s)',
      'ESC / P: pause',
      'M: mute',
      '',
      'Lanternjaw hunts your light.',
      'Gloamfin hunts your sound and pulses.',
      'Flarefish hunts by light and flare.',
      'Plankton glow boosts your light and risk.',
    ];
    ctx.font = `24px ${HUD_FONT}`;
    for (let i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i], 150, 180 + i * 42);
    }
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillText('ENTER to return', 520, 650);
  }

  drawPause() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.84)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = C.text;
    ctx.font = `72px ${HUD_FONT}`;
    ctx.fillText('PAUSED', 470, 175);

    const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
    for (let i = 0; i < items.length; i += 1) {
      ctx.fillStyle = i === this.pauseIndex ? C.sonar : C.subtext;
      const y = 270 + i * 70;
      if (i === this.pauseIndex) ctx.fillText('>', 450, y);
      ctx.fillText(items[i], 490, y);
    }
  }

  drawCountdown() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.85)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    const value = Math.max(0, Math.ceil(this.countdown));
    if (value > 0) {
      ctx.fillStyle = C.text;
      ctx.font = `140px ${HUD_FONT}`;
      ctx.fillText(String(value), LOGICAL_W / 2 - 28, LOGICAL_H / 2 + 20);
    } else {
      ctx.fillStyle = C.text;
      ctx.font = `130px ${HUD_FONT}`;
      ctx.fillText('DIVE', LOGICAL_W / 2 - 170, LOGICAL_H / 2 + 20);
    }
  }

  drawCleared() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.85)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
    ctx.fillStyle = C.text;
    ctx.font = `78px ${HUD_FONT}`;
    ctx.fillText('DEPTH CLEARED', 340, 220);
    ctx.font = `34px ${HUD_FONT}`;
    ctx.fillText(`Depth ${this.depth} complete`, 500, 290);
    ctx.fillText(`Next depth ${this.depth + 1}`, 500, 340);
  }

  drawOver() {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(3,6,12,0.9)';
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    ctx.fillStyle = C.text;
    ctx.font = `96px ${HUD_FONT}`;
    ctx.fillText('GAME OVER', 300, 200);

    ctx.font = `28px ${HUD_FONT}`;
    ctx.fillText(`SCORE ${this.score}`, 500, 290);
    ctx.fillText(`DEPTH REACHED ${this.depth}`, 500, 335);

    const options = ['PLAY AGAIN', 'MENU'];
    for (let i = 0; i < options.length; i += 1) {
      const y = 410 + i * 48;
      ctx.fillStyle = this.pauseIndex === i ? C.sonar : C.subtext;
      if (i === this.pauseIndex) ctx.fillText('>', 455, y);
      ctx.fillText(options[i], 500, y);
    }
    ctx.fillStyle = C.subtext;
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillText('ENTER/SPACE to select, ESC for menu', 415, 520);
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;

    while (this.acc >= 1 / 120) {
      this.update(1 / 120);
      this.acc -= 1 / 120;
    }

    this.draw();
    requestAnimationFrame(this.loop);
  }
}

function centerize(value, axis) {
  const c = Math.floor((value - OFFSET_X) / TILE);
  return axis === 0 ? OFFSET_X + c * TILE + TILE / 2 : OFFSET_Y + Math.floor((value - OFFSET_Y) / TILE) * TILE + TILE / 2;
}

new World();
