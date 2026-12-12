# Changelog

All notable changes to Ant Society. Versions are ordered newest first.

## [Unreleased]

### Changed

- Realistic valley rendering: baked seeded soil texture (patches, pebbles, cracks, dry grass, twigs), faceted rocks with contact shadows and scree, a nest mound with excavated pellets, denser food grain piles, and top-down segmented ants with animated tripod-gait legs, antennae and a crumb carried ahead of carriers. Simulation logic unchanged.

### Fixed

- Desktop layout: Colony and Tools panels stack directly under Time at the top of the left column again instead of landing below the tall valley row; the phone order (Time, valley, tools) is unchanged.

## 0.1.0 (2026-12-12)

### Added

- Anthill simulator with emergent routing: ants sense three pheromone points ahead, follow the stronger trail (amber food, blue home), deposit state-dependent pheromone, and evaporation forgets exhausted routes. No ant has the map; highways, detours and collective memory emerge from deposit plus decay.
- Time controls from pause through 0.25x to 8x via a frame accumulator, population sizes from 60 to 360 ants, and three pheromone fade presets applied live.
- Pointer tools that paint food piles, rocks and erasures straight onto the valley with mouse or finger, with the colony re-routing around whatever you build.
- Phone-first layout: on narrow screens the Time panel and the valley come first, touch targets stay thumbable, and the canvas resolution follows device pixel ratio.
- Seeded determinism (same seed replays the same colony), settings persistence across visits, and unit tests for trails, evaporation, pickup/delivery balance and map editing. Built on the house `@monos/ui` kit with light/dark themes, GitHub Pages deployment, and the house-standard repository layout from day one.
