/* Instructor-led prompts: deterministic checkpoints, no student data collection. */
window.createDiscussion = function ({onPause}) {
  const $ = id => document.getElementById(id);
  let context = null, paused = false, complete = false, seen = new Set();
  const prompts = {
    bfs: [
      ['Look at the student dots. Why might they be on different nodes even though everyone is using BFS? If we synchronized their speed, would they necessarily overlap?',
        'Each student has an independent traversal. The simulation varies both pacing and valid neighbor order. Synchronizing speed alone does not guarantee overlap: siblings may still be visited in different orders. With one student, predict what would change if more students joined.'],
      ['What must every student’s BFS order have in common, even when their exact node sequences differ? Could a student visit a depth-3 node before finishing depth 2?',
        'On this tree, BFS visits nodes in nondecreasing depth from the root. All depth-2 nodes must be visited before any depth-3 node. Neighbor order may change the order within a level. Ask students to contrast this with DFS in a second run.'],
    ],
    dfs: [
      ['Predict the next branch a student will explore. Why can one DFS traversal go deep while another student is still near the root?',
        'DFS follows a branch before backtracking. Neighbor ordering selects which branch is followed, while different pacing changes how far each student has progressed. All students have independent searches.'],
      ['How would the exploration pattern change if we switched this same class to BFS? Which strategy would find a shallow goal first?',
        'BFS expands level by level; DFS follows a branch and backtracks. On an unweighted graph, BFS finds a goal with the fewest edges. DFS does not guarantee that. This demo traverses the whole tree rather than stopping at a goal.'],
    ],
    gradient: [
      ['Predict which minimum each visible path will approach. What do the starting positions and early directions tell you? Is the lowest point guaranteed?',
        'Gradient descent follows local slope information. Different starting positions can enter different basins of attraction; reaching the global minimum is not guaranteed. Inspect the actual paths rather than assuming this run will show both basins.'],
      ['What did this class’s final positions reveal about initialization? What would you change next to test whether the starting point or learning rate matters more?',
        'Compare initial positions with final basins and any step-limit or out-of-plot outcomes. Vary one factor at a time. Fresh random starts can change the class outcome; selected local areas also include jitter, so exact paired comparisons need fixed starting points.'],
    ],
    monte: [
      ['Why do students get different estimates of π from the same procedure? Predict what will happen to the individual curves and the pooled estimate as more samples arrive.',
        'Each student draws independent random samples. Sampling variability produces different estimates. More samples usually improve precision, but a particular estimate can temporarily move farther from π. The pooled estimate uses all students’ samples.'],
      ['Did every curve move steadily toward π? Why might the whole-class estimate be more stable than an individual estimate?',
        'Convergence is not monotonic. Pooling independent samples increases the sample size and typically reduces sampling error. With one student, the individual and class estimates coincide. Repeat runs to distinguish a general tendency from a lucky result.'],
    ],
    robot: [
      ['Inspect the explored cells and frontier. What is this strategy prioritizing: distance to the goal, cost so far, or both? Predict whether its route will be cheapest.',
        'Greedy prioritizes h, Dijkstra g, and A* g + h. Switch the focused strategy to compare the same student’s task when running all three. The robot stays at its start while the search explores candidate states; explored cells are not its driven route.'],
      ['Compare route cost, step count, and expanded states. Is the route with the fewest steps always cheapest? Did the cheapest searches do the same amount of work?',
        'With terrain costs, shortest by steps and cheapest by cost can differ. Dijkstra and A* are optimal here because costs are positive and Manhattan distance is consistent. Greedy need not be optimal. Expansion counts depend on the map and tie order. If no route exists, discuss what the explored region tells you; if start equals goal, the route costs zero.'],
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
