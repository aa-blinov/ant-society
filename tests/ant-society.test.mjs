// Unit tests for the anthill model. Plain Node, no bundling:
//   node tests/ant-society.test.mjs

import assert from 'node:assert/strict';
import {
  addFood,
  addObstacle,
  createWorld,
  decayPheromones,
  getStats,
  obstacleAt,
  removeAt,
  stepWorld,
} from '../src/lib/ants.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

function gridSum(grid) {
  let total = 0;
  for (let i = 0; i < grid.length; i += 1) total += grid[i];
  return total;
}

check('the same seed replays the same colony', () => {
  const a = createWorld({ seed: 42, antCount: 30 });
  const b = createWorld({ seed: 42, antCount: 30 });
  stepWorld(a, 120);
  stepWorld(b, 120);
  assert.equal(a.ants[0].x, b.ants[0].x);
  assert.equal(a.ants[0].y, b.ants[0].y);
  assert.equal(a.delivered, b.delivered);
  const other = createWorld({ seed: 43, antCount: 30 });
  assert.notEqual(other.ants[0].x, createWorld({ seed: 42, antCount: 30 }).ants[0].x);
});

check('ants deposit pheromone where they walk', () => {
  const world = createWorld({ seed: 7, antCount: 40 });
  stepWorld(world, 30);
  assert.ok(gridSum(world.homeGrid) > 0, 'home trail exists');
  assert.ok(getStats(world).ants === 40);
});

check('evaporation fades trails toward zero', () => {
  const world = createWorld({ seed: 1, antCount: 0 });
  world.foodGrid[100] = 2;
  world.homeGrid[100] = 2;
  for (let i = 0; i < 10; i += 1) decayPheromones(world);
  assert.ok(world.foodGrid[100] < 1.9, 'food trail faded');
  assert.ok(world.foodGrid[100] > 0, 'but not instantly gone');
  for (let i = 0; i < 2000; i += 1) decayPheromones(world);
  assert.ok(world.foodGrid[100] < 0.001, 'eventually forgotten');
});

check('a searching ant picks food up and turns for home', () => {
  const world = createWorld({ seed: 5, antCount: 1 });
  const source = world.foodSources[0];
  const ant = world.ants[0];
  ant.x = source.x - source.radius - 0.4;
  ant.y = source.y;
  ant.angle = 0;
  ant.state = 'searching';
  stepWorld(world, 1);
  assert.equal(ant.carrying, true);
  assert.equal(ant.state, 'returning');
  assert.equal(world.pickedUp, 1);
  assert.equal(source.amount, 139);
});

check('a returning ant delivers food to the nest store', () => {
  const world = createWorld({ seed: 5, antCount: 1 });
  const ant = world.ants[0];
  ant.x = world.nest.x + 1.6;
  ant.y = world.nest.y;
  ant.angle = Math.PI;
  ant.state = 'returning';
  ant.carrying = true;
  stepWorld(world, 1);
  assert.equal(world.delivered, 1);
  assert.equal(world.storedFood, 1);
  assert.equal(ant.carrying, false);
  assert.equal(ant.state, 'searching');
});

check('pickups and deliveries balance over a long run', () => {
  const world = createWorld({ seed: 3, antCount: 80 });
  stepWorld(world, 600);
  const stats = getStats(world);
  assert.equal(stats.pickedUp - stats.delivered, stats.returning, 'every carrier is accounted for');
  assert.equal(stats.storedFood, stats.delivered);
  assert.equal(stats.searching + stats.returning, 80);
  assert.ok(stats.pickedUp > 0, 'someone found food');
  assert.ok(stats.strongestFood > 0, 'a food trail formed');
});

check('ants stay inside the world after long runs', () => {
  const world = createWorld({ seed: 11, antCount: 60 });
  stepWorld(world, 400);
  for (const ant of world.ants) {
    assert.ok(ant.x >= 0 && ant.x <= world.width, `x=${ant.x}`);
    assert.ok(ant.y >= 0 && ant.y <= world.height, `y=${ant.y}`);
    assert.equal(obstacleAt(world, ant.x, ant.y), false, 'no ant inside a rock');
  }
});

check('dropping food merges nearby piles and creates new ones', () => {
  const world = createWorld({ seed: 2, antCount: 0 });
  const before = world.foodSources.length;
  const created = addFood(world, 60, 40, 25);
  assert.equal(world.foodSources.length, before + 1);
  assert.equal(created.amount, 25);
  const merged = addFood(world, 61, 41, 25);
  assert.equal(merged, created);
  assert.equal(created.amount, 50);
  assert.equal(world.foodSources.length, before + 1);
});

check('rocks block, nest and food stay clear, eraser removes both', () => {
  const world = createWorld({ seed: 2, antCount: 0 });
  const rock = addObstacle(world, 60, 40, 5);
  assert.ok(rock, 'rock placed');
  assert.equal(obstacleAt(world, 60, 40), true);
  assert.equal(addObstacle(world, world.nest.x, world.nest.y, 5), null, 'nest mouth stays open');
  assert.equal(removeAt(world, 60, 40), 'rock');
  assert.equal(obstacleAt(world, 60, 40), false);
  const source = world.foodSources[0];
  assert.equal(removeAt(world, source.x, source.y), 'food');
  assert.equal(removeAt(world, 1, 1), null);
});

console.log(`\nAll ${passed} checks passed.`);
