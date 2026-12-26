import {t} from './i18n.js?v=f7ec9e24cf8c9556';
import {subjectHref} from './subjects.js?v=f7ec9e24cf8c9556';

const labels = {done: 'graph.completed', learning: 'graph.inProgress', open: 'graph.available', locked: 'map.locked'};
const reasons = {paused: 'graph.paused', prerequisites: 'map.prerequisites', pending: 'graph.pending',
  read_only: 'graph.readOnly', cooldown: 'map.cooldown', skipped: 'map.skipped', version: 'map.version'};
const spacing = 178, pitch = 102;

function stateOf(item) {
  if (item.status === 'completed') return 'done';
  if (!item.can_learn) return 'locked';
  return item.status === 'in_progress' ? 'learning' : 'open';
}

function counted(item) {
  return item.member !== false && item.blocker !== 'pending';
}

// Each layer follows all of its prerequisites. Stable author order is preserved
// within a layer. Spill wide layers into columns rather than a huge vertical pane.
export function courseMapLayout(graph, resumeId) {
  const nodes = new Map(graph.nodes.map(item => [item.id, {
    item, state: stateOf(item), parents: [], children: [], level: 0, degree: 0,
  }]));
  for (const {from, to} of graph.edges) {
    const parent = nodes.get(from), child = nodes.get(to);
    if (!parent || !child) continue;
    parent.children.push(child);
    child.parents.push(parent);
    child.degree++;
  }
  const pending = [...nodes.values()].filter(n => !n.degree);
  for (const n of pending) for (const child of n.children) {
    child.level = Math.max(child.level, n.level + 1);
    if (!--child.degree) pending.push(child);
  }
  if (pending.length !== nodes.size) throw Error('invalid_graph');
  const layers = [];
  for (const n of nodes.values()) (layers[n.level] ||= []).push(n);
  const columns = [];
  for (const layer of layers) {
    const rows = layers.length === 1 ? Math.min(5, Math.ceil(layer.length / 5)) : 5;
    for (let i = 0; i < layer.length; i += rows) columns.push(layer.slice(i, i + rows));
  }
  const rows = Math.max(0, ...columns.map(items => items.length));
  columns.forEach((items, col) => items.forEach((n, row) => {
    n.col = col; n.row = row;
    n.x = (col + .5) * spacing;
    n.y = 33 + row * pitch;
  }));
  const members = columns.flat().filter(n => counted(n.item));
  const eligible = members.filter(n => n.state === 'learning' || n.state === 'open');
  const inProgress = eligible.filter(n => n.state === 'learning');
  const next = eligible.find(n => n.item.id === resumeId) || inProgress[0] || eligible[0];
  return {nodes, columns, next, inProgress, rows, total: members.length, done: members.filter(n => n.state === 'done').length};
}

// Only the fresh, scoped graph decides which lessons can be resumed. The
// course's existing tasks can break ties but cannot introduce another node.
function currentLesson(inProgress, courseId, tasks) {
  if (inProgress.length < 2) return inProgress[0]?.item.id;
  const starts = new Map();
  for (const task of tasks) {
    if (task.course_id !== courseId || task.type !== 'Lesson' || task.status !== 'in_progress') continue;
    const time = Date.parse(task.started_at);
    if (Number.isFinite(time)) starts.set(task.topic_id, time);
  }
  const started = n => starts.get(n.item.id) ?? -Infinity;
  return inProgress.reduce((a, b) => started(b) > started(a) ? b : a).item.id;
}

// The atlas keeps its own geometry. Share the dashboard's eligibility, ordering
// and counts without loading the personal report or creating a second diagram.
export function courseGraphWithProgress(graph, section, tasks = []) {
  if (section) {
    if (section.course_id !== graph.course_id || section.subject_id !== graph.subject_id) throw Error('wrong_course');
    // A section can retain outside prerequisites. Neither response can grant
    // membership or visibility that the other one withheld.
    const scope = new Map(section.nodes.map(n => [n.id || n.topic_id, n]));
    const nodes = graph.nodes.filter(n => scope.has(n.id)).map(n =>
      scope.get(n.id).member === false ? {...n, member: false, can_learn: false} : n);
    const visible = new Set(nodes.map(n => n.id));
    const edges = section.edges.filter(e => visible.has(e.from) && visible.has(e.to));
    graph = {...graph, title: section.title, outline: section.outline, nodes, edges};
  }
  const {nodes, next, inProgress, done, total} = courseMapLayout(graph);
  const currentId = currentLesson(inProgress, graph.course_id, tasks);
  return {...graph, learning: {done, total, currentId, nextId: next?.item.id, labels, reasons},
    nodes: graph.nodes.map(item => ({...item, counted: counted(item), mapState: nodes.get(item.id).state}))};
}

