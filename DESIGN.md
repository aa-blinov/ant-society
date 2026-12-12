---
name: Ant Society
description: Visual system for Ant Society, built on the @monos/ui kit with the gruvbox theme in light and dark modes.
colors:
  canvas: "#282828"
  surface: "#3c3836"
  ink: "#ebdbb2"
  ink-soft: "#b1a491"
  line: "#504945"
  accent: "#83a598"
  danger: "#fb4934"
typography:
  body:
    fontFamily: "\"Medeo Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  title:
    fontFamily: "\"Medeo Mono\", ui-monospace, SFMono-Regular, monospace"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
rounded:
  md: "8px"
spacing:
  sm: "8px"
  md: "16px"
---

# Design system: Ant Society

## Overview

**Creative North Star: "A valley at dusk, seen from above"**

Ant Society is a colony workbench built entirely from the owner's `@monos/ui` kit, in the gruvbox theme, dark by default with a persisted light mode, exactly like its sibling projects. The map is the one loud surface: a warm soil-colored valley where amber food trails glow like river networks and the ants are sparks moving along them. Chrome stays quiet monospace around the canvas; the simulation's own colors (amber trails, blue home trails, orange grains) are the saturated signals, because they are the thing being watched.

Key characteristics:

- Built from kit components: Button, Badge, SelectField and Toaster.
- Bordered `bg-surface` panels on the `bg-canvas` ground; the valley sits in its own bordered canvas well.
- Trail color is a fixed vocabulary: amber means food, blue means home, repeated in the legend under the map.
- Flat chrome: no shadows. Depth comes from panel contrast plus the textured valley floor with its smoothed heat-map overlay.

## Colors

The kit's gruvbox tokens carry the chrome values (frontmatter shows the dark set; light mode swaps to the warm paper ramp). The valley palette is canvas-drawn and switches with the mode:

- **Valley floor** (gradient `#5b4630` to `#382a1d` dark, `#ecd9ab` to `#d9bc84` light): seeded soil texture with patches, pebbles, cracks, dry grass and twigs, baked once per seed into an offscreen terrain canvas.
- **Food trail** (amber, from the pheromone heat map): routes home-to-food, reinforced by carriers.
- **Home trail** (slate blue): the faint way back laid by searching ants.
- **Ants**: top-down segmented bodies (abdomen, thorax, head, six animated legs, antennae) in warm browns with a cast shadow; carriers hold a grain-colored crumb ahead of the head, which is the carrying signal.
- **Rocks** (tan blocks), **nest** (mound with a dark mouth), **food piles** (amber grain clusters whose density thins as the pile empties).

### Named rules

**The kit rule.** If a control exists in `@monos/ui`, Ant Society uses it instead of hand-rolling a lookalike. Custom markup stays for the canvas, the speed button row composition and the stats strip, which are product-shaped reads.

**The trail rule.** Amber is always food and blue is always home, in the map, the legend badges and the copy. No other element may borrow amber for decoration, or the vocabulary stops meaning anything.

## Typography

**Display Font:** Medeo Mono (the kit's monospace), bold for the wordmark
**Body Font:** Medeo Mono, ui-monospace fallback stack from the kit preset

Hierarchy, real values:

- **Wordmark:** 16-18px semibold — `ant-society` plus a faint descriptor.
- **Panel heading:** 12px semibold uppercase, tracked — Time, Colony, The Valley, What to watch for.
- **Stats:** tabular numbers everywhere (stored, foraging, carrying, trips), because these columns are compared by scanning.
- **Hints and legend:** 11-12px faint text under controls and the map.

## Layout

Two columns on wide screens: a 340px working column (Time, Colony, Tools stacked directly under each other from the top) and the flexible map column (valley, watch-for panel). Below the large breakpoint the column wrappers dissolve with `display: contents` and everything stacks in a deliberate order — Time first (pause and speeds), then the valley, then Tools, then Colony, then the explainer — so on a phone the simulation and its time controls are the first screen, matching the mobile screenshot. The canvas keeps a fixed 3:2 world aspect at any width and paints with pointer events and `touch-none`, so drawing never scrolls the page.

## Elevation & Depth

Flat, per the kit. No shadows in the chrome. Separation there is border plus surface contrast. Inside the valley, depth is drawn rather than shadowed by CSS: baked soil texture, contact shadows under rocks, nest and food, heat-map overlay, then ants on top. The play/pause button is the only filled primary in the Time panel; speed buttons are filled only for the active speed.

## Shapes

One radius strategy, the kit's: `rounded-ui` (8px) on panels, buttons, fields and the canvas well. Rocks are plain rectangles in world space. No other shapes are introduced; the bug, food, rock and eraser glyphs come from the kit's icon set.

## Components

### Time controls

A full-width primary play/pause button over a wrapping row of six speed buttons (0.25x to 8x), the active one filled and marked `aria-pressed`. Minimum 36px height so the row stays thumbable on phones.

### Map tools

Three toggle buttons (Food, Rock, Erase) with icons, the active tool filled. Painting happens on the canvas itself with pointer down and drag; each paint event calls the same pure verbs (`addFood`, `addObstacle`, `removeAt`) the tests cover.

### Valley panel

Header row with the panel title and live text stats (stored, foraging, carrying), the canvas, then a legend row: amber and blue badges plus food-left and trips-delivered counters in tabular figures.

### Panels

Colony settings are boxed kit selects (population, fade) plus full-width toggle and reseed buttons. The watch-for panel is a plain bulleted list in soft ink explaining stigmergy, feedback and forgetting where the patterns are visible.

## Do's and Don'ts

### Do:

- **Do** reach for a kit component first; hand-rolled controls need a reason the kit cannot cover.
- **Do** keep the trail vocabulary intact: amber food, blue home, legend always under the map.
- **Do** keep time controls and the valley first on phones; the order Time, Valley, Tools is a layout contract, not an accident.

### Don't:

- **Don't** recolor ants or trails decoratively; brown segmented bodies are the ants, and the crumb ahead of the head is the carrying signal, not styling.
- **Don't** add CSS shadows, gradients or camera effects to the page chrome; inside the valley, texture, contact shadows and the heat map are drawn on canvas, which is where atmosphere belongs.
- **Don't** shrink touch targets on the speed row or tools below finger size to save vertical space.
- **Don't** hide the pheromone overlay behind a default-off switch; trails are the product, ants alone are noise.
