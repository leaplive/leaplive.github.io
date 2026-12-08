(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ns = 'http://www.w3.org/2000/svg';
  let mode = 'graph', timer = null, points = [], inside = 0, estimates = [], students = [];
  let plottedPoints = 0;
  let liveBase = null, terrain = null;
  const hitMaps = {gradient: new Map(), monte: new Map(), convergence: new Map()};
  let hover = null;
  function addHit(plot, x, y, studentId, detail) {
    const key = `${Math.floor(x / 12)},${Math.floor(y / 12)}`;
    const bucket = hitMaps[plot].get(key) || [];
    bucket.push({x, y, studentId, detail}); hitMaps[plot].set(key, bucket);
  }
  function hideTooltip() {
    hover = null; $('point-tooltip').hidden = true;
  }
  function showTooltip(matches, clientX, clientY) {
    const tooltip = $('point-tooltip');
    if (!matches.length) { tooltip.hidden = true; return; }
    const names = matches.map(hit => hit.studentId === null ? 'Whole class' : students[hit.studentId]?.name).filter(Boolean);
    tooltip.textContent = names.join(', ') + (matches.length === 1 ? `\n${matches[0].detail}` : '\nOverlapping student activity');
    tooltip.hidden = false;
    tooltip.style.left = '12px'; tooltip.style.top = '12px';
    const bounds = tooltip.getBoundingClientRect();
    tooltip.style.left = `${Math.max(12, Math.min(clientX + 14, window.innerWidth - bounds.width - 12))}px`;
    tooltip.style.top = `${Math.max(12, Math.min(clientY + 14, window.innerHeight - bounds.height - 12))}px`;
  }
  function inspectPoints(element, event) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const width = element.id === 'gradient' || element.id === 'monte' ? element.width : 640;
    const height = element.id === 'gradient' || element.id === 'monte' ? element.height : 130;
    const sx = rect.width / width, sy = rect.height / height;
    const x = (event.clientX - rect.left) / sx, y = (event.clientY - rect.top) / sy;
    const hits = new Map();
    for (let bx = Math.floor((x - 8 / sx) / 12); bx <= Math.floor((x + 8 / sx) / 12); bx++) {
      for (let by = Math.floor((y - 8 / sy) / 12); by <= Math.floor((y + 8 / sy) / 12); by++) {
        for (const hit of hitMaps[element.id].get(`${bx},${by}`) || []) {
          const distance = Math.hypot((hit.x - x) * sx, (hit.y - y) * sy);
          if (distance <= 8 && (!hits.has(hit.studentId) || distance < hits.get(hit.studentId).distance)) hits.set(hit.studentId, {...hit, distance});
        }
      }
    }
    showTooltip([...hits.values()].sort((a, b) => a.distance - b.distance), event.clientX, event.clientY);
  }
  function refreshTooltip() {
    if (!hover) return;
    const {element, event} = hover;
    if (element.id !== 'graph') { inspectPoints(element, event); return; }
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const sx = rect.width / 640, sy = rect.height / 370;
    const distance = (x, y) => Math.hypot(rect.left + x * sx - event.clientX, rect.top + y * sy - event.clientY);
    let matches = students.filter(student => {
      const marker = $(`marker-${student.id}`);
      return marker && distance(Number(marker.getAttribute('cx')), Number(marker.getAttribute('cy'))) <= 9;
    }).map(student => ({studentId: student.id, detail: student.detail}));
    if (!matches.length) {
      const node = nodes.find(node => distance(node.x, node.y) <= 19 * Math.min(sx, sy));
      if (node) matches = students.filter(s => s.order?.slice(0, s.visited).includes(node.id)).map(s => ({studentId: s.id, detail: `Explored node ${String.fromCharCode(65 + node.id)}`}));
    }
    showTooltip(matches, event.clientX, event.clientY);
  }
  const experimentNames = {graph: 'graph-search', gradient: 'gradient-descent-2d', monte: 'monte-carlo'};
  const studentCount = () => Number($('student-count').value);
  function updateButton() {
    const count = studentCount();
    $('run').textContent = `Simulate ${count} student${count === 1 ? '' : 's'}`;
  }
  function makeStudents() {
    students = Array.from({length: studentCount()}, (_, id) => ({
      id, name: `Student ${id + 1}`, color: `hsl(${(155 + id * 137.5) % 360} 58% 36%)`, done: false, detail: 'Ready',
    }));
    $('student-results').replaceChildren();
    students.forEach(student => {
      const item = document.createElement('li'); item.id = `student-${student.id}`;
      item.style.setProperty('--student-color', student.color);
      $('student-results').append(item);
    });
    $('student-results').hidden = false;
    updateStudents();
  }
  function updateStudents() {
    students.forEach(student => {
      $(`student-${student.id}`).style.setProperty('--student-color', student.color);
      $(`student-${student.id}`).textContent = `${student.name} · ${student.detail}`;
    });
    refreshTooltip();
  }
  function beginSimulation() {
    reset(); makeStudents();
    discussion.begin({mode, algorithm: $('algorithm').value});
    for (const id of ['run', 'student-count', 'algorithm', 'samples', 'starting-point', 'learning-rate']) $(id).disabled = true;
  }
  const nodes = Array.from({length: 15}, (_, i) => {
    const depth = Math.floor(Math.log2(i + 1));
    const slot = i - (2 ** depth - 1);
    return { id: i, x: (slot + .5) * 600 / (2 ** depth) + 20, y: 50 + depth * 85 };
  });
  const svgElement = (tag, attrs) => {
    const element = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    return element;
  };
  function drawGraph() {
    $('graph').replaceChildren();
    nodes.slice(1).forEach(node => {
      const parent = nodes[Math.floor((node.id - 1) / 2)];
      $('graph').append(svgElement('line', {id: `edge-${node.id}`, class: 'graph-edge', x1: parent.x, y1: parent.y, x2: node.x, y2: node.y}));
    });
    nodes.forEach(node => {
      const group = svgElement('g', {id: `node-${node.id}`, class: 'graph-node', 'data-node-id': node.id});
      group.append(svgElement('circle', {cx: node.x, cy: node.y, r: 19}));
      const label = svgElement('text', {x: node.x, y: node.y});
      label.textContent = String.fromCharCode(65 + node.id);
      group.append(label);
      $('graph').append(group);
    });
  }
  function stop() {
    clearInterval(timer);
    timer = null;
    $('run').disabled = false;
    $('algorithm').disabled = false;
    $('samples').disabled = false;
    $('starting-point').disabled = false;
    $('learning-rate').disabled = false;
    $('student-count').disabled = false;
  }
  // Matches starterlab/experiments/gradient-descent-2d/funcs/gradient.py.
  function objective(x, y) {
    return ((x - 20) ** 2 + 10 * (y - 20) ** 2) * (5 * (x + 20) ** 2 + (y + 20) ** 2 + 100) / 100;
  }
  function derivative(x, y) {
    const a = (x - 20) ** 2 + 10 * (y - 20) ** 2;
    const b = 5 * (x + 20) ** 2 + (y + 20) ** 2 + 100;
    return [(2 * (x - 20) * b + a * 10 * (x + 20)) / 100,
      (20 * (y - 20) * b + a * 2 * (y + 20)) / 100];
  }
  const plotPoint = ([x, y]) => [50 + (x + 40) / 80 * 540, 355 - (y + 40) / 80 * 320];
  const randomStarts = () => $('starting-point').value === 'random';
  function drawGradient() {
    const canvas = $('gradient'), ctx = canvas.getContext('2d');
    hitMaps.gradient.clear();
    if (!terrain) {
      terrain = document.createElement('canvas'); terrain.width = 640; terrain.height = 410;
      const background = terrain.getContext('2d');
      for (let row = 0; row < 80; row++) for (let col = 0; col < 135; col++) {
        const value = Math.log1p(objective(-40 + (col + .5) / 135 * 80, 40 - (row + .5)));
        // Quantized logarithmic color bands make both basins visible.
        const band = Math.floor(value / 16 * 18) / 18;
        background.fillStyle = `hsl(${145 - band * 15} 24% ${97 - band * 42}%)`;
        background.fillRect(50 + col * 4, 35 + row * 4, 4, 4);
      }
      background.font = '13px system-ui'; background.fillStyle = '#42594c';
      background.strokeStyle = '#b1c4b7'; background.lineWidth = 1;
      background.strokeRect(50, 35, 540, 320);
      for (const value of [-40, -20, 0, 20, 40]) {
        const [px, py] = plotPoint([value, value]);
        background.textAlign = 'center'; background.fillText(String(value), px, 377);
        background.textAlign = 'right'; background.fillText(String(value), 41, py + 4);
      }
      background.textAlign = 'center'; background.fillText('x', 320, 400);
      background.fillText('y', 20, 24);
      background.textAlign = 'left'; background.fillText('Objective landscape · lighter = lower', 50, 20);
    }
    ctx.clearRect(0, 0, 640, 410); ctx.drawImage(terrain, 0, 0);
    for (const [point, label] of [[[20, 20], 'Global minimum'], [[-19.9455, -17.4455], 'Local minimum']]) {
      const [x, y] = plotPoint(point);
      ctx.strokeStyle = '#175e4e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '13px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = '#fbfcfa'; ctx.fillRect(x - 60, y + 10, 120, 21);
      ctx.fillStyle = '#175e4e'; ctx.fillText(label, x, y + 25);
    }
    const trails = students.length ? students : randomStarts() ? [] : [{path: [$('starting-point').value.split(',').map(Number)], color: '#a74420'}];
    for (const student of trails) {
      ctx.strokeStyle = student.color; ctx.lineWidth = 2; ctx.beginPath();
      student.path.forEach((point, index) => {
        const [x, y] = plotPoint(point);
        if (student.id !== undefined) addHit('gradient', x, y, student.id, `${index === 0 ? 'Start' : `Step ${index}`} · (${point[0].toFixed(2)}, ${point[1].toFixed(2)})`);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      for (const [point, color] of [[student.path[0], '#fff'], [student.path.at(-1), student.color]]) {
        const [x, y] = plotPoint(point);
        ctx.fillStyle = color; ctx.strokeStyle = student.color;
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
  function updateGradientResult() {
    if (!students.length && randomStarts()) {
      $('metric').textContent = '—'; $('result-note').textContent = 'Fresh random starts across x, y ∈ [−35, 35] on every simulation.'; return;
    }
    const paths = students.length ? students.map(s => s.path) : [[$('starting-point').value.split(',').map(Number)]];
    const mean = paths.reduce((sum, path) => sum + objective(...path.at(-1)), 0) / paths.length;
    $('metric').textContent = mean.toLocaleString(undefined, {maximumFractionDigits: 2});
    if (!students.length) { $('result-note').textContent = 'Each student starts near the selected point.'; return; }
    const global = students.filter(s => s.outcome === 'global').length;
    const local = students.filter(s => s.outcome === 'local').length;
    const limited = students.filter(s => s.outcome === 'limit').length;
    const stopped = students.filter(s => s.outcome === 'outside').length;
    const active = students.filter(s => !s.done).length;
    $('result-note').textContent = `${global} at global minimum · ${local} at local minimum · ${active} exploring${limited ? ` · ${limited} reached step limit` : ''}${stopped ? ` · ${stopped} left plot` : ''}.`;
    updateStudents();
  }
  function runGradient() {
    beginSimulation();
    students.forEach(student => {
      if (randomStarts()) {
        student.path = [[Math.random() * 70 - 35, Math.random() * 70 - 35]];
      } else {
        const start = $('starting-point').value.split(',').map(Number);
        const radius = 8 * Math.sqrt(Math.random()), angle = Math.random() * Math.PI * 2;
        student.path = [[start[0] + radius * Math.cos(angle), start[1] + radius * Math.sin(angle)]];
      }
    });
    const rate = Number($('learning-rate').value);
    drawGradient(); updateGradientResult();
    timer = setInterval(() => {
      if (discussion.paused) return;
      students.forEach(student => {
        if (student.done) return;
        for (let i = 0; i < 5; i++) {
          const [x, y] = student.path.at(-1), [dx, dy] = derivative(x, y);
          if (Math.hypot(dx, dy) < .05 || student.path.length > 800) {
            student.done = true;
            student.outcome = Math.hypot(dx, dy) < .05 ? (x > 0 ? 'global' : 'local') : 'limit';
            student.detail = `${student.path.length - 1} steps · ${student.outcome === 'limit' ? 'step limit' : student.outcome + ' minimum'}`;
            break;
          }
          const next = [x - rate * dx, y - rate * dy];
          if (!next.every(v => Number.isFinite(v) && Math.abs(v) <= 40)) {
            student.done = true; student.outcome = 'outside'; student.detail = 'Left plot; try smaller steps'; break;
          }
          student.path.push(next);
          student.detail = `${student.path.length - 1} steps · f = ${objective(...next).toFixed(1)}`;
        }
      });
      drawGradient(); updateGradientResult();
      if (students.every(s => s.done)) stop();
      discussion.checkpoint({finished: students.every(s => s.done), midway: students.some(s => s.path.length >= 31)});
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 35);
  }
  function drawConvergence() {
    const svg = $('convergence'); svg.replaceChildren();
    hitMaps.convergence.clear();
    const values = [...estimates.map(p => p.value), ...students.flatMap(s => (s.estimates || []).map(p => p.value))];
    const low = Math.min(2.8, ...values), high = Math.max(3.5, ...values);
    const y = value => 95 - (value - low) / (high - low) * 65;
    const maxSamples = Math.max(1, studentCount() * Number($('samples').value));
    svg.append(svgElement('line', {x1: 50, y1: y(Math.PI), x2: 590, y2: y(Math.PI), stroke: '#9a6349', 'stroke-dasharray': '5 4'}));
    const addText = (x, yy, text) => {
      const element = svgElement('text', {x, y: yy, fill: '#52675a', 'font-size': 13, 'font-family': 'system-ui'});
      element.textContent = text; svg.append(element);
    };
    addText(50, 17, 'Student estimates · bold green = whole class');
    addText(595, y(Math.PI) + 4, 'π'); addText(50, 120, '0');
    addText(450, 120, `${maxSamples.toLocaleString()} samples`);
    students.forEach(student => {
      if (!student.estimates?.length) return;
      student.estimates.forEach(p => addHit('convergence', 50 + p.count * students.length / maxSamples * 540, y(p.value), student.id, `${p.count} samples · π ≈ ${p.value.toFixed(4)}`));
      svg.append(svgElement('polyline', {
        points: student.estimates.map(p => `${50 + p.count * students.length / maxSamples * 540},${y(p.value)}`).join(' '),
        fill: 'none', stroke: student.color, 'stroke-width': 1, opacity: .5,
      }));
    });
    estimates.forEach(p => addHit('convergence', 50 + p.count / maxSamples * 540, y(p.value), null, `${p.count} total samples · π ≈ ${p.value.toFixed(4)}`));
    if (estimates.length) svg.append(svgElement('polyline', {
      points: estimates.map(p => `${50 + p.count / maxSamples * 540},${y(p.value)}`).join(' '),
      fill: 'none', stroke: '#175e4e', 'stroke-width': 3,
    }));
  }
  function drawMonte() {
    const canvas = $('monte'), ctx = canvas.getContext('2d');
    const cx = 320, cy = 185, radius = 155;
    if (plottedPoints === 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#f0f5f0';
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.strokeStyle = '#a3bdac'; ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - radius, cy - radius, radius * 2, radius * 2);
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    }
    // Append only new points so even 50 × 2,000 samples stay responsive.
    for (let i = plottedPoints; i < points.length; i++) {
      const p = points[i];
      addHit('monte', cx + p.x * radius, cy - p.y * radius, p.studentId, `(${p.x.toFixed(3)}, ${p.y.toFixed(3)}) · ${p.inside ? 'inside' : 'outside'} circle`);
      ctx.fillStyle = p.inside ? '#24775c' : '#bd7048';
      ctx.beginPath(); ctx.arc(cx + p.x * radius, cy - p.y * radius, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    plottedPoints = points.length;
  }
  function reset() {
    discussion.reset();
    robotDemo.reset();
    hideTooltip(); Object.values(hitMaps).forEach(map => map.clear());
    stop(); points = []; inside = 0; estimates = []; students = []; plottedPoints = 0;
    $('student-results').replaceChildren(); $('student-results').hidden = true;
    updateButton();
    $('metric').innerHTML = mode === 'graph' || mode === 'robot' ? `0 <small>/ ${studentCount()}</small>` : '—';
    $('result-note').textContent = 'Ready when you are.';
    drawGraph(); drawMonte();
    if (mode === 'monte') drawConvergence();
    if (mode === 'gradient') { drawGradient(); updateGradientResult(); }
  }
  function runGraph() {
    beginSimulation();
    const bfs = $('algorithm').value === 'bfs', visits = Array(15).fill(0);
    students.forEach(student => {
      const pending = [0]; student.order = []; student.visited = 0;
      while (pending.length) {
        const current = bfs ? pending.shift() : pending.pop(); student.order.push(current);
        let children = [current * 2 + 1, current * 2 + 2].filter(i => i < nodes.length);
        // Different valid neighbor orders give students distinct traversals.
        if (student.id && (student.id + current) % 3 === 0) children.reverse();
        pending.push(...(bfs ? children : children.reverse()));
      }
      const marker = svgElement('circle', {id: `marker-${student.id}`, 'data-student-id': student.id, r: 5, fill: student.color, stroke: '#fff', 'stroke-width': 1.5});
      const title = svgElement('title', {}); title.textContent = `Student ${student.id + 1}`; marker.append(title);
      $('graph').append(marker);
    });
    const positionMarker = (student, node) => {
      const angle = student.id * 2.399963, radius = 25 + 4 * Math.floor(student.id / 12);
      $(`marker-${student.id}`).setAttribute('cx', node.x + Math.cos(angle) * radius);
      $(`marker-${student.id}`).setAttribute('cy', node.y + Math.sin(angle) * radius);
    };
    students.forEach(s => positionMarker(s, nodes[0]));
    let tick = 0;
    timer = setInterval(() => {
      if (discussion.paused) return;
      tick++;
      students.forEach(student => {
        if (student.done || tick % (1 + student.id % 3) !== 0) return;
        const id = student.order[student.visited++]; visits[id]++;
        $(`node-${id}`).classList.add('explored');
        const circle = $(`node-${id}`).querySelector('circle');
        circle.style.fill = `hsl(155 45% ${85 - 55 * visits[id] / students.length}%)`;
        $(`node-${id}`).querySelector('text').style.fill = visits[id] / students.length > .55 ? '#fff' : '#175e4e';
        if (id) $(`edge-${id}`).classList.add('explored');
        positionMarker(student, nodes[id]);
        student.done = student.visited === student.order.length;
        student.detail = student.done ? '15 / 15 nodes · finished' : `${student.visited} / 15 nodes · at ${String.fromCharCode(65 + id)}`;
      });
      const finished = students.filter(s => s.done).length;
      $('metric').innerHTML = `${finished} <small>/ ${students.length}</small>`;
      $('result-note').textContent = `${visits.reduce((sum, count) => sum + count, 0)} total node visits. Darker nodes have been explored by more students.`;
      updateStudents();
      if (finished === students.length) stop();
      discussion.checkpoint({finished: finished === students.length, midway: visits.reduce((sum, n) => sum + n, 0) >= students.length * 4});
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 100);
  }
  function runMonte() {
    beginSimulation();
    const perStudent = Number($('samples').value);
    students.forEach(student => { student.count = 0; student.inside = 0; student.estimates = []; });
    timer = setInterval(() => {
      if (discussion.paused) return;
      students.forEach(student => {
        if (student.done) return;
        for (let n = 0; n < 40 && student.count < perStudent; n++) {
          const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1;
          const p = {x, y, inside: x * x + y * y <= 1, studentId: student.id};
          points.push(p); student.count++;
          if (p.inside) { inside++; student.inside++; }
        }
        const value = 4 * student.inside / student.count;
        student.estimates.push({count: student.count, value});
        student.done = student.count === perStudent;
        student.detail = `${student.count.toLocaleString()} points · π ≈ ${value.toFixed(3)}`;
      });
      estimates.push({count: points.length, value: 4 * inside / points.length});
      drawMonte(); drawConvergence(); updateStudents();
      $('metric').textContent = (4 * inside / points.length).toFixed(4);
      $('result-note').textContent = `${students.length} students × ${perStudent.toLocaleString()} points each · ${points.length.toLocaleString()} / ${(students.length * perStudent).toLocaleString()} sampled. Class estimate = 4 × inside / total.`;
      if (students.every(s => s.done)) stop();
      discussion.checkpoint({finished: students.every(s => s.done), midway: points.length >= students.length * perStudent * .4});
    }, 30);
  }
  const tabs = Array.from(document.querySelectorAll('[data-demo]'));
  const robotDemo = window.createRobotDemo({
    count: studentCount, onReset: reset,
    onProgress: (members, complete, midway) => {
      $('metric').innerHTML = `${members.filter(s => s.done).length} <small>/ ${members.length}</small>`;
      $('result-note').textContent = complete ? 'Finished. Compare path costs and expanded states for each student.' : 'Each student searches independently. Dashed = candidate trail; solid = found route.';
      updateStudents();
      if (complete) stop();
      discussion.checkpoint({finished: complete, midway});
    },
  });
  const discussion = window.createDiscussion({onPause: value => robotDemo.setDiscussionPaused(value)});
  function runRobot() { beginSimulation(); robotDemo.start(students); }
  function selectMode(next) {
    mode = next;
    tabs.forEach(tab => {
      const selected = tab.dataset.demo === mode;
      tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
    });
    const descriptions = {
      graph: ['ALGORITHMS / GRAPH THEORY', 'Find your way through.', 'Simulate a class exploring the same graph. Students use the selected strategy with different neighbor orders and pacing.', 'Students finished'],
      gradient: ['OPTIMIZATION / GRADIENT DESCENT', 'Find a different way down.', 'Start students randomly across the landscape, or focus on one area. Hover over their colored paths to see who reaches each minimum.', 'Mean objective f(x, y)'],
      monte: ['PROBABILITY / RANDOM SAMPLING', 'Find π in the randomness.', 'Each student samples random points. Pool their results to estimate π, and compare individual estimates with the whole class.', 'Class estimate of π'],
      robot: ['ARTIFICIAL INTELLIGENCE / SEARCH', 'Plan first. Then move.', 'Watch the whole class search one grid. Each student has a color, frontier, trail, and algorithm. Select a student to inspect their search.', 'Students finished'],
    };
    ['demo-category', 'demo-title', 'demo-description', 'metric-label'].forEach((id, index) => {
      $(id).textContent = descriptions[mode][index];
    });
    $('demo-panel').setAttribute('aria-labelledby', `${mode}-tab`);
    for (const name of Object.keys(descriptions)) {
      $(name).toggleAttribute('hidden', mode !== name);
      $(`${name}-options`).hidden = mode !== name;
    }
    $('convergence').toggleAttribute('hidden', mode !== 'monte');
    $('robot-extra').hidden = mode !== 'robot';
    $('plot-stage').hidden = mode === 'robot';
    $('playground').dataset.mode = mode;
    const legends = {
      graph: '<span>Colored dots = students</span><span class="chart-hint">Darker = more visits</span>',
      gradient: '<span><i class="legend-dot outside"></i>One path per student</span><span><i class="legend-dot pending"></i>Starting point</span>',
      monte: '<span><i class="legend-dot visited"></i>Inside circle</span><span><i class="legend-dot outside"></i>Outside circle</span><span class="chart-hint">π ≈ 3.14159</span>',
      robot: '<span>Green = expanded</span><span>Gold outline = frontier</span><span>Purple outline = current</span><span>Dot = student’s robot</span>',
    };
    $('legend').innerHTML = legends[mode];
    $('live-lab').hidden = !liveBase || mode === 'robot';
    if (liveBase && mode !== 'robot') $('live-lab').href = new URL(`exp/${experimentNames[mode]}/ui/dashboard.html`, liveBase).href;
    reset();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectMode(tab.dataset.demo));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = tabs[(index + 1) % tabs.length];
      if (event.key === 'ArrowLeft') next = tabs[(index + tabs.length - 1) % tabs.length];
      if (event.key === 'Home') next = tabs[0];
      if (event.key === 'End') next = tabs[tabs.length - 1];
      if (next) { event.preventDefault(); selectMode(next.dataset.demo); next.focus(); }
    });
  });
  $('run').addEventListener('click', () => ({graph: runGraph, gradient: runGradient, monte: runMonte, robot: runRobot})[mode]());
  $('robot-gallery-link').addEventListener('click', () => { selectMode('robot'); $('robot-tab').focus({preventScroll: true}); });
  $('reset').addEventListener('click', reset);
  $('algorithm').addEventListener('change', reset);
  $('student-count').addEventListener('change', reset);
  $('samples').addEventListener('change', reset);
  $('starting-point').addEventListener('change', reset);
  $('learning-rate').addEventListener('change', reset);
  for (const id of ['graph', 'gradient', 'monte', 'convergence']) {
    const element = $(id);
    for (const type of ['pointermove', 'pointerdown', 'click']) {
      element.addEventListener(type, event => {
        hover = {element, event: {clientX: event.clientX, clientY: event.clientY}};
        refreshTooltip();
      });
    }
    element.addEventListener('pointerleave', hideTooltip);
  }
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTooltip(); });
  window.addEventListener('scroll', hideTooltip, {passive: true});
  window.addEventListener('resize', hideTooltip);
  document.querySelectorAll('[data-experiment]').forEach(link => {
    const preview = Object.keys(experimentNames).find(name => experimentNames[name] === link.dataset.experiment);
    link.href = '#playground';
    link.querySelector('.card-link').textContent = 'Try visualization';
    link.addEventListener('click', () => {
      selectMode(preview);
      $(`${preview}-tab`).focus({preventScroll: true});
    });
  });
  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('install-commands').textContent.trim());
      $('copy-status').textContent = 'Commands copied. Paste them into your terminal.';
    } catch {
      const selection = window.getSelection(), range = document.createRange();
      range.selectNodeContents($('install-commands')); selection.removeAllRanges(); selection.addRange(range);
      $('copy-status').textContent = 'Commands selected. Press Ctrl+C or Command+C to copy.';
    }
  });
  const labUrl = window.LEAP_CONFIG?.labUrl;
  if (labUrl) {
    try {
      const base = new URL(labUrl);
      if (base.protocol !== 'https:' || base.username || base.password) throw new Error('Use a public HTTPS lab URL.');
      base.hash = ''; base.search = ''; base.pathname = base.pathname.replace(/\/?$/, '/');
      liveBase = base;
      $('live-lab').href = new URL(`exp/${experimentNames[mode]}/ui/dashboard.html`, base).href;
      $('live-lab').textContent = 'Open live experiment'; $('live-lab').hidden = false;
    } catch (error) { console.warn('LEAP lab URL is invalid:', error.message); }
  }
  selectMode('graph');
})();
