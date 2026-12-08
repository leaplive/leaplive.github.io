(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const W = 20, H = 15, CELL = 30;
  const names = {greedy: 'Greedy best-first', dijkstra: 'Dijkstra', astar: 'A*'};
  const palette = ['#147d73', '#d06716', '#8056cf', '#2677bd', '#c14364', '#647b15', '#a148ac', '#a16430', '#13839c', '#5555b8'];
  const cycle = ['astar', 'dijkstra', 'greedy'];
  const formulas = {greedy: 'f = h', dijkstra: 'f = g', astar: 'f = g + h'};
  window.createRobotDemo = function ({onReset, onProgress, count}) {
    let costs, rows = [], members = [], interval = null, active = false, paused = false;
    let assignments = new Map(), showClass = true;
    let overrides = new Map(), panels = [], cursor = 0, focusedAlgorithm = 'astar', discussionPaused = false;
    const algorithms = (id = 0) => $('robot-algorithm').value === 'mixed' ? [assignments.get(id) || cycle[id % 3]] : $('robot-algorithm').value === 'compare' ? ['greedy', 'dijkstra', 'astar'] : [$('robot-algorithm').value];
    const displayAlgorithms = () => $('robot-algorithm').value === 'mixed' ? ['mixed'] : algorithms();
    const color = id => palette[id % palette.length];
    const jobFor = (id, algorithm) => rows[id]?.[algorithm === 'mixed' ? algorithms(id)[0] : algorithm];
    const phaseFor = job => !job ? 'Ready' : !job.search.done ? 'Planning' : !job.search.path.length ? 'No route' : job.finished ? 'Arrived' : 'Driving';
    const selected = () => Number($('robot-student').value || 0);
    const coordinates = id => `(${id % W}, ${Math.floor(id / W)})`;
    function task(id) {
      if ($('robot-task').value === 'same') id = 0;
      // Fixed, reproducible tasks. Comparisons always receive the same endpoints.
      return overrides.get(id) || {start: (id ? (7 + id * 3) % H : 7) * W + (id < H ? 1 : 0), goal: (id ? (7 + id * 7) % H : 7) * W + (id < H ? 18 : 19)};
    }
    function preset() {
      costs = Array(W * H).fill(1); overrides.clear();
      const name = $('robot-preset').value;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (name === 'maze' && ((x === 5 && y > 1 && y < 13 && y !== 9) || (x === 10 && y < 12 && y !== 3) || (x === 14 && y > 2 && y !== 11) || (y === 6 && x > 5 && x < 9))) costs[y * W + x] = 0;
        if (name === 'wall' && x === 10 && y !== 1) costs[y * W + x] = 0;
        if (name === 'unreachable' && x === 10) costs[y * W + x] = 0;
        if (name === 'weighted' && x >= 5 && x <= 14 && y >= 5 && y <= 9) costs[y * W + x] = 5;
      }
    }
    function lock(running) {
      for (const id of ['robot-preset', 'robot-algorithm', 'robot-tool', 'robot-task', 'robot-student-algorithm']) $(id).disabled = running;
      $('robot-pause').disabled = !running;
      $('robot-step').disabled = !running;
      $('robot-pause').textContent = paused ? 'Resume' : 'Pause';
    }
    function cancel() {
      clearInterval(interval); interval = null; active = false; paused = false; discussionPaused = false; lock(false);
    }
    function reset() {
      cancel(); rows = []; members = [];
      const focus = Math.min(selected(), count() - 1);
      $('robot-student').replaceChildren(...Array.from({length: count()}, (_, id) => {
        const option = document.createElement('option'); option.value = id; option.textContent = `Student ${id + 1}`; return option;
      }));
      $('robot-student').value = focus;
      $('robot-cell').textContent = 'Hover a cell for student names and search scores. Use arrow keys and Enter to inspect or edit a focused grid.';
      syncAssignment(); buildRoster(); buildPanels(); draw();
    }
    function buildPanels() {
      $('robot-grids').replaceChildren(); panels = [];
      $('robot-views').replaceChildren();
      if (!displayAlgorithms().includes(focusedAlgorithm)) focusedAlgorithm = displayAlgorithms()[0];
      $('robot-views').hidden = displayAlgorithms().length === 1;
      displayAlgorithms().forEach(algorithm => {
        const card = document.createElement('section'); card.className = 'robot-card';
        const view = document.createElement('button'); view.type = 'button'; view.textContent = names[algorithm] || 'Mixed algorithms';
        view.addEventListener('click', () => { focusedAlgorithm = algorithm; $('robot-compare').checked = false; updateView(); });
        $('robot-views').append(view);
        const heading = document.createElement('div'); heading.className = 'robot-card-heading';
        const title = document.createElement('h4'); title.textContent = names[algorithm] || 'Class search';
        const formula = document.createElement('span'); formula.className = 'robot-formula'; formula.textContent = formulas[algorithm] || 'A* · Dijkstra · Greedy';
        heading.append(title, formula);
        const canvas = document.createElement('canvas'); canvas.width = W * CELL * 2; canvas.height = H * CELL * 2;
        canvas.tabIndex = 0; canvas.setAttribute('aria-label', `${names[algorithm] || 'Mixed algorithm class'} grid. Each student has a separate frontier and trail. Arrow keys select cells; Enter applies the selected tool.`);
        canvas.setAttribute('aria-describedby', 'robot-cell');
        const stats = document.createElement('p'); stats.className = 'robot-stats';
        const map = document.createElement('div'); map.className = 'robot-map'; map.append(canvas);
        card.append(heading, map, stats); $('robot-grids').append(card);
        const panel = {algorithm, canvas, stats, card, view}; panels.push(panel);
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
      updateView();
    }
    function updateView() {
      const compare = $('robot-compare').checked && panels.length > 1;
      $('robot-grids').classList.toggle('is-comparing', compare);
      $('robot-compare').disabled = panels.length < 2;
      panels.forEach(({algorithm, card, view}) => {
        card.hidden = !compare && algorithm !== focusedAlgorithm;
        view.setAttribute('aria-pressed', String(algorithm === focusedAlgorithm && !compare));
      });
      $('point-tooltip').hidden = true;
      draw();
    }
    function edit(id) {
      const tool = $('robot-tool').value;
      if (active || tool === 'inspect') return;
      if (tool === 'start' || tool === 'goal') {
        overrides.set($('robot-task').value === 'same' ? 0 : selected(), {...task(selected()), [tool]: id}); costs[id] = 1;
      } else {
        if (tool === 'wall' && Array.from({length: 50}, (_, i) => task(i)).some(t => t.start === id || t.goal === id)) {
          $('robot-cell').textContent = 'A student endpoint must stay walkable. Move the endpoint first.'; return;
        }
        costs[id] = {floor: 1, rough: 5, wall: 0}[tool];
      }
      onReset();
    }
    function syncAssignment() {
      $('robot-assignment').hidden = $('robot-algorithm').value !== 'mixed';
      $('robot-student-algorithm').value = algorithms(selected())[0];
    }
    function buildRoster() {
      $('robot-roster').replaceChildren(...Array.from({length: count()}, (_, id) => {
        const button = document.createElement('button');
        button.type = 'button'; button.style.setProperty('--student-color', color(id));
        button.addEventListener('click', () => {
          $('robot-student').value = id; syncAssignment(); draw();
        });
        return button;
      }));
    }
    function trail(search) {
      if (!search) return [];
      if (search.path.length) return search.path;
      if (search.current === null) return [];
      const path = [];
      for (let id = search.current; id !== -1 && path.length < W * H; id = search.parent[id]) path.push(id);
      return path.reverse();
    }
    function inspect(panel, id, event) {
      if (!panel) return;
      const s = selected(), algorithm = panel.algorithm === 'mixed' ? algorithms(s)[0] : panel.algorithm;
      const search = jobFor(s, panel.algorithm)?.search;
      const score = v => Number.isFinite(v) ? v.toFixed(0) : '—';
      const owners = [];
      for (let i = 0; i < count(); i++) {
        const job = jobFor(i, panel.algorithm), state = job?.search;
        const labels = [];
        if (state?.open.has(id)) labels.push(state.done ? 'frontier at finish' : 'frontier');
        if (state?.closed.has(id)) labels.push('explored');
        if (state?.path.includes(id)) labels.push('route');
        if (!state?.done && trail(state).includes(id)) labels.push('candidate trail');
        if (id === task(i).start) labels.push('start');
        if (id === task(i).goal) labels.push('goal');
        if (labels.length) owners.push(`Student ${i + 1} · ${names[state?.algorithm || algorithms(i)[0]]}: ${labels.join(', ')}`);
      }
      const text = `Student ${s + 1} · ${names[algorithm]} · cell ${coordinates(id)}\n` +
        (costs[id] === 0 ? 'Wall' : `Enter cost ${costs[id]} · g ${score(search?.g[id])} · h ${score(search?.heuristic(id))} · f ${score(search?.priority(id))}`) +
        (search?.parent[id] >= 0 ? ` · parent ${coordinates(search.parent[id])}` : '') +
        (owners.length ? `\n${owners.slice(0, 12).join('\n')}${owners.length > 12 ? `\n+ ${owners.length - 12} more students; use Focus student to isolate one.` : ''}` : '');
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
      const s = selected();
      $('robot-show-class').setAttribute('aria-pressed', String(showClass));
      $('robot-score-key').hidden = showClass || !$('robot-scores').checked;
      $('robot-show-focus').setAttribute('aria-pressed', String(!showClass));
      [...$('robot-roster').children].forEach((button, id) => {
        const alg = algorithms(id), states = alg.map(a => phaseFor(rows[id]?.[a]));
        button.textContent = `${id + 1} · ${alg.length > 1 ? 'All 3' : names[alg[0]].replace(' best-first', '')}`;
        button.setAttribute('aria-label', `Student ${id + 1} · ${alg.map(a => names[a]).join(', ')} · ${states.join(', ')}`);
        button.setAttribute('aria-pressed', String(id === s));
        button.title = button.getAttribute('aria-label');
      });
      const ids = showClass ? Array.from({length: count()}, (_, i) => i) : [s];
      // Give every student a fixed subcell position: overlapping frontiers remain separate.
      const columns = Math.ceil(Math.sqrt(ids.length)), slot = 22 / columns;
      const offset = id => showClass && count() > 1 ? [(id % columns + .5) * slot - 11, (Math.floor(id / columns) + .5) * slot - 11] : [0, 0];
      const point = (cell, id) => { const [dx, dy] = offset(id); return [(cell % W + .5) * CELL + dx, (Math.floor(cell / W) + .5) * CELL + dy]; };
      panels.forEach(({algorithm, canvas, stats, card}) => {
        const ctx = canvas.getContext('2d'), job = jobFor(s, algorithm), search = job?.search;
        const focusAlgorithm = algorithm === 'mixed' ? algorithms(s)[0] : algorithm;
        card.querySelector('h4').textContent = showClass ? `${count()} independent search${count() === 1 ? '' : 'es'}` : `Student ${s + 1} · ${names[focusAlgorithm]}`;
        card.querySelector('.robot-formula').textContent = algorithm === 'mixed' && showClass ? [...new Set(ids.map(id => names[algorithms(id)[0]].replace(' best-first', '')))].join(' / ') : formulas[focusAlgorithm];
        ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.globalAlpha = 1; ctx.setLineDash([]);
        ctx.clearRect(0, 0, W * CELL, H * CELL);
        ctx.fillStyle = '#e1e7e9'; ctx.fillRect(0, 0, W * CELL, H * CELL);
        for (let cell = 0; cell < costs.length; cell++) {
          const x = cell % W * CELL, y = Math.floor(cell / W) * CELL;
          ctx.fillStyle = costs[cell] === 0 ? '#273944' : costs[cell] === 5 ? '#f5ead7' : '#fafcfc';
          ctx.fillRect(x + .5, y + .5, CELL - 1, CELL - 1);
          if (costs[cell] === 0) {
            ctx.fillStyle = '#3a4d58'; ctx.fillRect(x + 1, y + 1, CELL - 2, 2);
          } else if (costs[cell] === 5) {
            ctx.fillStyle = '#b49b76'; ctx.beginPath(); ctx.arc(x + 5, y + 5, 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
        // Each student's explored set and OPEN frontier are drawn independently, never pooled.
        ids.forEach(id => {
          const state = jobFor(id, algorithm)?.search; if (!state) return;
          const side = showClass && count() > 1 ? Math.max(1.5, slot - 1) : 25;
          ctx.fillStyle = color(id); ctx.strokeStyle = color(id);
          if ($('robot-heat').checked) {
            ctx.globalAlpha = .19;
            state.closed.forEach(cell => { const [x, y] = point(cell, id); ctx.fillRect(x - side / 2, y - side / 2, side, side); });
          }
          ctx.globalAlpha = state.done ? .4 : .95; ctx.lineWidth = showClass ? 1.3 : 2;
          state.open.forEach(cell => {
            const [x, y] = point(cell, id); ctx.strokeRect(x - side / 2, y - side / 2, side, side);
          });
          ctx.globalAlpha = 1;
        });
        // Parent chains are candidate paths, not a robot moving through expansion order.
        const paintOrder = ids.filter(id => id !== s).concat(ids.includes(s) ? [s] : []);
        paintOrder.forEach(id => {
          const state = jobFor(id, algorithm)?.search, path = trail(state); if (path.length < 2) return;
          ctx.beginPath(); path.forEach((cell, index) => {
            const [x, y] = point(cell, id); if (index) ctx.lineTo(x, y); else ctx.moveTo(x, y);
          });
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.setLineDash(state.path.length ? [] : [4, 4]);
          ctx.globalAlpha = id === s || !showClass ? 1 : .8;
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = (showClass ? 2 : 3) + 2; ctx.stroke();
          ctx.strokeStyle = color(id); ctx.lineWidth = showClass ? 2 : 3; ctx.stroke();
          ctx.globalAlpha = 1; ctx.setLineDash([]);
        });
        if (!showClass && $('robot-scores').checked && search) {
          for (let cell = 0; cell < costs.length; cell++) {
            if (!Number.isFinite(search.g[cell])) continue;
            const x = cell % W * CELL, y = Math.floor(cell / W) * CELL;
            ctx.fillStyle = '#243b46'; ctx.textBaseline = 'top'; ctx.font = '6px system-ui';
            ctx.textAlign = 'left'; ctx.fillText(String(search.g[cell]), x + 4, y + 3);
            ctx.textAlign = 'right'; ctx.fillText(String(search.heuristic(cell)), x + 26, y + 3);
            ctx.fillStyle = '#fff'; ctx.fillRect(x + 6, y + 17, 18, 10);
            ctx.fillStyle = color(s); ctx.textAlign = 'center'; ctx.font = 'bold 8px system-ui';
            ctx.fillText(String(search.priority(cell)), x + 15, y + 18);
          }
        }
        paintOrder.forEach(id => {
          const endpoints = task(id), currentJob = jobFor(id, algorithm), state = currentJob?.search;
          const r = showClass && count() > 1 ? Math.max(3, Math.min(6, slot * .65)) : 9;
          const [gx, gy] = point(endpoints.goal, id);
          // Hollow numbered goal, solid numbered robot. Both retain the student's color.
          ctx.fillStyle = '#fff'; ctx.strokeStyle = color(id); ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(gx, gy, r + 1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `600 ${Math.max(6, r * 1.5)}px system-ui`;
          ctx.fillStyle = color(id); ctx.fillText(String(id + 1), gx, gy + .5);
          const robot = state?.path.length ? state.path[currentJob.replay] : endpoints.start;
          const [rx, ry] = point(robot, id);
          ctx.fillStyle = color(id); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(rx, ry, r + 1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.fillText(String(id + 1), rx, ry + .5);
          if (state && !state.done && state.current !== null) {
            const [x, y] = point(state.current, id);
            ctx.fillStyle = color(id); ctx.beginPath(); ctx.arc(x, y, Math.max(2, r * .6), 0, Math.PI * 2); ctx.fill();
          }
        });
        if (document.activeElement === canvas) {
          ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(cursor % W * CELL + 1, Math.floor(cursor / W) * CELL + 1, CELL - 2, CELL - 2);
        }
        stats.replaceChildren();
        const status = document.createElement('span'); status.className = 'robot-phase'; status.dataset.phase = phaseFor(job);
        status.textContent = `Student ${s + 1} · ${names[focusAlgorithm]} · ${phaseFor(job)}`; stats.append(status);
        for (const [label, value] of [['Cost', search?.cost ?? '—'], ['Steps', search?.path.length ? search.path.length - 1 : '—'], ['Expanded', search?.expanded ?? 0], ['Frontier', search?.open.size ?? 0]]) {
          const metric = document.createElement('span'); metric.className = 'robot-metric';
          const caption = document.createElement('span'); caption.textContent = label + ' ';
          const number = document.createElement('strong'); number.textContent = value;
          metric.append(caption, number); stats.append(metric);
        }
      });
    }
    function tick(single = false) {
      if (!active || discussionPaused || (paused && !single)) return;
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
      onProgress(members, complete, rows.some(row => Object.values(row).some(job => job.search.expanded >= 12)));
    }
    function start(students) {
      members = students; members.forEach(student => { student.color = color(student.id); student.detail = `${algorithms(student.id).map(a => names[a]).join(' / ')} · planning`; });
      rows = students.map(student => Object.fromEntries(algorithms(student.id).map(algorithm => [algorithm, {
        search: new window.LEAPRobotSearch.Search({width: W, height: H, costs, ...task(student.id), algorithm}), replay: 0, finished: false,
      }])));
      active = true; paused = false; lock(true); draw(); onProgress(members, false, false);
      interval = setInterval(() => tick(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 80);
    }
    $('robot-pause').addEventListener('click', () => { paused = !paused; lock(active); });
    $('robot-step').addEventListener('click', () => { paused = true; lock(active); tick(true); });
    $('robot-student').addEventListener('change', () => { $('point-tooltip').hidden = true; syncAssignment(); draw(); });
    $('robot-student-algorithm').addEventListener('change', () => { assignments.set(selected(), $('robot-student-algorithm').value); onReset(); });
    $('robot-task').addEventListener('change', () => { overrides.clear(); onReset(); });
    $('robot-show-class').addEventListener('click', () => { showClass = true; draw(); });
    $('robot-show-focus').addEventListener('click', () => { showClass = false; draw(); });
    $('robot-heat').addEventListener('change', draw);
    $('robot-scores').addEventListener('change', draw);
    $('robot-compare').addEventListener('change', updateView);
    $('robot-preset').addEventListener('change', () => { preset(); onReset(); });
    $('robot-algorithm').addEventListener('change', onReset);
    preset(); reset();
    return {start, reset, cancel, setDiscussionPaused(value) { discussionPaused = value; }};
  };
})();
