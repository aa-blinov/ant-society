# AGENTS.md — agent context for `ant-society`

Ant Society is an anthill simulator with distributed intelligence: ants sense three pheromone points ahead, steer toward the stronger signal, deposit their own trail (faint home smell outbound, strong food smell on the way back), and evaporation forgets exhausted routes. The visitor controls time (pause, 0.25x to 8x), paints food, rocks and erasures onto the valley, and watches highways emerge, bend around obstacles and fade when a pile runs out.

## Run / build / test

```bash
npm ci                            # install from the committed lockfile (Node >= 20)
npm run dev                       # Vite dev server
npm test                          # node tests/ant-society.test.mjs
npm run check                     # svelte-check over src/**/*.svelte
npm run build                     # production build into dist/
npm run preview                   # serve the production build locally
python ../golden-repo/scripts/housecheck.py --strict .   # house standard check
```

On this machine the sibling `golden-repo` directory is empty and the standard lives in `../_ref/golden-repo`, so the local command is `python ../_ref/golden-repo/scripts/housecheck.py --strict .`. In CI the pinned `house-style` workflow runs the same checker from `aa-blinov/golden-repo`.

## Where things live

| Path | What it is |
| --- | --- |
| `src/lib/ants.js` | Pure colony model: seeded world, two pheromone grids, sensor steering, deposit and evaporation, pickup/delivery bookkeeping, map-editing verbs. No DOM. |
| `src/App.svelte` | The browser shell on `@monos/ui`: canvas renderer (baked soil terrain, heat-map overlay, segmented ants, faceted rocks, nest, food), RAF time loop with speed accumulator, pointer tools, panels, settings persistence. |
| `src/app.css` | Kit styles import plus Tailwind directives and the theme-switch guard. |
| `src/main.js` | Mounts `App.svelte`. Nothing else. |
| `tests/ant-society.test.mjs` | Plain-Node unit tests: determinism, deposits, evaporation, pickup, delivery, pickup/delivery balance, bounds, map editing. |

## Commands

- `npm run dev` starts the Vite dev server.
- `npm test` runs the unit tests directly with Node, no bundling.
- `npm run check` runs `svelte-check`.
- `npm run build` produces the production bundle in `dist/` for GitHub Pages.

## Traps

- **No ant may know the map.** Steering reads only the three sensor samples of the relevant grid. The moment an ant aims at a food source directly (pathfinding, shared positions, a global "nearest food" helper), self-organization is faked and `PRODUCT.md` principle 1 is broken. Trails must emerge from deposit plus evaporation, as in Dorigo's Ant System.
- **Deposit asymmetry is the routing.** Searching ants deposit the faint home pheromone and follow food; carriers deposit food pheromone 4x stronger and follow home. Flattening these into one grid or equal deposits destroys the positive feedback that converges routes on the shorter path (the double-bridge effect).
- **Evaporation runs every step, before ants move.** `stepWorld` decays both grids first, then steps ants. Moving decay after ants, or making it conditional on visibility, changes trail lifetimes and breaks the "fast fade forgets exhausted piles" behavior the tests pin.
- **Speed is an accumulator, not a step multiplier on a timer.** The RAF loop adds `dt * 60 * speed` steps and floors them, capped at 300 per frame. At 0.25x this yields smooth periodic single steps; replacing it with `setInterval` reintroduces stutter and drift on slow devices.
- **The world is not persisted, the settings are.** Only seed, speed, population, fade, overlay visibility and theme go to localStorage. Reloading rebuilds the seeded world fresh. Do not "fix" this by serializing Float32Array grids; replay-from-seed is the design.
- **Mobile order is a contract.** On narrow screens the order is Time, Valley, Tools, Colony, explainer: the two column wrappers use `display: contents` below the large breakpoint, so the sections' `order-*` utilities govern the phone flow, while desktop (where the wrappers become flex stacks) anchors both columns to the top. The Time panel and canvas must stay the first screen on a phone; do not restructure the main grid into wrappers that bury the canvas again, and do not reintroduce per-section `lg:col-start/row-start` placement, which pushed Colony below the tall valley row.
- **The canvas is interactive, so it takes no `role="img"`.** svelte-check warns on that combination and the ship bar is 0 errors / 0 warnings. The canvas carries an aria-label describing the tools instead.
- **Pointer painting must not scroll.** The canvas uses `touch-none` and pointer events (`pointerdown/move/up`); switching to mouse-only events breaks finger painting on phones.
- **`@monos/ui` is pinned to a commit**, deliberately: `"@monos/ui": "github:aa-blinov/monos-ui#78158dc01b46833d3f8b56b0922babf1985eaf91"` (the 2.1.0 tree the siblings were built against). Unpinned, CI's npm re-resolves git-head metadata and upstream's newer dev tree (tailwind v4 in devDependencies against a `^3.4.0` peer) fails `npm ci` with ERESOLVE. Bump the pin deliberately, with a build and CI run to prove it. Locally, install with `npm install --allow-git all` if your npm refuses git dependencies.
- **Reach for a kit component before hand-rolling.** Custom markup stays for the canvas and speed-row composition; a second lookalike select next to a kit one is a defect.

## Style / safety rails

- **Comments explain *why*, never *what*.**
- **No emojis**, in any file. The house style bans them and the checker fails the build.
- **Keep `src/lib/ants.js` DOM-free and clock-free** (step counts and the seeded RNG are the only time) so `npm test` runs under plain Node.
- **Simulation honesty.** This is a Dorigo-style model of foraging, labeled as such in the footer; never claim it reproduces a particular species or solves benchmark problems.
