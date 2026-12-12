// Pure anthill model: stigmergy instead of a boss. No ant knows the map;
// each one senses three points ahead, steers toward the stronger
// pheromone, deposits its own trail, and the colony's routes emerge from
// deposit plus evaporation the way Dorigo's Ant System describes.
// The RNG is seeded and time is just step counts, so tests replay whole
// afternoons of foraging deterministically.

export const WORLD_W = 120;
export const WORLD_H = 80;

export const EVAPORATION_PRESETS = [
  { id: 'slow', label: 'Slow fade', rate: 0.997 },
  { id: 'normal', label: 'Normal fade', rate: 0.994 },
  { id: 'fast', label: 'Fast fade', rate: 0.985 },
];

const SENSOR_DIST = 3;
const SENSOR_ANGLE = 0.55;
const ANT_SPEED = 0.5;
const DEPOSIT_HOME = 0.05;
const DEPOSIT_FOOD = 0.22;
const GRID_CAP = 4;
const TAU = Math.PI * 2;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rateFor(id) {
  return EVAPORATION_PRESETS.find((p) => p.id === id)?.rate ?? EVAPORATION_PRESETS[1].rate;
}

function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

function normalizeAngle(angle) {
  let a = angle % TAU;
  if (a > Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
}

export function createWorld({ seed = 1, antCount = 120, evaporationId = 'normal' } = {}) {
  const rng = mulberry32(seed);
  const nest = { x: 16, y: WORLD_H / 2, radius: 2.6 };
  const foodSources = [
    { x: 96, y: 18, amount: 140, radius: 2.2 },
    { x: 104, y: 52, amount: 100, radius: 2.2 },
    { x: 78, y: 68, amount: 90, radius: 2.0 },
  ];
  const obstacles = [
    { x: 52, y: 6, w: 10, h: 15 },
    { x: 58, y: 48, w: 12, h: 14 },
  ];
  const ants = [];
  for (let i = 0; i < antCount; i += 1) {
    const ring = 1 + rng() * 2.5;
    const angle = rng() * TAU;
    ants.push({
      x: nest.x + Math.cos(angle) * ring,
      y: nest.y + Math.sin(angle) * ring,
      angle: rng() * TAU,
      state: 'searching',
      carrying: false,
      speedFactor: 0.85 + rng() * 0.3,
    });
  }
  return {
    width: WORLD_W,
    height: WORLD_H,
    seed,
    rng,
    nest,
    foodSources,
    obstacles,
    ants,
    foodGrid: new Float32Array(WORLD_W * WORLD_H),
    homeGrid: new Float32Array(WORLD_W * WORLD_H),
    evaporationRate: rateFor(evaporationId),
    storedFood: 0,
    pickedUp: 0,
    delivered: 0,
    steps: 0,
  };
}

export function obstacleAt(world, x, y) {
  return world.obstacles.some((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
}

function sample(world, grid, x, y) {
  if (obstacleAt(world, x, y)) return 0;
  const cx = clamp(Math.floor(x), 0, world.width - 1);
  const cy = clamp(Math.floor(y), 0, world.height - 1);
  return grid[cy * world.width + cx];
}

function deposit(world, grid, x, y, amount) {
  const cx = clamp(Math.floor(x), 0, world.width - 1);
  const cy = clamp(Math.floor(y), 0, world.height - 1);
  const index = cy * world.width + cx;
  grid[index] = Math.min(GRID_CAP, grid[index] + amount);
}

export function decayPheromones(world) {
  const rate = world.evaporationRate;
  const food = world.foodGrid;
  const home = world.homeGrid;
  for (let i = 0; i < food.length; i += 1) {
    food[i] *= rate;
    home[i] *= rate;
  }
}

function steer(world, ant, grid) {
  const left = sample(world, grid, ant.x + Math.cos(ant.angle - SENSOR_ANGLE) * SENSOR_DIST, ant.y + Math.sin(ant.angle - SENSOR_ANGLE) * SENSOR_DIST);
  const center = sample(world, grid, ant.x + Math.cos(ant.angle) * SENSOR_DIST, ant.y + Math.sin(ant.angle) * SENSOR_DIST);
  const right = sample(world, grid, ant.x + Math.cos(ant.angle + SENSOR_ANGLE) * SENSOR_DIST, ant.y + Math.sin(ant.angle + SENSOR_ANGLE) * SENSOR_DIST);
  let turn = 0;
  if (center > left && center > right) {
    turn = 0;
  } else if (center > left) {
    turn = -0.25;
  } else if (center > right) {
    turn = 0.25;
  } else if (right > left) {
    turn = 0.5;
  } else if (left > right) {
    turn = -0.5;
  }
  const exploring = center === 0 && left === 0 && right === 0;
  const jitter = (world.rng() - 0.5) * (exploring ? 0.6 : 0.3);
  ant.angle = normalizeAngle(ant.angle + turn + jitter);
}

function stepAnt(world, ant) {
  const returning = ant.state === 'returning';
  steer(world, ant, returning ? world.homeGrid : world.foodGrid);

  const speed = ANT_SPEED * ant.speedFactor;
  const nx = ant.x + Math.cos(ant.angle) * speed;
  const ny = ant.y + Math.sin(ant.angle) * speed;

  if (nx < 0.5 || nx > world.width - 0.5 || ny < 0.5 || ny > world.height - 0.5) {
    ant.angle = normalizeAngle(Math.atan2(world.height / 2 - ant.y, world.width / 2 - ant.x) + (world.rng() - 0.5) * 1.2);
  } else if (obstacleAt(world, nx, ny)) {
    ant.angle = normalizeAngle(ant.angle + (world.rng() < 0.5 ? -1 : 1) * (1 + world.rng() * 1.2));
  } else {
    ant.x = nx;
    ant.y = ny;
  }

  // Outbound ants mark the way home faintly; carriers returning from a
  // known source mark the way to food strongly, which is the positive
  // feedback that lets a colony converge on the shorter route.
  deposit(world, returning ? world.foodGrid : world.homeGrid, ant.x, ant.y, returning ? DEPOSIT_FOOD : DEPOSIT_HOME);

  if (!returning) {
    for (const source of world.foodSources) {
      if (source.amount <= 0) continue;
      const dx = ant.x - source.x;
      const dy = ant.y - source.y;
      if (dx * dx + dy * dy <= (source.radius + 0.6) ** 2) {
        source.amount -= 1;
        ant.carrying = true;
        ant.state = 'returning';
        ant.angle = normalizeAngle(ant.angle + Math.PI + (world.rng() - 0.5) * 0.4);
        world.pickedUp += 1;
        break;
      }
    }
  } else {
    const dx = ant.x - world.nest.x;
    const dy = ant.y - world.nest.y;
    if (dx * dx + dy * dy <= world.nest.radius ** 2) {
      ant.carrying = false;
      ant.state = 'searching';
      ant.angle = normalizeAngle(ant.angle + Math.PI + (world.rng() - 0.5) * 0.4);
      world.delivered += 1;
      world.storedFood += 1;
    }
  }
}

export function stepWorld(world, steps = 1) {
  const count = Math.max(0, Math.floor(steps));
  for (let s = 0; s < count; s += 1) {
    decayPheromones(world);
    for (const ant of world.ants) stepAnt(world, ant);
    world.steps += 1;
  }
  return world;
}

export function addFood(world, x, y, amount = 60) {
  const cx = clamp(x, 1, world.width - 1);
  const cy = clamp(y, 1, world.height - 1);
  const existing = world.foodSources.find((source) => Math.hypot(source.x - cx, source.y - cy) <= 4);
  if (existing) {
    existing.amount += amount;
    return existing;
  }
  const source = { x: cx, y: cy, amount, radius: 2.1 };
  world.foodSources.push(source);
  return source;
}

export function addObstacle(world, x, y, size = 5) {
  const rect = {
    x: clamp(x - size / 2, 0, world.width - size),
    y: clamp(y - size / 2, 0, world.height - size),
    w: size,
    h: size,
  };
  const centerX = rect.x + size / 2;
  const centerY = rect.y + size / 2;
  if (Math.hypot(centerX - world.nest.x, centerY - world.nest.y) <= world.nest.radius + size) return null;
  if (world.foodSources.some((source) => Math.hypot(centerX - source.x, centerY - source.y) <= source.radius + size)) return null;
  world.obstacles.push(rect);
  return rect;
}

export function removeAt(world, x, y) {
  const rockIndex = world.obstacles.findIndex((o) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h);
  if (rockIndex >= 0) {
    world.obstacles.splice(rockIndex, 1);
    return 'rock';
  }
  const foodIndex = world.foodSources.findIndex((source) => Math.hypot(source.x - x, source.y - y) <= source.radius + 1.5);
  if (foodIndex >= 0) {
    world.foodSources.splice(foodIndex, 1);
    return 'food';
  }
  return null;
}

export function getStats(world) {
  let searching = 0;
  let returning = 0;
  for (const ant of world.ants) {
    if (ant.state === 'returning') returning += 1;
    else searching += 1;
  }
  let strongestFood = 0;
  for (let i = 0; i < world.foodGrid.length; i += 1) {
    if (world.foodGrid[i] > strongestFood) strongestFood = world.foodGrid[i];
  }
  const foodLeft = world.foodSources.reduce((sum, source) => sum + source.amount, 0);
  return {
    ants: world.ants.length,
    searching,
    returning,
    storedFood: world.storedFood,
    delivered: world.delivered,
    pickedUp: world.pickedUp,
    foodLeft,
    strongestFood,
    steps: world.steps,
  };
}
