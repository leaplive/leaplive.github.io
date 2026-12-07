/* Grid search follows AIMA's best-first framework: goal test on removal,
 * best known path cost per state, and replacement on a cheaper path.
 * Cost is paid when entering a cell; Manhattan distance assumes cost >= 1.
 */
(function (root) {
  'use strict';
  class MinHeap {
    constructor() { this.items = []; }
    less(a, b) { return a.priority < b.priority || (a.priority === b.priority && a.sequence < b.sequence); }
    push(item) {
      const a = this.items; a.push(item); let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!this.less(a[i], a[p])) break;
        [a[p], a[i]] = [a[i], a[p]]; i = p;
      }
    }
    pop() {
      const a = this.items, first = a[0], last = a.pop();
      if (a.length) {
        a[0] = last; let i = 0;
        while (true) {
          const left = i * 2 + 1, right = left + 1;
          let next = i;
          if (left < a.length && this.less(a[left], a[next])) next = left;
          if (right < a.length && this.less(a[right], a[next])) next = right;
          if (next === i) break;
          [a[i], a[next]] = [a[next], a[i]]; i = next;
        }
      }
      return first;
    }
  }
  class Search {
    constructor({width, height, costs, start, goal, algorithm = 'astar', heuristic}) {
      const size = width * height;
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || costs.length !== size ||
          costs.some(c => !Number.isFinite(c) || (c !== 0 && c < 1)) ||
          !Number.isInteger(start) || !Number.isInteger(goal) || start < 0 || goal < 0 || start >= size || goal >= size || !costs[start] || !costs[goal]) throw new Error('Invalid grid or endpoints');
      if (!['astar', 'dijkstra', 'greedy'].includes(algorithm)) throw new Error('Unknown algorithm');
      Object.assign(this, {width, height, costs: [...costs], start, goal, algorithm});
      this.heuristic = heuristic || (id => Math.abs(id % width - goal % width) + Math.abs(Math.floor(id / width) - Math.floor(goal / width)));
      this.g = Array(size).fill(Infinity); this.parent = Array(size).fill(-1);
      this.open = new Set(); this.closed = new Set(); this.heap = new MinHeap();
      this.sequence = 0; this.expanded = 0; this.peak = 0; this.current = null;
      this.done = false; this.path = []; this.cost = null;
      this.g[start] = 0; this.enqueue(start);
    }
    priority(id) {
      return this.algorithm === 'dijkstra' ? this.g[id] : this.heuristic(id) + (this.algorithm === 'astar' ? this.g[id] : 0);
    }
    enqueue(id) {
      this.open.add(id);
      this.heap.push({id, g: this.g[id], priority: this.priority(id), sequence: this.sequence++});
      this.peak = Math.max(this.peak, this.open.size);
    }
    neighbors(id) {
      const x = id % this.width, y = Math.floor(id / this.width), result = [];
      if (x + 1 < this.width) result.push(id + 1);
      if (y + 1 < this.height) result.push(id + this.width);
      if (x > 0) result.push(id - 1);
      if (y > 0) result.push(id - this.width);
      return result.filter(n => this.costs[n] > 0);
    }
    step() {
      if (this.done) return;
      let entry;
      do { entry = this.heap.pop(); }
      while (entry && (entry.g !== this.g[entry.id] || !this.open.has(entry.id)));
      if (!entry) { this.done = true; this.current = null; return; }
      const id = entry.id; this.open.delete(id); this.current = id;
      if (id === this.goal) {
        this.done = true; this.cost = this.g[id];
        for (let n = id; n !== -1; n = this.parent[n]) this.path.push(n);
        this.path.reverse(); return;
      }
      this.closed.add(id); this.expanded++;
      for (const next of this.neighbors(id)) {
        const cost = this.g[id] + this.costs[next];
        if (cost >= this.g[next]) continue;
        this.g[next] = cost; this.parent[next] = id;
        this.closed.delete(next); this.enqueue(next);
      }
    }
  }
  const api = {Search};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LEAPRobotSearch = api;
})(typeof window === 'undefined' ? globalThis : window);
