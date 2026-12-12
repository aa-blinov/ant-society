# Ant society

A browser anthill where nobody is in charge. Thousands of blind-simple ants smell three points ahead, follow the stronger pheromone, lay a little of their own, and the colony’s highways emerge on their own. Drop food, wall a trail off with rocks, erase a pile, and watch the routes re-form.

[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Live site](https://img.shields.io/badge/live_site-GitHub_Pages-blue)](https://aa-blinov.github.io/ant-society/)

---

## Quick start

Hosted version: <https://aa-blinov.github.io/ant-society/> — it opens on a live colony (120 ants, three food piles, two rocks). Give it a few seconds at 1x, or jump straight to 8x and watch amber highways appear. It works with a finger as well as a mouse.

From a clean machine, with Node 20 or newer:

```bash
npm install
npm run dev
```

Then open the local URL Vite prints (usually http://localhost:5173). The production build is `npm run build` into `dist/`, and `npm run preview` serves that build locally.

## What it does

- **Stigmergy, live.** No ant has the map. Each one has three smell sensors (ahead-left, center, ahead-right), steers toward the strongest signal, and deposits pheromone as it walks. Routes, detours and highways are emergent side effects, not instructions.
- **Two smells, two jobs.** Searching ants lay the faint blue home trail and follow the strong amber food trail. Carriers coming back with food lay amber hard, which is the positive feedback that lets the shorter working route win, a nod to the double-bridge experiments with real Argentine ants.
- **Forgetting on purpose.** Every step evaporates a slice of every trail. When a pile runs out, its highway fades and the colony wanders off to find the next source. Fade presets run from slow (old highways glow for ages) to fast (the colony forgets quickly and explores more).
- **Time controls.** Pause, or run at 0.25x to watch a single ant hesitate at a fork, up to 8x to compress an afternoon of foraging into seconds. Speeds are remembered between visits.
- **Hands on the map.** The Food, Rock and Erase tools paint straight onto the valley with mouse or finger: sprinkle a new pile, wall off a highway, delete what you built. The colony notices within seconds and re-routes.
- **Phone-first where it counts.** On a narrow screen the order is Time, then the valley, then the tools, so the simulation and its speed controls are the first thing on screen. Canvas resolution follows the device pixel ratio (capped at 2), and drawing uses pointer events, so touch never scrolls the page while you paint.
- **Light and dark themes.** Built from the house `@monos/ui` kit (gruvbox theme), remembered across visits.

## Screenshots

| Colony highways after a few seconds at 8x | Mobile layout: time controls, then the valley |
| :---: | :---: |
| ![Ant Society map with amber pheromone trails between nest, rocks and food piles](docs/screenshots/main.png) | ![Ant Society on a phone-width screen with speed controls above the map](docs/screenshots/mobile.png) |

## Configuration

| Option | Default | What it does |
| --- | --- | --- |
| Speed | 1x (0.25x to 8x) | Simulation steps per real second, via a frame accumulator. |
| Population | 120 ants (60 to 360) | Colony size; rebuilds the world with the same seed. |
| Pheromone fade | Normal (slow, normal, fast) | Evaporation rate per step for both trail grids. |
| Pheromones visible | On | Toggles the heat-map overlay under the ants. |
| Tools | Food | Paint food piles, rocks or erasures onto the map. |

## How it works

All colony logic is a pure module, `src/lib/ants.js`, driven by a seeded RNG and explicit step counts: `createWorld` lays out nest, food and rocks on a 120x80 pheromone grid pair (food and home), `stepWorld` evaporates both grids then moves every ant (sense three points, steer, deposit, pick up or deliver), and `addFood`, `addObstacle` and `removeAt` are the map-editing verbs the pointer tools call. `src/App.svelte` is the browser shell: a requestAnimationFrame loop steps the world at 60 steps per second times your speed choice, rasterizes the pheromone grids into a smoothed heat map over a baked soil-texture valley, and paints segmented ants, faceted rocks, the nest mound and food grains on top. This is the Dorigo Ant System loop (deposit, follow, evaporate) with a visible valley instead of a graph; the derivation and the double-bridge story are in `docs/architecture.md`.

## Development

```bash
npm ci              # bootstrap, from the committed lockfile
npm test            # unit tests for trails, pickups, delivery and determinism
npm run check       # svelte-check over the Svelte sources
npm run build       # production build into dist/
npm run dev         # local development server
```

Before opening a pull request, also run the house-standard check from the `golden-repo` checkout (see `AGENTS.md`). CI runs the tests, the check and the build on every push and pull request; GitHub Pages deploys `dist/` from `main`.

## License

[MIT](LICENSE), © Alexander Blinov.
