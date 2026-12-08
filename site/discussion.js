/* Instructor-led prompts: deterministic checkpoints, no student data collection. */
window.createDiscussion = function ({onPause}) {
  const $ = id => document.getElementById(id);
  let context = null, paused = false, complete = false, seen = new Set();
  const prompts = {
    bfs: [
      ['Why are students on different nodes even though they are all using BFS?',
        'Each student has an independent traversal. The simulation varies both pacing and valid neighbor order. Even if students visit one node on the same animation tick, siblings may still be visited in different orders. With one student, predict what would change if more students joined.'],
      ['What must every student’s BFS traversal have in common, despite their different node orders?',
        'On this tree, BFS visits nodes in nondecreasing depth from the root. All depth-2 nodes must be visited before any depth-3 node. Neighbor order may change the order within a level. Ask students to contrast this with DFS in a second run.'],
    ],
    dfs: [
      ['Why can one student’s DFS be deep in a branch while another is near the root?',
        'DFS follows a branch before backtracking. Neighbor ordering selects which branch is followed, while different pacing changes how far each student has progressed. All students have independent searches.'],
      ['How would the exploration pattern change if this class used BFS instead?',
        'BFS expands level by level; DFS follows a branch and backtracks. On an unweighted graph, BFS finds a goal with the fewest edges. DFS does not guarantee that. This demo traverses the whole tree rather than stopping at a goal.'],
    ],
    gradient: [
      ['Which minimum do you predict each visible path will approach?',
        'Gradient descent follows local slope information. Different starting positions can enter different basins of attraction; reaching the global minimum is not guaranteed. Inspect the actual paths rather than assuming this run will show both basins.'],
      ['How did the students’ starting positions affect where they ended up?',
        'Compare initial positions with final basins and any step-limit or out-of-plot outcomes. Vary one factor at a time. Fresh random starts can change the class outcome; selected local areas also include jitter, so exact paired comparisons need fixed starting points.'],
    ],
    monte: [
      ['Why do students get different estimates of π from the same procedure?',
        'Each student draws independent random samples. Sampling variability produces different estimates. More samples usually improve precision, but a particular estimate can temporarily move farther from π. The pooled estimate uses all students’ samples.'],
      ['Why might the whole-class estimate be more stable than an individual student’s estimate?',
        'Convergence is not monotonic. Pooling independent samples increases the sample size and typically reduces sampling error. With one student, the individual and class estimates coincide. Repeat runs to distinguish a general tendency from a lucky result.'],
    ],
    robot: [
      ['Why do the students’ frontiers spread differently across this grid?',
        'Each student has an independent frontier. Greedy prioritizes h, Dijkstra g, and A* g + h. Different endpoints also change the search: use the same-start-and-goal setting to isolate algorithm differences. Dashed trails are parent chains to the state currently being expanded; robots remain at their starts until a route is found.'],
      ['For students with the same start and goal, how do route cost and search effort compare?',
        'Compare only students with the same endpoints and map. If this run used different endpoints, rerun with the same start and goal. With terrain costs, shortest by steps and cheapest by cost can differ. Dijkstra and A* are optimal here because costs are positive and Manhattan distance is consistent. Greedy need not be optimal. Expansion counts depend on the map and tie order. If no route exists, discuss what the explored region tells you; if start equals goal, the route costs zero.'],
    ],
  };
  function hide(restore = false) {
    const focused = $('discussion-card').contains(document.activeElement);
    $('discussion-card').hidden = true;
    paused = false; onPause(false);
    if (restore && focused) ($('discussion-enabled').checked ? $('discussion-ask') : $('discussion-enabled')).focus();
  }
  function show(phase) {
    if (!context || !$('discussion-enabled').checked) return;
    seen.add(phase); paused = phase === 'mid'; onPause(paused);
    const key = context.mode === 'graph' ? context.algorithm : context.mode;
    const [question, note] = prompts[key][phase === 'mid' ? 0 : 1];
    $('discussion-stage').textContent = phase === 'mid' ? 'Pause & predict' : 'Reflect & compare';
    $('discussion-question').textContent = question;
    $('discussion-note').textContent = note;
    $('discussion-answer').open = false;
    $('discussion-continue').textContent = phase === 'mid' ? 'Continue simulation' : 'Back to results';
    $('discussion-card').hidden = false;
  }
  $('discussion-enabled').addEventListener('change', () => {
    $('discussion-ask').hidden = !$('discussion-enabled').checked;
    if (!$('discussion-enabled').checked) hide(true);
    else if (context) show(complete ? 'end' : 'mid');
  });
  $('discussion-ask').hidden = !$('discussion-enabled').checked;
  $('discussion-ask').addEventListener('click', () => show(complete ? 'end' : 'mid'));
  $('discussion-continue').addEventListener('click', () => hide(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !$('discussion-card').hidden) hide(true);
  });
  return {
    get paused() { return paused; },
    begin(next) { context = next; complete = false; seen.clear(); $('discussion-ask').disabled = false; },
    reset() { hide(); context = null; complete = false; seen.clear(); $('discussion-ask').disabled = true; },
    checkpoint({finished = false, midway = false}) {
      if (!context) return;
      complete = finished;
      if (!$('discussion-enabled').checked) return;
      if (finished && !seen.has('end')) show('end');
      else if (!finished && midway && !seen.has('mid')) show('mid');
    },
  };
};
