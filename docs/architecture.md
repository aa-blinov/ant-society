# Architecture

Ant Society is a pure colony engine with a canvas shell that steps it. The engine knows sensors, deposits and evaporation; the shell knows frames, pixels and fingers. Time in the engine is a step count, which is what makes a whole afternoon of foraging testable in milliseconds and watchable at 8x.

## The model

`src/lib/ants.js` holds a 120x80 world with two pheromone grids (food and home) as `Float32Array`s, a nest, food sources with integer amounts, and rock obstacles. The RNG is a seeded mulberry32, so a world is fully described by its seed plus settings, and replaying is exact.

Each step has three beats. First, evaporation multiplies both grids by the fade rate (0.994 per step at the normal preset, roughly a two-second half-life at 1x), which is the forgetting mechanism Dorigo's Ant System uses to avoid premature convergence on stale routes. Second, every ant senses three points ahead (center, ±32 degrees at three cells) on the grid relevant to its state: searching ants read the food grid, carriers read the home grid. Steering turns toward the strongest sensor with a small bias, plus jitter that grows when no smell is present, which is what keeps isolated ants exploring. Third, the ant moves half a cell (turning sharply when blocked by a rock or the world edge), deposits pheromone (faint home smell outbound, strong food smell on the way back from a known source), and resolves interactions: touching a food source picks a unit up and flips the ant to returning, touching the nest banks it in the colony store and flips back to searching.

The asymmetry is the algorithm. Carriers depositing the strong amber trail is positive feedback: the route that works gets reinforced by everyone who uses it, and because shorter routes complete round trips sooner, they collect scent faster and win, the same differential path-length effect seen in Deneubourg's double-bridge experiments with Argentine ants. Evaporation closes the loop from the other side: when a pile empties, its trail fades below sensing threshold and scouts wander off it. Map editing (`addFood`, `addObstacle`, `removeAt`) uses the same world object, with guards that keep rocks off the nest mouth and food centers.

## The shell

`App.svelte` runs a requestAnimationFrame loop with an accumulator: each frame adds `dt * 60 * speed` steps and executes the floor, capped at 300 steps per frame so a backgrounded tab cannot spiral. Speeds from 0.25x to 8x are therefore smooth at both ends instead of bursty. Rendering draws the valley floor, then the pheromone heat map (both grids rasterized into a 120x80 offscreen canvas, upscaled with smoothing, amber for food and slate blue for home), then rocks, food grain clusters, the nest mound and the ants (pale when searching, amber with a crumb speck when carrying). A ResizeObserver keeps the canvas matched to its container at device pixel ratio capped at 2, and pointer events with `touch-none` let visitors paint food, rocks and erasures by finger or mouse. Settings (seed, speed, population, fade, overlay, theme) persist in localStorage; the colony itself is rebuilt from its seed on load.

## The biological original

This is a visualization of the Ant System loop from Dorigo, Maniezzo and Colorni (1991) and its biological source: Grassé's stigmergy (indirect communication mediated by the environment), the double-bridge experiments of Deneubourg and colleagues, and the Dorigo and Stützle handbook treatment where evaporation exists specifically to favor exploration of new areas over lock-in to the first decent route. Real ants navigate by polarized light, path integration and learned landmarks too; none of that is modeled here, deliberately. The point of the page is the minimal mechanism — sense, deposit, evaporate — because that mechanism alone already produces highways, shortest-path convergence and adaptive abandonment, which is the part worth watching.

## Stack: Svelte plus the house kit

Svelte owns rendering and the kit owns the look, which keeps the framework out of the colony: `src/lib/ants.js` stays plain dependency-free JavaScript that Node tests directly, including seeded replays. Vite is only the dev server and bundler for `dist/`, which GitHub Pages deploys; the relative `base` keeps that bundle working under the `/ant-society/` sub-path. The `@monos/ui` dependency is pinned to a specific commit (see `AGENTS.md`) after upstream's newer tree broke `npm ci` peer resolution in CI.
