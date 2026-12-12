# Product

<!-- impeccable:product-schema 1 -->

## Platform

Web. A single-page simulation that runs entirely in the browser and is published on GitHub Pages. The colony lives in a canvas; nothing leaves the device, and no server or model API is involved.

## Users

Anyone who finds emergent behavior satisfying to watch, plus the curious who have heard words like stigmergy, pheromone or ant colony optimization and want to see them work instead of reading about them. Phone visitors are first-class: the layout reorders so the speed controls and the map come first.

## Product Purpose

Ant Society makes self-organization legible: a colony of ants with no leader, no map and no plan produces highways, detours and collective memory purely from local sensing, deposit and evaporation. Success is a visitor who arrives, speeds time up, breaks a trail with a rock, and stays to watch the detour become the new highway.

## Positioning

Real ant colonies route food through pheromone trails (the double-bridge experiments with Argentine ants are the classic demonstration), and Dorigo turned that mechanism into Ant System, the first ant colony optimization algorithm. Ant Society transplants the same loop — sense, steer, deposit, evaporate — into a visible valley with a nest, food piles and rocks, so the feedback that is usually abstract becomes something you can paint on, break and re-grow. It is a toy with honest mechanics, not a game with scripted behavior.

## Operating Context

The visitor opens the page and the colony is already foraging. They slow time to watch one ant's sensors, speed it up to see highways form, drop food somewhere new, wall off a route, erase a pile, and read the stored-food counter climb. Everything happens in one sitting, on desktop or phone, with no account and no setup.

## Capabilities and Constraints

Confirmed capabilities:

- Emergent foraging on two pheromone grids (food and home), with three-sensor steering, state-dependent deposit strength and per-step evaporation.
- Time controls from pause and 0.25x up to 8x, applied through a frame accumulator so slow speeds stay smooth instead of stuttering.
- Pointer tools for food, rocks and erasure, driven by the same pure verbs the tests exercise; painting works with mouse or touch without scrolling the page.
- Population (60 to 360) and evaporation presets applied live or on rebuild; pheromone overlay toggle; new-colony reseed.
- Responsive layout: on narrow screens the Time panel and the valley come first, controls keep at least 36-40px touch targets, and the canvas follows container width at capped device pixel ratio.
- Seeded determinism: the same seed and settings replay the same colony, which is what makes the unit tests possible.

Constraints that future work must preserve:

- No global intelligence. Ants must never pathfind, share positions or read the food list to aim at it; routes may only emerge from sensing deposited pheromone. The moment an ant cheats, the product's point is gone.
- Evaporation is not a bug to tune away. Fading is forgetting, and forgetting is what lets the colony abandon exhausted piles and explore; presets change its rate, never remove it.
- The map is the interface. Painting food and rocks is a core interaction, not a debug feature, and it must stay usable with a finger on a phone.
- Settings persist (seed, speed, population, fade, overlay, theme); the live colony itself does not. A reload replays the same seed fresh rather than pretending to restore a saved afternoon.

Explicitly not built, and not to be assumed: real ant species simulation fidelity (brood, queens, species-specific castes), multi-colony warfare, terrain beyond rocks, sound, accounts or sharing, and any use as an actual solver for user-supplied optimization problems.

## Brand Commitments

The name Ant Society in the top bar (`ant-society`) with the descriptor "Pheromones in. Routes out. Nobody is in charge." The voice is plain and a little dry: buttons say "Pause the colony" and "Found a new colony", patterns are named as the literature names them (stigmergy, evaporation). Amber means food and blue means home everywhere trails appear, matching the in-page legend.

## Evidence on Hand

Real and verifiable in this repository: the running simulator (`src/App.svelte` on `@monos/ui`), the pure colony model and its unit tests (`tests/ant-society.test.mjs`, 9 checks including seeded determinism and pickup/delivery balance), the production build into `dist/`, screenshots in `docs/screenshots/main.png` and `docs/screenshots/mobile.png`, and the deployed site at <https://aa-blinov.github.io/ant-society/>. Behavior references follow Dorigo and Stützle's ant colony optimization literature, summarized in `docs/architecture.md`.

Not on hand, and not to be invented: any claim that this models a particular real species' behavior in detail, measured convergence results against benchmark problems, or user counts. There is no telemetry in the product.

## Product Principles

1. **Local rules, global patterns.** Everything interesting must fall out of sensing and depositing; no hidden routing.
2. **Forgetting is a feature.** Trails fade on purpose so the colony can change its mind.
3. **Hands on the world.** The visitor edits the valley directly (food, rocks, erasures) instead of watching a recording.
4. **Time is a dial, not a toggle.** Slow enough to see a decision, fast enough to see a civilization.
5. **Built on the house kit.** Chrome comes from `@monos/ui`; the colony engine stays framework-free underneath so Node tests pin its semantics.

## Accessibility & Inclusion

The map carries an aria-label describing the simulation and how the tools work, every action is a real button reachable by keyboard, speed and tool state are exposed with aria-pressed, and stats are text, not color alone. Known limits, stated honestly: the canvas itself is visual by nature (the text stats and the "What to watch for" panel carry the same information in words), and touch targets follow the kit's small-button sizes with a minimum height on the time and tool controls.
