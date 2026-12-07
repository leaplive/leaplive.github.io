(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const W = 20, H = 15, CELL = 30;
  const names = {greedy: 'Greedy best-first', dijkstra: 'Dijkstra', astar: 'A*'};
  const formulas = {greedy: 'f = h', dijkstra: 'f = g', astar: 'f = g + h'};
  window.createRobotDemo = function ({onReset, onProgress, count}) {
    let costs, rows = [], members = [], interval = null, active = false, paused = false;
    let overrides = new Map(), panels = [], cursor = 0;
    const algorithms = () => $('robot-algorithm').value === 'compare' ? ['greedy', 'dijkstra', 'astar'] : [$('robot-algorithm').value];
    const selected = () => Number($('robot-student').value || 0);
    const coordinates = id => `(${id % W}, ${Math.floor(id / W)})`;
    function task(id) {
      // Fixed, reproducible tasks. Comparisons always receive the same endpoints.
      return overrides.get(id) || {start: (id ? (7 + id * 3) % H : 7) * W + (id < H ? 1 : 0), goal: (id ? (7 + id * 7) % H : 7) * W + (id < H ? 18 : 19)};
    }
    function preset() {
      costs = Array(W * H).fill(1); overrides.clear();
      const name = $('robot-preset').value;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (name === 'wall' && x === 10 && y !== 1) costs[y * W + x] = 0;
        if (name === 'unreachable' && x === 10) costs[y * W + x] = 0;
        if (name === 'weighted' && x >= 5 && x <= 14 && y >= 5 && y <= 9) costs[y * W + x] = 5;
      }
    }
    function lock(running) {
      for (const id of ['robot-preset', 'robot-algorithm', 'robot-tool']) $(id).disabled = running;
      $('robot-pause').disabled = !running;
      $('robot-step').disabled = !running;
      $('robot-pause').textContent = paused ? 'Resume' : 'Pause';
    }
    function cancel() {
      clearInterval(interval); interval = null; active = false; paused = false; lock(false);
    }
    function reset() {
      cancel(); rows = []; members = [];
      const focus = Math.min(selected(), count() - 1);
      $('robot-student').replaceChildren(...Array.from({length: count()}, (_, id) => {
        const option = document.createElement('option'); option.value = id; option.textContent = `Student ${id + 1}`; return option;
      }));
      $('robot-student').value = focus;
      $('robot-cell').textContent = 'Hover a cell for student names and search scores. Use arrow keys and Enter to inspect or edit a focused grid.';
      buildPanels(); draw();
    }
    function buildPanels() {
      $('robot-grids').replaceChildren(); panels = [];
      algorithms().forEach(algorithm => {
        const card = document.createElement('section'); card.className = 'robot-card';
        const title = document.createElement('h4'); title.textContent = `${names[algorithm]} · ${formulas[algorithm]}`;
        const canvas = document.createElement('canvas'); canvas.width = W * CELL; canvas.height = H * CELL;
        canvas.tabIndex = 0; canvas.setAttribute('aria-label', `${names[algorithm]} grid. Arrow keys select cells; Enter applies the selected tool. Cell details appear below.`);
        canvas.setAttribute('aria-describedby', 'robot-cell');
        const stats = document.createElement('p'); stats.className = 'robot-stats';
        card.append(title, canvas, stats); $('robot-grids').append(card);
        const panel = {algorithm, canvas, stats}; panels.push(panel);
        const locate = event => {
          const rect = canvas.getBoundingClientRect();
          if (!rect.width || !rect.height) return null;
          const x = Math.floor((event.clientX - rect.left) / rect.width * W), y = Math.floor((event.clientY - rect.top) / rect.height * H);
          return x >= 0 && x < W && y >= 0 && y < H ? y * W + x : null;
        };
        canvas.addEventListener('pointermove', event => { const id = locate(event); if (id !== null) inspect(panel, id, event); });
        canvas.addEventListener('pointerleave', () => { $('point-tooltip').hidden = true; });
        canvas.addEventListener('click', event => {
          const id = locate(event); if (id === null) return;
          cursor = id; edit(id); inspect(panels.find(p => p.algorithm === algorithm), id, event);
        });
        canvas.addEventListener('keydown', event => {
          const x = cursor % W, y = Math.floor(cursor / W);
          if (event.key === 'ArrowRight') cursor = y * W + Math.min(W - 1, x + 1);
          else if (event.key === 'ArrowLeft') cursor = y * W + Math.max(0, x - 1);
          else if (event.key === 'ArrowDown') cursor = Math.min(H - 1, y + 1) * W + x;
          else if (event.key === 'ArrowUp') cursor = Math.max(0, y - 1) * W + x;
          else if (event.key === 'Enter' || event.key === ' ') {
            edit(cursor); panels.find(p => p.algorithm === algorithm).canvas.focus();
          } else return;
          event.preventDefault(); draw(); inspect(panels.find(p => p.algorithm === algorithm), cursor);
        });
        canvas.addEventListener('focus', draw); canvas.addEventListener('blur', draw);
      });
    }
    function edit(id) {
      const tool = $('robot-tool').value;
      if (active || tool === 'inspect') return;
      if (tool === 'start' || tool === 'goal') {
        overrides.set(selected(), {...task(selected()), [tool]: id}); costs[id] = 1;
      } else {
        if (tool === 'wall' && Array.from({length: 50}, (_, i) => task(i)).some(t => t.start === id || t.goal === id)) {
          $('robot-cell').textContent = 'A student endpoint must stay walkable. Move the endpoint first.'; return;
        }
        costs[id] = {floor: 1, rough: 5, wall: 0}[tool];
      }
      onReset();
    }
    function inspect(panel, id, event) {
      if (!panel) return;
      const s = selected(), job = rows[s]?.[panel.algorithm], search = job?.search;
      const contributors = $('robot-heat').checked ? rows.flatMap((row, i) => row[panel.algorithm]?.search.closed.has(id) ? [`Student ${i + 1}`] : []) : [];
      const score = v => Number.isFinite(v) ? v : 'unreached';
      const text = `Student ${s + 1} · ${names[panel.algorithm]} · cell ${coordinates(id)}\n` +
        (costs[id] === 0 ? 'Wall' : `Enter cost ${costs[id]} · g ${score(search?.g[id])} · h ${search ? search.heuristic(id) : Math.abs(id % W - task(s).goal % W) + Math.abs(Math.floor(id / W) - Math.floor(task(s).goal / W))} · f ${search ? score(search.priority(id)) : '—'}`) +
        (search?.parent[id] >= 0 ? ` · parent ${coordinates(search.parent[id])}` : '') +
        (contributors.length ? `\nExpanded here: ${contributors.join(', ')}` : '');
      $('robot-cell').textContent = text;
      if (event) {
        const tooltip = $('point-tooltip'); tooltip.textContent = text; tooltip.hidden = false;
        tooltip.style.left = '12px'; tooltip.style.top = '12px';
        const rect = tooltip.getBoundingClientRect();
        tooltip.style.left = `${Math.max(12, Math.min(event.clientX + 14, window.innerWidth - rect.width - 12))}px`;
        tooltip.style.top = `${Math.max(12, Math.min(event.clientY + 14, window.innerHeight - rect.height - 12))}px`;
      }
    }
    function draw() {
      const s = selected(), endpoints = task(s);
      panels.forEach(({algorithm, canvas, stats}) => {
        const ctx = canvas.getContext('2d'), job = rows[s]?.[algorithm], search = job?.search;
        const heat = Array(W * H).fill(0);
        if ($('robot-heat').checked) rows.forEach(row => row[algorithm]?.search.closed.forEach(id => heat[id]++));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (let id = 0; id < costs.length; id++) {
          const x = id % W * CELL, y = Math.floor(id / W) * CELL;
          ctx.fillStyle = costs[id] === 0 ? '#344a40' : costs[id] === 5 ? '#ebd2a1' : '#f8faf6';
          ctx.fillRect(x, y, CELL - 1, CELL - 1);
          if (heat[id]) { ctx.fillStyle = `rgba(28,116,90,${.18 + .7 * heat[id] / rows.length})`; ctx.fillRect(x + 2, y + 2, CELL - 5, CELL - 5); }
          else if (!$('robot-heat').checked && search?.closed.has(id)) { ctx.fillStyle = '#b5d3c5'; ctx.fillRect(x + 2, y + 2, CELL - 5, CELL - 5); }
          if (search?.open.has(id)) { ctx.strokeStyle = '#bc7e20'; ctx.lineWidth = 3; ctx.strokeRect(x + 4, y + 4, CELL - 9, CELL - 9); }
          if (costs[id] === 5) { ctx.fillStyle = '#735624'; ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.fillText('5', x + 3, y + 12); }
        }
        if (search?.path.length) {
          ctx.strokeStyle = '#1b614e'; ctx.lineWidth = 4; ctx.beginPath();
          search.path.forEach((id, i) => { const x = (id % W + .5) * CELL, y = (Math.floor(id / W) + .5) * CELL; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
        }
        if (search?.current !== null && search?.current !== undefined) {
          ctx.strokeStyle = '#804eab'; ctx.lineWidth = 3;
          ctx.strokeRect(search.current % W * CELL + 2, Math.floor(search.current / W) * CELL + 2, CELL - 5, CELL - 5);
        }
        ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = '#132f24';
        ctx.fillText('S', (endpoints.start % W + .5) * CELL, (Math.floor(endpoints.start / W) + .7) * CELL);
        ctx.fillText('G', (endpoints.goal % W + .5) * CELL, (Math.floor(endpoints.goal / W) + .7) * CELL);
        const robot = search?.path.length ? search.path[job.replay] : endpoints.start;
        ctx.fillStyle = members[s]?.color || '#175e4e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc((robot % W + .5) * CELL, (Math.floor(robot / W) + .5) * CELL, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (document.activeElement === canvas) { ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.strokeRect(cursor % W * CELL + 1, Math.floor(cursor / W) * CELL + 1, CELL - 3, CELL - 3); }
        const phase = !search ? 'Ready' : !search.done ? 'Planning' : !search.path.length ? 'No route' : job.replay < search.path.length - 1 ? 'Driving' : 'Arrived';
        stats.textContent = `Student ${s + 1} · ${phase}\nCost ${search?.cost ?? '—'} · Steps ${search?.path.length ? search.path.length - 1 : '—'}\nExpanded ${search?.expanded ?? 0} · Peak frontier ${search?.peak ?? 0}`;
      });
    }
    function tick(single = false) {
      if (!active || (paused && !single)) return;
      const steps = single ? 1 : Number($('robot-speed').value);
      rows.forEach((row, i) => {
        Object.values(row).forEach(job => {
          if (job.finished) return;
          if (!job.search.done) {
            for (let n = 0; n < steps && !job.search.done; n++) job.search.step();
          } else if (job.replay < job.search.path.length - 1) job.replay++;
          if (job.search.done && (!job.search.path.length || job.replay === job.search.path.length - 1)) job.finished = true;
        });
        members[i].done = Object.values(row).every(job => job.finished);
        members[i].detail = Object.entries(row).map(([a, job]) => `${names[a]}: ${!job.search.done ? 'planning' : !job.search.path.length ? 'no route' : `cost ${job.search.cost}${job.finished ? '' : ' · driving'}`}`).join(' / ');
      });
      draw();
      const complete = members.every(s => s.done);
      if (complete) cancel();
      onProgress(members, complete);
    }
    function start(students) {
      members = students;
      rows = students.map(student => Object.fromEntries(algorithms().map(algorithm => [algorithm, {
        search: new window.LEAPRobotSearch.Search({width: W, height: H, costs, ...task(student.id), algorithm}), replay: 0, finished: false,
      }])));
      active = true; paused = false; lock(true); draw();
      interval = setInterval(() => tick(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 80);
    }
    $('robot-pause').addEventListener('click', () => { paused = !paused; lock(active); });
    $('robot-step').addEventListener('click', () => { paused = true; lock(active); tick(true); });
    $('robot-student').addEventListener('change', () => { $('point-tooltip').hidden = true; draw(); });
    $('robot-heat').addEventListener('change', draw);
    $('robot-preset').addEventListener('change', () => { preset(); onReset(); });
    $('robot-algorithm').addEventListener('change', onReset);
    preset(); reset();
    return {start, reset, cancel};
  };
})();
