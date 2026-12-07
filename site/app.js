(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ns = 'http://www.w3.org/2000/svg';
  let mode = 'graph', timer = null, points = [], inside = 0, estimates = [], path = [];
  let liveBase = null, terrain = null;
  const experimentNames = {graph: 'graph-search', gradient: 'gradient-descent-2d', monte: 'monte-carlo'};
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
      const group = svgElement('g', {id: `node-${node.id}`, class: 'graph-node'});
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
  function drawGradient() {
    const canvas = $('gradient'), ctx = canvas.getContext('2d');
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
    if (path.length) {
      ctx.strokeStyle = '#a74420'; ctx.lineWidth = 2.5; ctx.beginPath();
      path.forEach((point, index) => {
        const [x, y] = plotPoint(point);
        if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
      for (const [point, color] of [[path[0], '#fff'], [path[path.length - 1], '#a74420']]) {
        const [x, y] = plotPoint(point);
        ctx.fillStyle = color; ctx.strokeStyle = '#a74420';
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }
  }
  function updateGradientResult(message) {
    const [x, y] = path[path.length - 1];
    $('metric').textContent = objective(x, y).toLocaleString(undefined, {maximumFractionDigits: 2});
    $('result-note').textContent = `${path.length - 1} steps · (${x.toFixed(2)}, ${y.toFixed(2)}). ${message}`;
  }
  function runGradient() {
    reset();
    $('run').disabled = true; $('starting-point').disabled = true; $('learning-rate').disabled = true;
    const rate = Number($('learning-rate').value);
    timer = setInterval(() => {
      for (let i = 0; i < 5; i++) {
        const [x, y] = path[path.length - 1], [dx, dy] = derivative(x, y);
        if (Math.hypot(dx, dy) < .05 || path.length > 800) {
          stop(); drawGradient();
          updateGradientResult(Math.hypot(dx, dy) < .05 ? (x > 0 ? 'Reached the global minimum.' : 'Reached the local minimum.') : 'Step limit reached. Try a larger learning rate.');
          return;
        }
        const next = [x - rate * dx, y - rate * dy];
        if (!next.every(v => Number.isFinite(v) && Math.abs(v) <= 40)) {
          stop(); updateGradientResult('Step left the plotted area. Choose a smaller learning rate.'); return;
        }
        path.push(next);
      }
      drawGradient(); updateGradientResult('Following the negative gradient…');
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 35);
  }
  function drawConvergence() {
    const svg = $('convergence'); svg.replaceChildren();
    const values = estimates.map(p => p.value);
    const low = Math.min(2.8, ...values), high = Math.max(3.5, ...values);
    const y = value => 95 - (value - low) / (high - low) * 65;
    const maxSamples = Math.max(500, points.length);
    svg.append(svgElement('line', {x1: 50, y1: y(Math.PI), x2: 590, y2: y(Math.PI), stroke: '#9a6349', 'stroke-dasharray': '5 4'}));
    const addText = (x, yy, text) => {
      const element = svgElement('text', {x, y: yy, fill: '#52675a', 'font-size': 13, 'font-family': 'system-ui'});
      element.textContent = text; svg.append(element);
    };
    addText(50, 17, 'Estimate of π as samples accumulate');
    addText(595, y(Math.PI) + 4, 'π'); addText(50, 120, '0');
    addText(450, 120, `${maxSamples.toLocaleString()} samples`);
    if (estimates.length) svg.append(svgElement('polyline', {
      points: estimates.map(p => `${50 + p.count / maxSamples * 540},${y(p.value)}`).join(' '),
      fill: 'none', stroke: '#175e4e', 'stroke-width': 2,
    }));
  }
  function drawMonte() {
    const canvas = $('monte'), ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cx = 320, cy = 185, radius = 155;
    ctx.fillStyle = '#f0f5f0';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.strokeStyle = '#a3bdac'; ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();
    for (const p of points) {
      ctx.fillStyle = p.inside ? '#24775c' : '#bd7048';
      ctx.beginPath(); ctx.arc(cx + p.x * radius, cy - p.y * radius, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
  function reset() {
    stop(); points = []; inside = 0; estimates = [];
    path = [$('starting-point').value.split(',').map(Number)];
    $('metric').innerHTML = mode === 'graph' ? '0 <small>/ 15</small>' : '—';
    $('result-note').textContent = 'Ready when you are.';
    drawGraph(); drawMonte();
    if (mode === 'monte') drawConvergence();
    if (mode === 'gradient') { drawGradient(); updateGradientResult('Ready when you are.'); }
  }
  function runGraph() {
    reset();
    const pending = [0], order = [], bfs = $('algorithm').value === 'bfs';
    while (pending.length) {
      const current = bfs ? pending.shift() : pending.pop();
      order.push(current);
      const children = [current * 2 + 1, current * 2 + 2].filter(i => i < nodes.length);
      pending.push(...(bfs ? children : children.reverse()));
    }
    $('run').disabled = true; $('algorithm').disabled = true;
    let visited = 0;
    timer = setInterval(() => {
      const id = order[visited++];
      $(`node-${id}`).classList.add('explored');
      if (id) $(`edge-${id}`).classList.add('explored');
      $('metric').innerHTML = `${visited} <small>/ 15</small>`;
      if (visited === order.length) {
        stop();
        $('result-note').textContent = `Visit order: ${order.map(i => String.fromCharCode(65 + i)).join(' · ')}`;
      } else $('result-note').textContent = `Exploring node ${String.fromCharCode(65 + id)}…`;
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 25 : 230);
  }
  function runMonte() {
    if (points.length >= 10000) reset();
    const target = Math.min(points.length + Number($('samples').value), 10000);
    $('run').disabled = true; $('samples').disabled = true;
    timer = setInterval(() => {
      for (let n = 0; n < 40 && points.length < target; n++) {
        const x = Math.random() * 2 - 1, y = Math.random() * 2 - 1;
        const p = {x, y, inside: x * x + y * y <= 1};
        points.push(p); if (p.inside) inside++;
      }
      estimates.push({count: points.length, value: 4 * inside / points.length});
      drawMonte(); drawConvergence();
      $('metric').textContent = (4 * inside / points.length).toFixed(4);
      $('result-note').textContent = `${inside.toLocaleString()} inside / ${points.length.toLocaleString()} points × 4${points.length === 10000 ? '. Next run starts fresh.' : ''}`;
      if (points.length >= target) stop();
    }, 25);
  }
  const tabs = Array.from(document.querySelectorAll('[data-demo]'));
  function selectMode(next) {
    mode = next;
    tabs.forEach(tab => {
      const selected = tab.dataset.demo === mode;
      tab.setAttribute('aria-selected', String(selected)); tab.tabIndex = selected ? 0 : -1;
    });
    const descriptions = {
      graph: ['ALGORITHMS / GRAPH THEORY', 'Find your way through.', 'Breadth first or depth first? Explore the same graph and see how the order changes.', 'Nodes explored', 'Run search'],
      gradient: ['OPTIMIZATION / GRADIENT DESCENT', 'Find a different way down.', 'Explore the starter lab’s two-basin objective. Change the starting point or step size and watch the path approach a minimum.', 'Objective f(x, y)', 'Run descent'],
      monte: ['PROBABILITY / RANDOM SAMPLING', 'Find π in the randomness.', 'Drop points into a square. The fraction inside its circle estimates π. Watch the estimate fluctuate as samples accumulate.', 'Estimate of π', 'Sample points'],
    };
    ['demo-category', 'demo-title', 'demo-description', 'metric-label', 'run'].forEach((id, index) => {
      $(id).textContent = descriptions[mode][index];
    });
    $('demo-panel').setAttribute('aria-labelledby', `${mode}-tab`);
    for (const name of Object.keys(descriptions)) {
      $(name).toggleAttribute('hidden', mode !== name);
      $(`${name}-options`).hidden = mode !== name;
    }
    $('convergence').toggleAttribute('hidden', mode !== 'monte');
    const legends = {
      graph: '<span><i class="legend-dot visited"></i>Explored</span><span><i class="legend-dot pending"></i>Waiting</span><span class="chart-hint">Start at A</span>',
      gradient: '<span><i class="legend-dot outside"></i>Descent path</span><span><i class="legend-dot pending"></i>Starting point</span>',
      monte: '<span><i class="legend-dot visited"></i>Inside circle</span><span><i class="legend-dot outside"></i>Outside circle</span><span class="chart-hint">π ≈ 3.14159</span>',
    };
    $('legend').innerHTML = legends[mode];
    if (liveBase) $('live-lab').href = new URL(`exp/${experimentNames[mode]}/ui/dashboard.html`, liveBase).href;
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
  $('run').addEventListener('click', () => ({graph: runGraph, gradient: runGradient, monte: runMonte})[mode]());
  $('reset').addEventListener('click', reset);
  $('algorithm').addEventListener('change', reset);
  $('starting-point').addEventListener('change', reset);
  $('learning-rate').addEventListener('change', reset);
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
  reset();
})();
