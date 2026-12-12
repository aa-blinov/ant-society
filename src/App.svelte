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
      ground: '#2e2a23',
      rock: '#6f5b45',
      nest: '#a07c50',
      nestHole: '#453322',
      antSearch: '#ead9ae',
      antReturn: '#f5b93f',
      foodBase: 'rgba(232, 166, 60, 0.55)',
      grain: '#e8a63c',
    },
    light: {
      ground: '#ead9ac',
      rock: '#9c8461',
      nest: '#8a6b45',
      nestHole: '#5c4630',
      antSearch: '#43331d',
      antReturn: '#c9821e',
      foodBase: 'rgba(185, 125, 22, 0.5)',
      grain: '#b97d16',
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
    ctx.globalAlpha = 0.9;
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

    ctx.fillStyle = pal.ground;
    ctx.fillRect(0, 0, cssW, cssH);

    if (showPheromones) drawPheromones(ctx, cssW, cssH);

    // Rocks
    ctx.fillStyle = pal.rock;
    for (const rock of world.obstacles) {
      ctx.fillRect(px(rock.x), py(rock.y), rock.w * sx, rock.h * sy);
    }

    // Food piles: a soft base plus individual grains, denser when rich.
    for (let s = 0; s < world.foodSources.length; s += 1) {
      const source = world.foodSources[s];
      if (source.amount <= 0) continue;
      ctx.fillStyle = pal.foodBase;
      ctx.beginPath();
      ctx.arc(px(source.x), py(source.y), Math.max(3, source.radius * sx * 1.5), 0, Math.PI * 2);
      ctx.fill();
      const rng = mulberry32(Math.floor(source.x * 131 + source.y * 17 + s * 997));
      const grains = Math.min(26, Math.ceil(source.amount / 4));
      ctx.fillStyle = pal.grain;
      for (let g = 0; g < grains; g += 1) {
        const gx = px(source.x + (rng() - 0.5) * source.radius * 2.4);
        const gy = py(source.y + (rng() - 0.5) * source.radius * 2.4);
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(1.2, sx * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nest mound with its mouth.
    ctx.fillStyle = pal.nest;
    ctx.beginPath();
    ctx.arc(px(world.nest.x), py(world.nest.y), world.nest.radius * sx * 1.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.nestHole;
    ctx.beginPath();
    ctx.arc(px(world.nest.x), py(world.nest.y), world.nest.radius * sx * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Ants: pale when searching, amber with a crumb when carrying.
    const antR = Math.max(1.3, sx * 0.34);
    for (const ant of world.ants) {
      ctx.fillStyle = ant.state === 'returning' ? pal.antReturn : pal.antSearch;
      ctx.beginPath();
      ctx.arc(px(ant.x), py(ant.y), antR, 0, Math.PI * 2);
      ctx.fill();
      if (ant.carrying) {
        ctx.fillStyle = pal.grain;
        ctx.beginPath();
        ctx.arc(px(ant.x + Math.cos(ant.angle) * 0.9), py(ant.y + Math.sin(ant.angle) * 0.9), Math.max(1, sx * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    }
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
      <section class="order-1 rounded-ui border border-line bg-surface p-3.5 lg:col-start-1 lg:row-start-1" aria-label="Speed and playback">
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

      <section class="order-4 rounded-ui border border-line bg-surface p-3.5 lg:col-start-1 lg:row-start-2" aria-label="Colony controls">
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

      <section class="order-3 rounded-ui border border-line bg-surface p-3.5 lg:col-start-1 lg:row-start-3" aria-label="Map tools">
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

      <section class="order-2 rounded-ui border border-line bg-surface p-3.5 lg:col-start-2 lg:row-start-1" aria-label="Simulation map">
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
          <span class="tabular-nums">food left in the valley: {stats.foodLeft} · trips delivered: {stats.delivered}</span>
        </div>
      </section>

      <section class="order-5 rounded-ui border border-line bg-surface p-3.5 lg:col-start-2 lg:row-start-2" aria-label="What to watch for">
        <h2 class="mb-2.5 text-xs font-semibold uppercase tracking-wider">What to watch for</h2>
        <ul class="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-soft">
          <li>No ant has the map. Each one smells three points ahead, steps toward the stronger smell, and lays a little of its own. That is the whole intelligence: stigmergy, messages left in the environment.</li>
          <li>Carriers deposit the strong amber trail on the way home, so the shortest working route collects the most traffic and the most scent. Positive feedback does the routing.</li>
          <li>Evaporation is forgetting on purpose. When a pile runs out, its trail fades, scouts wander off it, and the colony finds the next source without anyone issuing orders.</li>
          <li>Try breaking a highway with the rock tool, or erasing a food pile, and wait a few seconds at 4x. The detour is never planned. It just wins.</li>
        </ul>
      </section>
  </main>

  <footer class="px-5 pb-4 text-center text-xs text-ink-faint">
    A simulation of Dorigo-style ant colony behavior, running entirely in your browser. No real ants were consulted.
  </footer>

  <Toaster position="bottom-right" />
</div>
