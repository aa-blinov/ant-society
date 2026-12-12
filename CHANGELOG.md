# Changelog

All notable changes to Ant Society. Versions are ordered newest first.

## [Unreleased]

## 0.1.0 (2026-12-12)

### Added

- Anthill simulator with emergent routing: ants sense three pheromone points ahead, follow the stronger trail (amber food, blue home), deposit state-dependent pheromone, and evaporation forgets exhausted routes. No ant has the map; highways, detours and collective memory emerge from deposit plus decay.
- Time controls from pause through 0.25x to 8x via a frame accumulator, population sizes from 60 to 360 ants, and three pheromone fade presets applied live.
- Pointer tools that paint food piles, rocks and erasures straight onto the valley with mouse or finger, with the colony re-routing around whatever you build.
- Phone-first layout: on narrow screens the Time panel and the valley come first, touch targets stay thumbable, and the canvas resolution follows device pixel ratio.
- Seeded determinism (same seed replays the same colony), settings persistence across visits, and unit tests for trails, evaporation, pickup/delivery balance and map editing. Built on the house `@monos/ui` kit with light/dark themes, GitHub Pages deployment, and the house-standard repository layout from day one.
