(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ns = 'http://www.w3.org/2000/svg';
  let mode = 'graph', timer = null, points = [], inside = 0;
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
    stop(); points = []; inside = 0;
    $('metric').innerHTML = mode === 'graph' ? '0 <small>/ 15</small>' : '—';
    $('result-note').textContent = 'Ready when you are.';
    drawGraph(); drawMonte();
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
      drawMonte();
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
    const isGraph = mode === 'graph';
    $('demo-panel').setAttribute('aria-labelledby', isGraph ? 'graph-tab' : 'monte-tab');
    $('graph').toggleAttribute('hidden', !isGraph); $('monte').hidden = isGraph;
    $('graph-options').hidden = !isGraph; $('monte-options').hidden = isGraph;
    $('demo-category').textContent = isGraph ? 'ALGORITHMS / GRAPH THEORY' : 'PROBABILITY / RANDOM SAMPLING';
    $('demo-title').textContent = isGraph ? 'Find your way through.' : 'Find π in the randomness.';
    $('demo-description').textContent = isGraph ? 'Breadth first or depth first? Explore the same graph and see how the order changes.' : 'Drop points into a square. The fraction inside its circle gives you an estimate of π. More samples, a clearer picture.';
    $('metric-label').textContent = isGraph ? 'Nodes explored' : 'Estimate of π';
    $('run').textContent = isGraph ? 'Run search' : 'Sample points';
    $('legend').innerHTML = isGraph ? '<span><i class="legend-dot visited"></i>Explored</span><span><i class="legend-dot pending"></i>Waiting</span><span class="chart-hint">Start at A</span>' : '<span><i class="legend-dot visited"></i>Inside circle</span><span><i class="legend-dot outside"></i>Outside circle</span><span class="chart-hint">π ≈ 3.14159</span>';
    reset();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectMode(tab.dataset.demo));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = tabs[1 - index];
      if (event.key === 'Home') next = tabs[0];
      if (event.key === 'End') next = tabs[tabs.length - 1];
      if (next) { event.preventDefault(); selectMode(next.dataset.demo); next.focus(); }
    });
  });
  $('run').addEventListener('click', () => mode === 'graph' ? runGraph() : runMonte());
  $('reset').addEventListener('click', reset);
  $('algorithm').addEventListener('change', reset);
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
      $('live-lab').href = base.href; $('live-lab').hidden = false;
      const entries = {'graph-search':'dashboard.html', 'gradient-descent-2d':'dashboard.html', 'monte-carlo':'dashboard.html'};
      document.querySelectorAll('[data-experiment]').forEach(link => {
        const name = link.dataset.experiment;
        link.href = new URL(`exp/${name}/ui/${entries[name]}`, base).href;
        link.querySelector('.card-link').textContent = 'Open live experiment';
      });
    } catch (error) { console.warn('LEAP lab URL is invalid:', error.message); }
  }
  reset();
})();
