<script>
  import { Badge, Button, SelectField, Toaster, toast } from '@monos/ui';
  import { Apple, Bug, Eraser, Mountain, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-svelte';
  import { onDestroy, onMount } from 'svelte';
  import {
    EVAPORATION_PRESETS,
    WORLD_H,
    WORLD_W,
    addFood,
    addObstacle,
    createWorld,
    getStats,
    mulberry32,
    rateFor,
    removeAt,
    stepWorld,
  } from './lib/ants.js';

  const MODE_KEY = 'ant-society:mode';
  const SETTINGS_KEY = 'ant-society:settings-v1';
  const BASE_STEPS_PER_SEC = 60;

  let mode = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-mode') || 'dark' : 'dark';

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  const saved = typeof localStorage !== 'undefined' ? loadSettings() : null;
  let seed = Number.isFinite(saved?.seed) ? saved.seed : 20261212;
  let antCount = String(saved?.antCount ?? '120');
  let evaporationId = saved?.evaporationId ?? 'normal';
  let showPheromones = saved?.showPheromones !== false;
  let speed = Number(saved?.speed) || 1;
  let playing = true;
  let tool = 'food';

  let world = createWorld({ seed, antCount: Number(antCount), evaporationId });
  let stats = getStats(world);

  const antOptions = [
    { value: '60', label: '60 ants' },
    { value: '120', label: '120 ants' },
    { value: '240', label: '240 ants' },
    { value: '360', label: '360 ants' },
  ];
  const evaporationOptions = EVAPORATION_PRESETS.map((p) => ({ value: p.id, label: p.label }));
  const speedOptions = [
    { value: 0.25, label: '0.25x' },
    { value: 0.5, label: '0.5x' },
    { value: 1, label: '1x' },
    { value: 2, label: '2x' },
    { value: 4, label: '4x' },
    { value: 8, label: '8x' },
  ];

  function persistSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ seed, antCount, evaporationId, showPheromones, speed }));
    } catch {
      // Storage blocked: settings simply last for this visit only.
    }
  }

  function rebuild() {
    world = createWorld({ seed, antCount: Number(antCount), evaporationId });
    stats = getStats(world);
  }

  function newColony() {
    seed = Math.floor(Math.random() * 1e9);
    rebuild();
    persistSettings();
    toast({ title: 'New colony founded', description: 'Fresh trails, fresh mistakes.', duration: 1800 });
  }

  function onAntCountChange() {
    rebuild();
    persistSettings();
  }

  function onEvaporationChange() {
    world.evaporationRate = rateFor(evaporationId);
    persistSettings();
  }

  function setSpeed(value) {
    speed = value;
    persistSettings();
  }

  function togglePlaying() {
    playing = !playing;
  }

  // --- Canvas rendering -------------------------------------------------

  let canvasEl = null;
  let wrapEl = null;
  let offscreen = null;
  let offscreenCtx = null;
  let painting = false;

  const palettes = {
    dark: {
      groundTop: '#5b4630',
      groundBottom: '#382a1d',
      soilPatches: ['#6f5940', '#2e2115', '#826c4e', '#4a3826'],
      speckleDark: 'rgba(20, 12, 6, 0.5)',
      speckleLight: 'rgba(214, 182, 140, 0.5)',
      grass: ['#7d8a4a', '#9aa055', '#5d6b38', '#b3a06a'],
      rockBase: '#7d6b55',
      rockDark: '#4f3f2d',
      rockLight: '#9c8a70',
      rockShadow: 'rgba(15, 8, 3, 0.38)',
      nestLight: '#a8875e',
      nestBase: '#8a6b47',
      nestDark: '#6b4f33',
      nestHole: '#1d1005',
      pellet: '#a98a5f',
      antBody: '#75481f',
      antDark: '#2e1c0e',
      antLight: '#b07f47',
      antShadow: 'rgba(12, 6, 2, 0.35)',
      grain: '#c98f3f',
      grainLight: '#e3b96a',
      grainDark: '#8a5f24',
      foodBase: 'rgba(160, 105, 30, 0.35)',
    },
    light: {
      groundTop: '#ecd9ab',
      groundBottom: '#d9bc84',
      soilPatches: ['#dfc48f', '#f4e7bd', '#c9a86d', '#e8d5a2'],
      speckleDark: 'rgba(110, 82, 45, 0.45)',
      speckleLight: 'rgba(255, 246, 214, 0.55)',
      grass: ['#8a9455', '#a8ad68', '#6f7d40', '#c0ab74'],
      rockBase: '#97805f',
      rockDark: '#746049',
      rockLight: '#c4b198',
      rockShadow: 'rgba(80, 58, 30, 0.3)',
      nestLight: '#c7a878',
      nestBase: '#a98a5f',
      nestDark: '#82684a',
      nestHole: '#3a2812',
      pellet: '#b89b6f',
      antBody: '#7d5127',
      antDark: '#3a2410',
      antLight: '#a97848',
      antShadow: 'rgba(80, 55, 25, 0.3)',
      grain: '#bd8432',
      grainLight: '#e2bc72',
      grainDark: '#85601f',
      foodBase: 'rgba(170, 120, 40, 0.3)',
    },
  };

  function ensureOffscreen() {
    if (offscreen) return offscreenCtx;
    offscreen = document.createElement('canvas');
    offscreen.width = WORLD_W;
    offscreen.height = WORLD_H;
    const ctx = offscreen.getContext('2d');
    if (ctx) offscreenCtx = ctx;
    return offscreenCtx;
  }

  // Soil texture is drawn once per seed/theme into an offscreen canvas at
  // 4x world resolution and blitted every frame, so the valley keeps its
  // grit and grass without paying for it per frame.
  let terrainCanvas = null;
  let terrainKey = '';
  const FULL_TURN = Math.PI * 2;

  function seedFrom(...values) {
    let h = 2166136261;
    for (const v of values) {
      h ^= Math.floor(Math.abs(v) * 1000) + 1;
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function buildTerrain(pal) {
    const tw = 480;
    const th = 320;
    const c = document.createElement('canvas');
    c.width = tw;
    c.height = th;
    const g = c.getContext('2d');
    if (!g) return c;
    const rng = mulberry32((world.seed ^ 0x9e3779b9) >>> 0);

    const grad = g.createLinearGradient(0, 0, tw * 0.25, th);
    grad.addColorStop(0, pal.groundTop);
    grad.addColorStop(1, pal.groundBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, tw, th);

    // Broad soil patches and dry stains, the low-frequency variation.
    for (let i = 0; i < 240; i += 1) {
      g.globalAlpha = 0.04 + rng() * 0.07;
      g.fillStyle = pal.soilPatches[Math.floor(rng() * pal.soilPatches.length)];
      g.beginPath();
      g.ellipse(rng() * tw, rng() * th, 8 + rng() * 46, 5 + rng() * 22, rng() * Math.PI, 0, FULL_TURN);
      g.fill();
    }
    for (let i = 0; i < 30; i += 1) {
      g.globalAlpha = 0.04 + rng() * 0.05;
      g.fillStyle = pal.grass[Math.floor(rng() * pal.grass.length)];
      g.beginPath();
      g.ellipse(rng() * tw, rng() * th, 14 + rng() * 30, 8 + rng() * 16, rng() * Math.PI, 0, FULL_TURN);
      g.fill();
    }
    g.globalAlpha = 1;

    // Cracks wandering off in short polylines.
    g.lineCap = 'round';
    for (let i = 0; i < 16; i += 1) {
      let x = rng() * tw;
      let y = rng() * th;
      let a = rng() * FULL_TURN;
      g.strokeStyle = 'rgba(25, 16, 8, 0.2)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      const segs = 4 + Math.floor(rng() * 5);
      for (let s = 0; s < segs; s += 1) {
        a += (rng() - 0.5) * 1.1;
        x += Math.cos(a) * (6 + rng() * 12);
        y += Math.sin(a) * (6 + rng() * 12);
        g.lineTo(x, y);
      }
      g.stroke();
    }

    // Pebbles with a tiny cast shadow and a lit top.
    for (let i = 0; i < 110; i += 1) {
      const x = rng() * tw;
      const y = rng() * th;
      const r = 1.2 + rng() * 2.6;
      g.fillStyle = 'rgba(20, 12, 5, 0.2)';
      g.beginPath();
      g.ellipse(x + r * 0.4, y + r * 0.7, r, r * 0.7, 0, 0, FULL_TURN);
      g.fill();
      g.globalAlpha = 0.55 + rng() * 0.35;
      g.fillStyle = pal.rockBase;
      g.beginPath();
      g.ellipse(x, y, r, r * 0.75, rng() * Math.PI, 0, FULL_TURN);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = pal.speckleLight;
      g.beginPath();
      g.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, FULL_TURN);
      g.fill();
    }

    // Fine grit.
    for (let i = 0; i < 2400; i += 1) {
      g.fillStyle = rng() < 0.55 ? pal.speckleDark : pal.speckleLight;
      g.globalAlpha = 0.25 + rng() * 0.5;
      g.beginPath();
      g.arc(rng() * tw, rng() * th, 0.5 + rng() * 1.1, 0, FULL_TURN);
      g.fill();
    }
    g.globalAlpha = 1;

    // Dry grass tufts: a few leaning blades per cluster, kept sparse so
    // the soil stays soil instead of turning into green sprinkles.
    for (let i = 0; i < 70; i += 1) {
      const x = rng() * tw;
      const y = rng() * th;
      const blades = 2 + Math.floor(rng() * 3);
      for (let b = 0; b < blades; b += 1) {
        const len = 5 + rng() * 6;
        const lean = (rng() - 0.5) * 7;
        const sway = (rng() - 0.5) * 3;
        g.strokeStyle = pal.grass[Math.floor(rng() * pal.grass.length)];
        g.globalAlpha = 0.3 + rng() * 0.35;
        g.lineWidth = 1 + rng() * 0.7;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + lean * 0.4, y - len * 0.6, x + lean + sway, y - len);
        g.stroke();
      }
    }
    g.globalAlpha = 1;

    // Fallen twigs.
    for (let i = 0; i < 14; i += 1) {
      const x = rng() * tw;
      const y = rng() * th;
      const a = rng() * FULL_TURN;
      const len = 10 + rng() * 18;
      g.strokeStyle = 'rgba(58, 40, 24, 0.55)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
      const mx = x + Math.cos(a) * len * 0.5;
      const my = y + Math.sin(a) * len * 0.5;
      g.beginPath();
      g.moveTo(mx, my);
      g.lineTo(mx + Math.cos(a + 0.9) * len * 0.35, my + Math.sin(a + 0.9) * len * 0.35);
      g.stroke();
    }

    const vg = g.createRadialGradient(tw / 2, th / 2, th * 0.35, tw / 2, th / 2, th * 0.95);
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, mode === 'light' ? 'rgba(96, 70, 36, 0.2)' : 'rgba(12, 7, 3, 0.3)');
    g.fillStyle = vg;
    g.fillRect(0, 0, tw, th);
    return c;
  }

  function ensureTerrain(pal) {
    const key = `${mode}:${world.seed}`;
    if (!terrainCanvas || terrainKey !== key) {
      terrainCanvas = buildTerrain(pal);
      terrainKey = key;
    }
    return terrainCanvas;
  }

  function drawRock(g, rock, index, px, py, sx, sy, pal) {
    const x = px(rock.x);
    const y = py(rock.y);
    const w = rock.w * sx;
    const h = rock.h * sy;
    const rng = mulberry32(seedFrom(rock.x, rock.y, rock.w, rock.h, index * 77));

    // Irregular slab outline: points walk the rect perimeter with a
    // jittered inset, so the rock reads as stone instead of a UI card.
    const pts = [];
    for (let i = 0; i <= 3; i += 1) pts.push([x + (w * i) / 3, y + rng() * h * 0.1]);
    for (let i = 1; i <= 2; i += 1) pts.push([x + w - rng() * w * 0.08, y + (h * i) / 3]);
    for (let i = 3; i >= 0; i -= 1) pts.push([x + (w * i) / 3, y + h - rng() * h * 0.1]);
    for (let i = 2; i >= 1; i -= 1) pts.push([x + rng() * w * 0.08, y + (h * i) / 3]);
    const rockPath = (dx, dy) => {
      g.beginPath();
      pts.forEach(([pxx, pyy], idx) => (idx ? g.lineTo(pxx + dx, pyy + dy) : g.moveTo(pxx + dx, pyy + dy)));
      g.closePath();
    };

    g.save();
    g.translate(Math.max(2, sx * 0.35), Math.max(2, sy * 0.45));
    rockPath(0, 0);
    g.fillStyle = pal.rockShadow;
    g.fill();
    g.restore();

    const bodyGrad = g.createLinearGradient(0, y, 0, y + h);
    bodyGrad.addColorStop(0, pal.rockBase);
    bodyGrad.addColorStop(0.45, pal.rockBase);
    bodyGrad.addColorStop(1, pal.rockDark);
    rockPath(0, 0);
    g.fillStyle = bodyGrad;
    g.fill();

    g.save();
    rockPath(0, 0);
    g.clip();
    for (let i = 0; i < 3; i += 1) {
      g.fillStyle = i % 2 ? pal.rockDark : pal.rockLight;
      g.globalAlpha = 0.1 + rng() * 0.16;
      g.beginPath();
      g.moveTo(x + rng() * w, y + rng() * h);
      for (let k = 0; k < 4; k += 1) g.lineTo(x + rng() * w, y + rng() * h);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    const shade = g.createLinearGradient(0, y, 0, y + h);
    shade.addColorStop(0, 'rgba(20, 12, 5, 0)');
    shade.addColorStop(1, 'rgba(20, 12, 5, 0.28)');
    g.fillStyle = shade;
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(30, 20, 10, 0.35)';
    g.lineWidth = Math.max(1, sx * 0.12);
    for (let i = 0; i < 2; i += 1) {
      let cx = x + rng() * w;
      let cy = y + rng() * h;
      g.beginPath();
      g.moveTo(cx, cy);
      for (let s = 0; s < 3; s += 1) {
        cx += (rng() - 0.5) * w * 0.5;
        cy += (rng() - 0.5) * h * 0.5;
        g.lineTo(cx, cy);
      }
      g.stroke();
    }
    for (let i = 0; i < 26; i += 1) {
      g.fillStyle = rng() < 0.5 ? pal.speckleDark : pal.speckleLight;
      g.globalAlpha = 0.3 + rng() * 0.45;
      g.beginPath();
      g.arc(x + rng() * w, y + rng() * h, 0.6 + rng() * 1.4, 0, FULL_TURN);
      g.fill();
    }
    g.globalAlpha = 1;
    g.restore();

    rockPath(0, 0);
    g.strokeStyle = pal.rockDark;
    g.globalAlpha = 0.5;
    g.lineWidth = 1;
    g.stroke();
    g.globalAlpha = 1;

    // Scree: a few small stones spilled at the base.
    for (let i = 0; i < 6; i += 1) {
      const sxp = x + rng() * w;
      const syp = y + h + 1 + rng() * Math.max(2, sy * 0.5);
      const sr = Math.max(1, sx * (0.14 + rng() * 0.16));
      g.fillStyle = rng() < 0.5 ? pal.rockDark : pal.rockBase;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.ellipse(sxp, syp, sr, sr * 0.7, rng() * Math.PI, 0, FULL_TURN);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawNest(g, px, py, sx, pal) {
    const cx = px(world.nest.x);
    const cy = py(world.nest.y);
    const R = Math.max(6, world.nest.radius * sx * 1.5);
    const rng = mulberry32(seedFrom(world.nest.x, world.nest.y, 999));

    g.fillStyle = 'rgba(12, 6, 2, 0.28)';
    g.beginPath();
    g.ellipse(cx + R * 0.08, cy + R * 0.16, R * 1.05, R * 0.78, 0, 0, FULL_TURN);
    g.fill();

    const grad = g.createRadialGradient(cx - R * 0.25, cy - R * 0.3, R * 0.1, cx, cy, R);
    grad.addColorStop(0, pal.nestLight);
    grad.addColorStop(0.55, pal.nestBase);
    grad.addColorStop(1, pal.nestDark);
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(cx, cy, R, R * 0.82, 0, 0, FULL_TURN);
    g.fill();

    // Excavated pellets scattered on and around the mound.
    for (let i = 0; i < 34; i += 1) {
      const a = rng() * FULL_TURN;
      const dist = R * (0.55 + rng() * 0.75);
      const pr = Math.max(1, sx * (0.16 + rng() * 0.2));
      g.fillStyle = rng() < 0.5 ? pal.nestDark : pal.pellet;
      g.globalAlpha = 0.75;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * 0.82, pr, pr * 0.75, a, 0, FULL_TURN);
      g.fill();
    }
    g.globalAlpha = 1;

    const hr = R * 0.4;
    const holeGrad = g.createRadialGradient(cx - hr * 0.2, cy - hr * 0.25, 1, cx, cy, hr);
    holeGrad.addColorStop(0, pal.nestHole);
    holeGrad.addColorStop(1, 'rgba(10, 5, 2, 0.97)');
    g.fillStyle = holeGrad;
    g.beginPath();
    g.ellipse(cx, cy, hr, hr * 0.82, 0, 0, FULL_TURN);
    g.fill();

    g.strokeStyle = pal.nestLight;
    g.globalAlpha = 0.55;
    g.lineWidth = Math.max(1, sx * 0.14);
    g.beginPath();
    g.ellipse(cx, cy, hr, hr * 0.82, 0, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
    g.globalAlpha = 1;
  }

  function drawFoodSource(g, source, index, px, py, sx, pal) {
    const cx = px(source.x);
    const cy = py(source.y);
    const R = Math.max(3, source.radius * sx * 1.35);

    g.fillStyle = 'rgba(12, 6, 2, 0.25)';
    g.beginPath();
    g.ellipse(cx + R * 0.1, cy + R * 0.18, R, R * 0.7, 0, 0, FULL_TURN);
    g.fill();

    const grad = g.createRadialGradient(cx, cy, 1, cx, cy, R);
    grad.addColorStop(0, pal.foodBase);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cy, R, 0, FULL_TURN);
    g.fill();

    // A darker crumb mound under the grains so the pile reads as a heap.
    g.fillStyle = pal.grainDark;
    g.globalAlpha = 0.5;
    g.beginPath();
    g.ellipse(cx, cy, R * 0.78, R * 0.55, 0, 0, FULL_TURN);
    g.fill();
    g.globalAlpha = 1;

    const rng = mulberry32(seedFrom(source.x * 10, source.y * 10, index * 131));
    const grains = Math.min(44, Math.max(4, Math.ceil(source.amount / 2.5)));
    const grain = (spread, sizeScale, alpha) => {
      const dist = source.radius * spread * ((rng() + rng()) / 2);
      const a = rng() * FULL_TURN;
      const gx = px(source.x + Math.cos(a) * dist);
      const gy = py(source.y + Math.sin(a) * dist);
      const len = Math.max(1.3, sx * (0.34 + rng() * 0.26) * sizeScale);
      g.save();
      g.translate(gx, gy);
      g.rotate(rng() * Math.PI);
      g.globalAlpha = alpha;
      g.fillStyle = rng() < 0.33 ? pal.grainLight : rng() < 0.5 ? pal.grain : pal.grainDark;
      g.beginPath();
      g.ellipse(0, 0, len, len * 0.55, 0, 0, FULL_TURN);
      g.fill();
      g.restore();
      g.globalAlpha = 1;
    };
    for (let i = 0; i < grains; i += 1) grain(1.25, 1, 0.95);
    for (let i = 0; i < 6; i += 1) grain(1.9, 0.7, 0.8);
  }

  function drawAnt(g, ant, index, px, py, sx, pal) {
    const cx = px(ant.x);
    const cy = py(ant.y);
    const len = Math.max(4.6, Math.min(12, sx * 1.32));

    g.fillStyle = pal.antShadow;
    g.beginPath();
    g.ellipse(cx + len * 0.07, cy + len * 0.16, len * 0.46, len * 0.2, ant.angle, 0, FULL_TURN);
    g.fill();

    g.save();
    g.translate(cx, cy);
    g.rotate(ant.angle);
    const detailed = len >= 6.2;

    if (detailed) {
      // Tripod gait: alternate leg clusters swing against each other.
      g.strokeStyle = pal.antDark;
      g.globalAlpha = 0.8;
      g.lineWidth = Math.max(0.7, len * 0.07);
      g.lineCap = 'round';
      const phase = world.steps * 0.9 + index * 1.71;
      for (let i = 0; i < 3; i += 1) {
        const rootX = len * (-0.02 + i * 0.14);
        for (const side of [-1, 1]) {
          const tripod = (i + (side > 0 ? 1 : 0)) % 2 === 0 ? 1 : -1;
          const swing = Math.sin(phase) * len * 0.09 * tripod;
          g.beginPath();
          g.moveTo(rootX, side * len * 0.1);
          g.lineTo(rootX - len * 0.06 + swing * 0.4, side * len * 0.3);
          g.lineTo(rootX - len * 0.26 + swing, side * len * 0.52);
          g.stroke();
        }
      }
      g.lineWidth = Math.max(0.6, len * 0.06);
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(len * 0.38, side * len * 0.07);
        g.lineTo(len * 0.52, side * len * 0.2);
        g.lineTo(len * 0.66, side * len * 0.3);
        g.stroke();
      }
      g.globalAlpha = 1;
    }

    const seg = (dx, rx, ry, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(dx, 0, rx, ry, 0, 0, FULL_TURN);
      g.fill();
    };
    seg(-len * 0.12, len * 0.1, len * 0.09, pal.antDark);
    seg(-len * 0.3, len * 0.34, len * 0.235, pal.antBody);
    seg(len * 0.07, len * 0.2, len * 0.155, pal.antBody);
    seg(len * 0.33, len * 0.2, len * 0.175, pal.antDark);

    if (detailed) {
      g.fillStyle = pal.antLight;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.ellipse(-len * 0.36, -len * 0.09, len * 0.16, len * 0.07, 0, 0, FULL_TURN);
      g.fill();
      g.beginPath();
      g.ellipse(len * 0.3, -len * 0.07, len * 0.08, len * 0.05, 0, 0, FULL_TURN);
      g.fill();
      g.globalAlpha = 1;
    }

    if (ant.carrying) {
      g.save();
      g.translate(len * 0.58, 0);
      g.rotate(-0.45);
      g.fillStyle = pal.grain;
      g.beginPath();
      g.ellipse(0, 0, len * 0.2, len * 0.14, 0, 0, FULL_TURN);
      g.fill();
      g.fillStyle = pal.grainLight;
      g.beginPath();
      g.ellipse(-len * 0.05, -len * 0.05, len * 0.1, len * 0.06, 0, 0, FULL_TURN);
      g.fill();
      g.restore();
    }
    g.restore();
  }

  function drawPheromones(ctx, cssW, cssH) {
    const off = ensureOffscreen();
    if (!off) return;
    const image = off.createImageData(WORLD_W, WORLD_H);
    const data = image.data;
    const food = world.foodGrid;
    const home = world.homeGrid;
    for (let i = 0; i < food.length; i += 1) {
      const f = Math.min(235, food[i] * 95);
      const h = Math.min(150, home[i] * 72);
      const p = i * 4;
      data[p] = f + h * 0.35;
      data[p + 1] = f * 0.62 + h * 0.4;
      data[p + 2] = h * 0.95;
      data[p + 3] = Math.max(f, h);
    }
    off.putImageData(image, 0, 0);
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(offscreen, 0, 0, cssW, cssH);
    ctx.restore();
  }

  function draw() {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    const cssW = canvasEl.clientWidth;
    const cssH = canvasEl.clientHeight;
    if (!cssW || !cssH) return;
    const pal = palettes[mode] || palettes.dark;
    const sx = cssW / WORLD_W;
    const sy = cssH / WORLD_H;
    const px = (x) => x * sx;
    const py = (y) => y * sy;

    const terrain = ensureTerrain(pal);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrain, 0, 0, cssW, cssH);

    if (showPheromones) drawPheromones(ctx, cssW, cssH);

    // Rocks: faceted slabs with cast shadows, clipped speckles and cracks.
    world.obstacles.forEach((rock, i) => drawRock(ctx, rock, i, px, py, sx, sy, pal));

    // Food piles: contact shadow, soft base, individual rotated grains.
    world.foodSources.forEach((source, s) => {
      if (source.amount > 0) drawFoodSource(ctx, source, s, px, py, sx, pal);
    });

    drawNest(ctx, px, py, sx, pal);

    // Ants: segmented bodies with legs and antennae, crumb when carrying.
    world.ants.forEach((ant, i) => drawAnt(ctx, ant, i, px, py, sx, pal));
  }

  function resizeCanvas() {
    if (!canvasEl || !wrapEl) return;
    const width = wrapEl.clientWidth;
    if (!width) return;
    const height = Math.round((width * WORLD_H) / WORLD_W);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    const ctx = canvasEl.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvasEl.style.height = `${height}px`;
    draw();
  }

  // --- Simulation loop --------------------------------------------------

  let rafId = null;
  let lastTs = 0;
  let accumulator = 0;
  let lastStatsAt = 0;

  function frame(ts) {
    rafId = requestAnimationFrame(frame);
    if (!lastTs) lastTs = ts;
    const dtMs = Math.min(100, ts - lastTs);
    lastTs = ts;
    if (playing) {
      accumulator += (dtMs / 1000) * BASE_STEPS_PER_SEC * speed;
      const steps = Math.min(300, Math.floor(accumulator));
      if (steps > 0) {
        accumulator -= steps;
        stepWorld(world, steps);
      }
      if (ts - lastStatsAt > 150) {
        lastStatsAt = ts;
        stats = getStats(world);
      }
    }
    draw();
  }

  let observer = null;
  onMount(() => {
    resizeCanvas();
    if (wrapEl && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => resizeCanvas());
      observer.observe(wrapEl);
    }
    rafId = requestAnimationFrame(frame);
  });
  onDestroy(() => {
    if (rafId) cancelAnimationFrame(rafId);
    if (observer) observer.disconnect();
  });

  // --- Pointer tools ----------------------------------------------------

  function pointerToWorld(event) {
    const rect = canvasEl.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * WORLD_W,
      y: ((event.clientY - rect.top) / rect.height) * WORLD_H,
    };
  }

  function applyTool(event) {
    const { x, y } = pointerToWorld(event);
    if (tool === 'food') {
      addFood(world, x, y, 4);
    } else if (tool === 'rock') {
      addObstacle(world, x, y, 5);
    } else {
      removeAt(world, x, y);
    }
    stats = getStats(world);
    draw();
  }

  function onPointerDown(event) {
    painting = true;
    applyTool(event);
  }

  function onPointerMove(event) {
    if (painting) applyTool(event);
  }

  function endPainting() {
    painting = false;
  }

  function toggleMode() {
    mode = mode === 'light' ? 'dark' : 'light';
    const root = document.documentElement;
    root.classList.add('theme-switching');
    root.setAttribute('data-mode', mode);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
    draw();
  }