function connector(a, b) {
  const start = 'M' + a.x + ' ' + a.y;
  if (b.col === a.col + 1) {
    const bend = spacing * .78;
    return start + ' C' + (a.x + bend) + ' ' + a.y + ' ' + (b.x - bend) + ' ' + b.y + ' ' + b.x + ' ' + b.y;
  }
  // Route long connections in the gutter above the row, clear of intervening nodes.
  const lane = a.y - 25;
  return start + ' q30 0 44 -13 t44 -12 H' + (b.x - 94) + ' C' + (b.x - 52) + ' ' + lane
    + ' ' + (b.x - 72) + ' ' + b.y + ' ' + b.x + ' ' + b.y;
}

function renderGraph(target, graph, course, {node, link, control, resumeId}) {
  const {nodes, columns, next, rows, total, done} = courseMapLayout(graph, resumeId);
  if (!nodes.size) {
    target.replaceChildren(node('p', 'dashMuted mapNote', t('map.empty')));
    return;
  }
  const dot = state => {
    const icon = node('span', 'mapDot ' + state, state === 'done' ? '✓' : '');
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  };
  const legend = node('div', 'mapLegend');
  for (const [state, label] of Object.entries(labels)) {
    const item = node('span', '', t(label)); item.prepend(dot(state)); legend.append(item);
  }
  const jump = control(t('map.next'), 'mapNext', () => select(next, true));
  jump.prepend(dot('recommended'));
  if (next) legend.append(jump);
  const progress = node('strong', 'mapProgress', t('map.progress', {done, total}));
  if (total) legend.append(progress);

  const viewport = node('div', 'mapViewport'), board = node('div', 'mapBoard');
  viewport.setAttribute('role', 'group');
  viewport.setAttribute('aria-label', t('map.keyboard'));
  const width = columns.length * spacing, height = rows * pitch + 8;
  board.style.setProperty('--columns', columns.length);
  board.style.height = height + 34 + 'px';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '100%');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('height', height);
  svg.setAttribute('aria-hidden', 'true');
  board.append(svg);
  const paths = new Map();
  const detail = node('div', 'mapDetail');
  detail.setAttribute('aria-live', 'polite');
  const find = node('select', 'mapFind');
  find.setAttribute('aria-label', t('map.locate'));
  find.onchange = () => select(nodes.get(find.value), true);
  for (const [i, items] of columns.entries()) {
    const tick = node('span', 'mapTick', String(i + 1).padStart(2, '0'));
    tick.style.left = (i * 100 / columns.length) + '%';
    tick.setAttribute('aria-hidden', 'true');
    board.append(tick);
    for (const n of items) {
      const {item, state} = n;
      for (const parent of n.parents) {
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', connector(parent, n));
        path.classList.toggle('earned', parent.state === 'done');
        svg.append(path);
        for (const end of [parent, n]) {
          if (!paths.has(end)) paths.set(end, []);
          paths.get(end).push(path);
        }
      }
      const button = n.button = control('', 'mapNode', () => select(n));
      button.style.left = (n.x * 100 / width) + '%'; button.style.top = n.y + 'px';
      button.tabIndex = -1;
      button.dataset.state = state;
      button.classList.toggle('recommended', n === next);
      button.setAttribute('aria-pressed', 'false');
      const description = [item.title, t(labels[state])];
      if (Number.isFinite(item.progress)) description.push(item.progress + '%');
      if (n === next) description.push(t('map.next'));
      if (item.member === false) description.push(t('graph.external'));
      if (item.blocker) description.push(t(reasons[item.blocker]));
      button.setAttribute('aria-label', button.title = description.join(' · '));
      button.append(dot(state), node('span', 'mapName', item.title));
      button.onkeydown = event => {
        const col = n.col + (event.key === 'ArrowRight' ? 1 : -1);
        let candidate;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') candidate = columns[col]?.[n.row] || columns[col]?.at(-1);
        else if (event.key === 'ArrowUp') candidate = items[n.row - 1];
        else if (event.key === 'ArrowDown') candidate = items[n.row + 1];
        else if (event.key === 'Home') candidate = columns[0][0];
        else if (event.key === 'End') candidate = columns.at(-1).at(-1);
        else return;
        event.preventDefault();
        if (candidate) select(candidate, true);
      };
      board.append(button);
      if (nodes.size > 12) {
        const opt = node('option', '', item.title); opt.value = item.id; find.append(opt);
      }
    }
  }
  viewport.append(board);
  let selected;
  function highlight(n, on) {
    n.button.tabIndex = on ? 0 : -1;
    n.button.setAttribute('aria-pressed', String(on));
    for (const path of paths.get(n) || []) path.classList.toggle('selected', on);
  }
  function locate() {
    const step = board.clientWidth / columns.length;
    const slots = Math.max(1, Math.floor((viewport.clientWidth + 1) / step));
    viewport.scrollLeft = (selected.col - Math.floor(slots / 2)) * step;
  }
  function select(n, focus = false) {
    if (selected) highlight(selected, false);
    selected = n;
    highlight(n, true);
    if (focus) n.button.focus({preventScroll: true});
    find.value = n.item.id;
    locate();
    const {item, state} = n;
    const name = node('div', 'mapSelected');
    const status = [t(labels[state])];
    if (Number.isFinite(item.progress)) status.push(item.progress + '%');
    if (n === next) status.unshift(t('map.next'));
    if (item.member === false) status.push(t('graph.external'));
    if (item.blocker) status.push(t(reasons[item.blocker]));
    name.append(node('strong', '', item.title), node('span', 'dashMuted', status.join(' · ')));
    detail.replaceChildren(name);
    if (item.member !== false && (item.can_learn || state === 'done')) {
      const path = item.bank_id ? item.href : subjectHref(course.subject_id, '/topic/' + encodeURIComponent(item.topic_id)
        + '?' + new URLSearchParams({course_scope: course.id, ...(item.can_learn ? {study: '1'} : {})}));
      detail.append(link(t(state === 'done' ? 'map.revisit' : state === 'learning' ? 'map.continue' : 'map.start'), path, 'dashPrimary'));
    }
    if (n.parents.length) {
      const parentList = node('div', 'mapParents');
      parentList.append(node('span', 'dashMuted', t('map.parents')));
      for (const p of n.parents) parentList.append(control(p.item.title, 'dashLink', () => select(p, true)));
      detail.append(parentList);
    }
  }
  target.replaceChildren(legend, viewport, detail);
  if (nodes.size > 12) {
    const label = node('label', 'mapLocate dashMuted', t('map.locate')); label.append(find);
    target.append(label);
  }
  select(next || columns[0][0]);
  const observer = new ResizeObserver(locate);
  observer.observe(viewport);
  return () => observer.disconnect();
}

