const test = require('node:test');
const assert = require('node:assert/strict');
const {Search} = require('../site/robot-search.js');
function run(options) {
  const search = new Search(options);
  for (let n = 0; n < 100000 && !search.done; n++) search.step();
  assert.ok(search.done, 'search terminates');
  if (search.path.length) {
    assert.equal(search.path[0], options.start);
    assert.equal(search.path.at(-1), options.goal);
    let sum = 0;
    search.path.slice(1).forEach((id, i) => {
      assert.ok(search.neighbors(search.path[i]).includes(id), 'route uses adjacent walkable cells');
      sum += options.costs[id];
    });
    assert.equal(search.cost, sum);
  }
  return search;
}
// Independent O(V²) reference, deliberately separate from the heap implementation.
function reference({width, height, costs, start, goal}) {
  const distance = Array(width * height).fill(Infinity), visited = new Set(); distance[start] = 0;
  while (visited.size < costs.length) {
    let current = -1;
    for (let i = 0; i < costs.length; i++) if (!visited.has(i) && (current < 0 || distance[i] < distance[current])) current = i;
    if (!Number.isFinite(distance[current])) return null;
    if (current === goal) return distance[current];
    visited.add(current);
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const x = current % width + dx, y = Math.floor(current / width) + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const next = y * width + x;
      if (costs[next]) distance[next] = Math.min(distance[next], distance[current] + costs[next]);
    }
  }
  return null;
}
test('weighted shortcut: Greedy is expensive; Dijkstra and A* find the detour', () => {
  const costs = Array(300).fill(1);
  for (let y = 5; y <= 9; y++) for (let x = 5; x <= 14; x++) costs[y * 20 + x] = 5;
  const grid = {width:20, height:15, costs, start:141, goal:158};
  const greedy = run({...grid, algorithm:'greedy'}), dijkstra = run({...grid, algorithm:'dijkstra'}), astar = run({...grid, algorithm:'astar'});
  assert.equal(greedy.cost, 57); assert.equal(dijkstra.cost, 23); assert.equal(astar.cost, 23);
  assert.ok(astar.expanded < dijkstra.expanded, 'this preset demonstrates heuristic savings');
});
test('unreachable and coincident endpoints terminate correctly for all strategies', () => {
  for (const algorithm of ['greedy', 'dijkstra', 'astar']) {
    const grid = {width:3, height:1, costs:[1,0,1], start:0, goal:2, algorithm};
    const blocked = run(grid); assert.equal(blocked.cost, null); assert.deepEqual(blocked.path, []);
    const same = run({...grid, goal:0}); assert.deepEqual(same.path, [0]); assert.equal(same.cost, 0); assert.equal(same.expanded, 0);
  }
});
test('A* and Dijkstra match an independent oracle on 200 seeded weighted maps', () => {
  let seed = 1321;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32);
  for (let trial = 0; trial < 200; trial++) {
    const costs = Array.from({length:80}, () => { const n = random(); return n < .2 ? 0 : n < .5 ? 5 : 1; });
    costs[0] = costs[79] = 1;
    const grid = {width:10, height:8, costs, start:0, goal:79};
    const expected = reference(grid);
    const dijkstra = run({...grid, algorithm:'dijkstra'});
    assert.equal(dijkstra.cost, expected);
    assert.equal(run({...grid, algorithm:'astar'}).cost, expected);
    const zero = run({...grid, algorithm:'astar', heuristic:() => 0});
    assert.deepEqual(zero.path, dijkstra.path); assert.equal(zero.expanded, dijkstra.expanded);
    run({...grid, algorithm:'greedy'});
  }
});
test('open unit grid gives a shortest Manhattan route; goal is tested on removal', () => {
  const grid = {width:5, height:4, costs:Array(20).fill(1), start:0, goal:19};
  for (const algorithm of ['greedy', 'dijkstra', 'astar']) assert.equal(run({...grid, algorithm}).cost, 7);
  const s = new Search({width:2, height:1, costs:[1,1], start:0, goal:1});
  s.step(); assert.equal(s.done, false); assert.ok(s.open.has(1));
  s.step(); assert.equal(s.done, true);
});
test('rejects invalid weights and wall endpoints', () => {
  assert.throws(() => new Search({width:2, height:1, costs:[1,.5], start:0, goal:1}));
  assert.throws(() => new Search({width:2, height:1, costs:[1,0], start:0, goal:1}));
});