</script>

<div class="flex min-h-screen flex-col bg-canvas font-mono text-ink">
  <header class="border-b border-line bg-canvas px-3 py-2.5 sm:px-5">
    <div class="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
      <div class="flex min-w-0 items-center gap-2.5">
        <Bug class="h-4 w-4 shrink-0" />
        <span class="text-sm font-semibold sm:text-base">ant-society</span>
        <span class="hidden text-xs text-ink-faint md:inline">| Pheromones in. Routes out. Nobody is in charge.</span>
      </div>
      <Button variant="secondary" size="sm" class="px-2" on:click={toggleMode} aria-label="Toggle color mode" title="Toggle light / dark">
        {#if mode === 'light'}
          <Moon class="h-3.5 w-3.5" />
        {:else}
          <Sun class="h-3.5 w-3.5" />
        {/if}
      </Button>
    </div>
  </header>

  <main class="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 px-3 py-4 sm:px-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
    <div class="contents lg:flex lg:col-start-1 lg:row-start-1 lg:flex-col lg:gap-4">
      <section class="order-1 rounded-ui border border-line bg-surface p-3.5 lg:order-none" aria-label="Speed and playback">
        <h2 class="mb-2.5 text-xs font-semibold uppercase tracking-wider">Time</h2>
        <Button variant="primary" size="sm" full on:click={togglePlaying}>
          {#if playing}
            <Pause class="h-3.5 w-3.5" />
            <span>Pause the colony</span>
          {:else}
            <Play class="h-3.5 w-3.5" />
            <span>Let them loose</span>
          {/if}
        </Button>
        <div class="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Simulation speed">
          {#each speedOptions as option}
            <Button
              variant={speed === option.value ? 'primary' : 'secondary'}
              size="sm"
              class="min-h-9 flex-1 px-2"
              aria-pressed={speed === option.value}
              on:click={() => setSpeed(option.value)}
            >
              <span>{option.label}</span>
            </Button>
          {/each}
        </div>
        <p class="mt-2 text-xs leading-relaxed text-ink-faint">
          Slow down to 0.25x and watch one ant hesitate at a trail fork. Jump to 8x to let a whole afternoon of foraging happen before your coffee cools.
        </p>
      </section>

      <section class="order-4 rounded-ui border border-line bg-surface p-3.5 lg:order-none" aria-label="Colony controls">
        <h2 class="mb-2.5 text-xs font-semibold uppercase tracking-wider">Colony</h2>
        <div class="space-y-2.5">
          <SelectField label="Population" variant="boxed" size="sm" options={antOptions} bind:value={antCount} on:change={onAntCountChange} />
          <SelectField label="Pheromone fade" variant="boxed" size="sm" options={evaporationOptions} bind:value={evaporationId} on:change={onEvaporationChange} />
        </div>
        <Button
          variant="secondary"
          size="sm"
          full
          class="mt-3 min-h-9"
          aria-pressed={showPheromones}
          on:click={() => { showPheromones = !showPheromones; persistSettings(); }}
        >
          <span>{showPheromones ? 'Pheromones: visible' : 'Pheromones: hidden'}</span>
        </Button>
        <Button variant="secondary" size="sm" full class="mt-2 min-h-9" on:click={newColony}>
          <RotateCcw class="h-3.5 w-3.5" />
          <span>Found a new colony</span>
        </Button>
        <p class="mt-2 text-xs leading-relaxed text-ink-faint">
          Fast fade forgets exhausted piles quickly. Slow fade keeps old highways glowing long after the food is gone.
        </p>
      </section>

      <section class="order-3 rounded-ui border border-line bg-surface p-3.5 lg:order-none" aria-label="Map tools">
        <h2 class="mb-2.5 text-xs font-semibold uppercase tracking-wider">Tools for the map</h2>
        <div class="flex gap-1.5" role="group" aria-label="Map tool">
          <Button variant={tool === 'food' ? 'primary' : 'secondary'} size="sm" class="min-h-10 flex-1 px-2" aria-pressed={tool === 'food'} on:click={() => (tool = 'food')}>
            <Apple class="h-3.5 w-3.5" />
            <span>Food</span>
          </Button>
          <Button variant={tool === 'rock' ? 'primary' : 'secondary'} size="sm" class="min-h-10 flex-1 px-2" aria-pressed={tool === 'rock'} on:click={() => (tool = 'rock')}>
            <Mountain class="h-3.5 w-3.5" />
            <span>Rock</span>
          </Button>
          <Button variant={tool === 'erase' ? 'primary' : 'secondary'} size="sm" class="min-h-10 flex-1 px-2" aria-pressed={tool === 'erase'} on:click={() => (tool = 'erase')}>
            <Eraser class="h-3.5 w-3.5" />
            <span>Erase</span>
          </Button>
        </div>
        <p class="mt-2 text-xs leading-relaxed text-ink-faint">
          Draw with a finger or a mouse: sprinkle food and watch scouts find it, or wall a trail off with rocks and watch a detour become the new highway.
        </p>
      </section>
    </div>

    <div class="contents lg:flex lg:col-start-2 lg:row-start-1 lg:flex-col lg:gap-4">
      <section class="order-2 rounded-ui border border-line bg-surface p-3.5 lg:order-none" aria-label="Simulation map">
        <div class="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h2 class="text-xs font-semibold uppercase tracking-wider">The valley</h2>
          <span class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-faint tabular-nums">
            <span>stored <strong class="text-ink">{stats.storedFood}</strong></span>
            <span>foraging <strong class="text-ink">{stats.searching}</strong></span>
            <span>carrying <strong class="text-ink">{stats.returning}</strong></span>
          </span>
        </div>
        <div bind:this={wrapEl} class="w-full">
          <canvas
            bind:this={canvasEl}
            class="block h-auto w-full touch-none rounded-ui border border-line"
            aria-label="Live ant colony simulation map. Amber trails lead to food, blue trails lead home to the nest on the left. Use the Food, Rock and Erase tool buttons, then tap or drag on the map to apply the selected tool."
            on:pointerdown={onPointerDown}
            on:pointermove={onPointerMove}
            on:pointerup={endPainting}
            on:pointerleave={endPainting}
            on:pointercancel={endPainting}
          ></canvas>
        </div>
        <div class="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-ink-faint">
          <Badge tone="accent">amber = food trail</Badge>
          <Badge tone="info">blue = home trail</Badge>
          <Badge tone="warning">crumb = carrying</Badge>
          <span class="tabular-nums">food left in the valley: {stats.foodLeft} · trips delivered: {stats.delivered}</span>
        </div>
      </section>

      <section class="order-5 rounded-ui border border-line bg-surface p-3.5 lg:order-none" aria-label="What to watch for">
        <h2 class="mb-2.5 text-xs font-semibold uppercase tracking-wider">What to watch for</h2>
        <ul class="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-soft">
          <li>No ant has the map. Each one smells three points ahead, steps toward the stronger smell, and lays a little of its own. That is the whole intelligence: stigmergy, messages left in the environment.</li>
          <li>Carriers deposit the strong amber trail on the way home, so the shortest working route collects the most traffic and the most scent. Positive feedback does the routing.</li>
          <li>Evaporation is forgetting on purpose. When a pile runs out, its trail fades, scouts wander off it, and the colony finds the next source without anyone issuing orders.</li>
          <li>Try breaking a highway with the rock tool, or erasing a food pile, and wait a few seconds at 4x. The detour is never planned. It just wins.</li>
        </ul>
      </section>
    </div>
  </main>

  <footer class="px-5 pb-4 text-center text-xs text-ink-faint">
    A simulation of Dorigo-style ant colony behavior, running entirely in your browser. No real ants were consulted.
  </footer>

  <Toaster position="bottom-right" />
</div>