export function learningMap(courses, options) {
  const {node, link, control, load, subjectName, isCurrent, resume, initial} = options;
  const panel = node('section', 'dashPanel dashMap');
  const header = node('div', 'dashHeading');
  const title = node('h2', '', t('graph.title'));
  if (!courses.length) {
    panel.append(title, node('p', 'dashMuted mapNote', t('map.noCourses')));
    return panel;
  }
  const picker = node('select', 'mapPicker');
  picker.setAttribute('aria-label', t('map.course'));
  for (const course of courses) {
    const option = node('option', '', subjectName(course.subject_id) + ' · ' + course.title);
    option.value = course.id; picker.append(option);
  }
  const body = node('div', 'mapBody');
  const tools = node('div', 'dashActions');
  const byId = new Map(courses.map(c => [c.id, c]));
  let revision = 0, dispose;
  options.onLeave(() => { revision++; dispose?.(); });
  async function show() {
    dispose?.(); dispose = null;
    const course = byId.get(picker.value), ticket = ++revision;
    const current = () => ticket === revision && panel.isConnected && isCurrent();
    tools.replaceChildren(link(t('map.browse') + ' →', subjectHref(course.subject_id, '/courses/' + encodeURIComponent(course.id)), 'dashLink'));
    body.setAttribute('aria-busy', 'true');
    body.replaceChildren(node('p', 'dashMuted mapNote', t('map.loading')));
    try {
      const graph = await load(course);
      if (!current()) return;
      if (graph.course_id !== course.id || graph.subject_id !== course.subject_id) throw Error('wrong_course');
      dispose = renderGraph(body, graph, course, {...options, resumeId: resume?.course_id === course.id ? resume.topic_id : null});
    } catch {
      if (current()) body.replaceChildren(node('span', 'dashMuted', t('map.error')), control(t('news.retry'), 'dashButton', show));
    } finally {
      if (current()) body.removeAttribute('aria-busy');
    }
  }
  picker.value = [initial, resume?.course_id, courses[0].id].find(id => byId.has(id));
  picker.onchange = () => { options.remember(picker.value); show(); };
  header.append(title, picker, tools); panel.append(header, body);
  show();
  return panel;
}
