import { portalMessages } from './portal-messages.js?v=942895c3a669e54d';

// The website and self-contained graph previews share this renderer. Layout and
// gestures follow the roadmap_atlas template in GraspMemoEduProduction.
// Only projected nodes participate. A dashboard may provide section labels and
// order, but never supplies extra nodes, dependencies, or permissions.
function sectionsFor(nodes, units, t, title) {
  const remaining = new Map(nodes.map(node => [node.id, node]));
  const sections = [];
  function add(label, items) {
    if (!items.length) return;
    const key = String(sections.length);
    for (const item of items) item.region = key;
    sections.push({key, label});
  }
  for (const unit of units) {
    const items = [];
    for (const id of unit.topic_ids || []) {
      const item = remaining.get(id);
      if (item) { items.push(item); remaining.delete(id); }
    }
    add(unit.title, items);
  }
  const groups = new Map();
  for (const node of remaining.values()) {
    const label = node.member === false ? t('external') :
      node.kind === 'group' ? t('groups') :
      sections.length && node.content_status === 'not_imported' ? t('pending') :
      sections.length ? t('other') : title;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(node);
  }
  for (const [label, items] of groups) {
    // Split long, unsectioned graphs into navigable ranges without inventing units.
    const size = 48;
    for (let i = 0; i < items.length; i += size) {
      const range = items.length > size ? ' · ' + (i + 1) + '–' + Math.min(i + size, items.length) : '';
      add(label + range, items.slice(i, i + size));
    }
  }
  return sections;
}

function mark(state) {
  const dot = document.createElement('i');
  dot.className = 'atlas-mark ' + state;
  dot.setAttribute('aria-hidden', 'true');
  if (state === 'done') dot.textContent = '✓';
  return dot;
}

function progressStrip(learning, message, next) {
  const strip = document.createElement('div');
  strip.className = 'atlas-progress';
  const count = document.createElement('strong');
  count.textContent = message('map.progress', learning);
  const meter = document.createElement('progress');
  meter.max = learning.total;
  meter.value = learning.done;
  meter.setAttribute('aria-label', count.textContent);
  count.append(meter);
  const key = document.createElement('div');
  key.className = 'atlas-key';
  for (const [state, label] of Object.entries(learning.labels)) {
    const item = document.createElement('span');
    item.append(mark(state), message(label));
    key.append(item);
  }
  strip.append(count, key);
  if (next) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'atlas-next';
    const title = document.createElement('span');
    title.textContent = next.querySelector('.node-title').textContent;
    button.append(mark('recommended'), message('map.next'), title);
    button.title = message('map.locateNext') + ' · ' + next.title;
    button.addEventListener('click', () => {
      // The atlas owns selection, filters, camera movement and the inspector.
      next.click();
      next.focus({preventScroll: true});
    });
    strip.append(button);
  }
  return strip;
}

export function renderCourseGraph(target, graph, {language = 'zh', units = [], onOpenTopic, onOpenNode, bindProcessingTarget} = {}) {
  const message = (name, values = {}) => portalMessages[name][language === 'en' ? 1 : 0]
    .replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const t = (name, values) => message('graph.' + name, values);
  const {learning} = graph;
  const title = graph.title || t('title');
  const nodes = new Map((graph.nodes || []).map(node => {
    const id = node.id || node.topic_id;
    return [id, {...node, id, topic_id: id}];
  }));
  target.replaceChildren();
  target.classList.add('courseGraph');
  if (!nodes.size) { target.textContent = t('empty'); return; }
  const edges = (graph.edges || []).filter(e => nodes.has(e.from) && nodes.has(e.to))
    .map(e => ({...e, type: e.scope === 'memory_points' ? 'planned' : 'prerequisite'}));
  const incoming = new Map(), outgoing = new Map();
  for (const id of nodes.keys()) { incoming.set(id, []); outgoing.set(id, []); }
  for (const edge of edges) {
    incoming.get(edge.to).push(edge);
    outgoing.get(edge.from).push(edge);
  }
  const degree = new Map([...incoming].map(([id, parents]) => [id, parents.length]));
  const order = [...nodes.keys()].filter(id => !degree.get(id));
  for (const id of order) for (const edge of outgoing.get(id)) {
    degree.set(edge.to, degree.get(edge.to) - 1);
    if (!degree.get(edge.to)) order.push(edge.to);
  }
  if (order.length !== nodes.size) { target.textContent = t('cycle'); return; }
  const rows = units?.length ? [...nodes.values()] : order.map(id => nodes.get(id));
  const regions = sectionsFor(rows, graph.outline || units || [], t, title);
  const statusText = node => {
    if (node.content_status === 'not_imported') return t('pending');
    if (learning) {
      const parts = [message(learning.labels[node.mapState])];
      if (Number.isFinite(node.progress)) parts.push(node.progress + '%');
      if (node.id === learning.nextId) parts.push(message('map.next'));
      if (node.member === false) parts.push(t('external'));
      if (node.blocker) parts.push(message(learning.reasons[node.blocker]));
      if (node.point_prerequisite_count) {
        parts.push(message('training.graphPointPrerequisites', {count: node.point_prerequisite_count}));
      }
      return parts.join(' · ');
    }
    const name = {completed:'completed', in_progress:'inProgress', paused:'paused', read_only:'readOnly'}[node.status];
    if (node.point_prerequisite_count) {
      return portalMessages['training.graphPointPrerequisites'][language === 'en' ? 1 : 0]
        .replace('{count}', String(node.point_prerequisite_count));
    }
    return t(name || (node.frontier ? 'available' : node.status === 'not_started' ? 'notStarted' : 'imported'));
  };
  const items = rows.map(node => {
    const group = node.kind === 'group' || Boolean(node.bank_id);
    const sourceLabel = group ? t('group') : /^ma-topic-/.test(node.id) ? 'Math Academy' :
      /^(hyperskill-topic-|hyp-)/.test(node.id) ? 'Hyperskill' : t('node');
    return {
      id: node.id, title: node.title, region: node.region, sourceLabel,
      target: Boolean(node.frontier), context: statusText(node),
      conversionStatus: node.content_status === 'not_imported' ? 'pending' : undefined,
      openable: node.content_status === 'available' && Boolean(onOpenNode || (!group && onOpenTopic)),
    };
  });
  // Only the compile-time template is HTML. Titles and API data enter as text.
  target.innerHTML = atlasFrame;
  const at = selector => target.querySelector(selector);
  at('h1').textContent = title;
  for (const [selector, key] of [
    ['label[for=query]', 'find'], ['.rail-head h2', 'sectionHeading'], ['.inspect-head h2', 'relations'],
    ['.mobile-detail summary', 'relations'], ['#fit', 'all'], ['#clear', 'clear'], ['.map-foot span:last-child', 'pan'],
  ]) at(selector).textContent = t(key);
  for (const [selector, key] of [
    ['.rail','rail'], ['#mini','mini'], ['#regions','sectionHeading'], ['#sources','sourceFilter'],
    ['.inspect','relations'], ['.map','title'], ['#legend','legend'], ['.zoom-tools','zoom'],
    ['#out','zoomOut'], ['#in','zoomIn'], ['#zoom','zoomLevel'], ['#view','diagram'],
  ]) at(selector).setAttribute('aria-label', t(key));
  at('#query').placeholder = t('placeholder');
  let current, next;
  const dispose = mountRoadmapAtlas(target, {nodes: items, regions, edges}, {
    labels: {
      facts: t('facts', {nodes: items.length, regions: regions.length}), all: t('all'), map: t('title'),
      relationship: {prerequisite: t('dependency'), planned: t('points')}, material: {pending: t('pending')},
      goal: t('available'), open: t('open'), sources: t('sources'), hint: t('hint'), empty: t('resultsEmpty'),
      parents: t('parents'), children: t('children'),
    },
    bindCard(card, item) {
      const node = nodes.get(item.id);
      card.dataset.topicId = item.id;
      card.dataset.status = node.content_status === 'not_imported' ? 'pending' : node.status || 'imported';
      card.title = item.title + ' · ' + item.context;
      card.setAttribute('aria-label', card.title);
      if (learning && node.blocker !== 'pending') {
        card.dataset.state = node.mapState;
        const badge = document.createElement('span');
        badge.className = 'atlas-score';
        badge.append(mark(node.mapState));
        if (Number.isFinite(node.progress)) {
          badge.append(node.progress + '%');
          card.style.setProperty('--earned', node.progress + '%');
        }
        card.append(badge);
        if (item.id === learning.currentId) current = card;
        if (item.id === learning.nextId) {
          next = card;
          card.classList.add('recommended');
        }
      }
      if (node.content_status === 'available' && !node.bank_id && node.kind !== 'group') {
        bindProcessingTarget?.(card, {kind:'topic', id:item.id}, item.title);
      }
    },
    open(item) {
      if (!item.openable) return;
      if (onOpenNode) onOpenNode(nodes.get(item.id));
      else onOpenTopic(item.id);
    },
  });
  if (learning?.total) {
    at('.mast').after(progressStrip(learning, message, next));
    const counts = new Map(regions.map(r => [r.key, {done: 0, total: 0}]));
    for (const node of nodes.values()) {
      if (!node.counted) continue;
      const count = counts.get(node.region);
      count.total++;
      if (node.mapState === 'done') count.done++;
    }
    for (const tab of target.querySelectorAll('.rg')) {
      const count = counts.get(tab.dataset.region);
      if (count.total) {
        const label = tab.querySelector('.rg-count');
        label.textContent = count.done + '/' + count.total;
        label.title = message('map.progress', count);
      }
    }
    // Select once per mount, after the progress strip has sized the viewport.
    // Only the separate arrow opens a lesson. Keep keyboard focus in place.
    const initial = current || next;
    if (initial) {
      initial.click();
      at('#mobile-detail').open = false;
      at('.rg[aria-pressed="true"]')?.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
  }
  return dispose;
}

/* Generated by scripts/sync_roadmap_atlas.py 4fb6cef6d6e1361995b5423f3fea3b1c803c3878 */
const atlasFrame = "<main class=\"atlas\" id=\"atlas\">\n  <header class=\"mast\">\n    <div class=\"identity\"><h1></h1><p id=\"facts\"></p></div>\n    <div class=\"search-box\">\n      <label for=\"query\">查找 Topic</label>\n      <div class=\"search-line\"><input type=\"search\" id=\"query\" placeholder=\"标题、来源或编号\" aria-controls=\"results\" autocomplete=\"off\"></div>\n      <div id=\"results\" hidden></div>\n    </div>\n  </header>\n  <div class=\"workspace\">\n    <aside class=\"rail\" aria-label=\"分区与 Topic 关系\">\n      <div class=\"rail-head\"><h2>路线图分区</h2></div>\n      <button type=\"button\" id=\"mini\" class=\"mini\" aria-label=\"缩略图定位，键盘激活显示全图\"></button>\n      <nav class=\"regions\" id=\"regions\" aria-label=\"图谱分区\"></nav>\n      <div class=\"source-tools\" id=\"sources\" role=\"group\" aria-label=\"按来源筛选\"></div>\n      <section class=\"inspect\" aria-label=\"Topic 关系\">\n        <div class=\"inspect-head\"><h2>Topic 关系</h2><button type=\"button\" id=\"clear\" hidden>清除高亮</button></div>\n        <div id=\"detail\" aria-live=\"polite\"></div>\n      </section>\n    </aside>\n    <section class=\"map\" aria-label=\"学习路线图\">\n      <div class=\"tools\">\n        <div class=\"legend\" id=\"legend\" aria-label=\"图例\"></div>\n        <div class=\"zoom-tools\" aria-label=\"缩放\">\n          <button type=\"button\" id=\"out\" aria-label=\"缩小\">−</button><output id=\"zoom\" aria-label=\"缩放比例\"></output>\n          <button type=\"button\" id=\"in\" aria-label=\"放大\">+</button><button type=\"button\" class=\"fit\" id=\"fit\">全图</button>\n        </div>\n      </div>\n      <div class=\"viewport\" id=\"view\" tabindex=\"0\" role=\"region\" aria-label=\"Topic 画布。方向键平移，正负键缩放，数字 0 显示全图。\">\n        <div id=\"world\" class=\"world\"></div>\n      </div>\n      <div class=\"map-foot\"><span id=\"place\"></span><span>拖动平移 · 滚轮或双指缩放</span></div>\n    </section>\n  </div>\n  <details class=\"mobile-detail\" id=\"mobile-detail\" hidden><summary>Topic 关系</summary><div id=\"mobile-info\"></div></details>\n</main>";

// Browser counterpart of render_roadmap.position for live, unpositioned data.
// The same card and wire geometry is verified against an offline export.
function positionRoadmapAtlas(data) {
  const regions = data.regions.map(region => ({...region, items: []}));
  const groups = new Map(regions.map(region => [region.key, region.items]));
  const nodes = data.nodes.map(node => ({...node}));
  for (const node of nodes) groups.get(node.region).push(node);
  const edges = data.edges.map(edge => ({...edge}));
  const width = 202, height = 76, pitchX = 248, pitchY = 121, margin = 24;
  const columns = 3;
  const boxes = new Map();
  let y = margin;
  for (let start = 0; start < regions.length; start += 2) {
    let bottom = y;
    regions.slice(start, start + 2).forEach((region, column) => {
      const x = margin + column * (columns + 1) * pitchX;
      region.count = region.items.length;
      const h = 48 + Math.max(1, Math.ceil(region.count / columns)) * pitchY;
      region.box = [x, y, columns * pitchX + 8, h];
      region.items.forEach((node, i) => {
        node.box = [x + margin + i % columns * pitchX, y + 58 + Math.floor(i / columns) * pitchY, width, height];
        boxes.set(node.id, node.box);
      });
      bottom = Math.max(bottom, y + h);
    });
    y += (Math.ceil((bottom - y) / pitchY) + 1) * pitchY;
  }
  // Orthogonal paths share the same gaps in both columns. A small lane offset
  // keeps adjacent wires distinguishable without routing through another card.
  edges.forEach((edge, i) => {
    const [ax, ay] = boxes.get(edge.from), [bx, by] = boxes.get(edge.to);
    const lane = i % 11 - 5, gutter = bx - (pitchX - width) / 2 + lane;
    const start = ay + height, end = by - 3;
    edge.path = `M${ax + width / 2},${start} V${start + 12 + lane} H${gutter} V${end - 12 + lane} H${bx + width / 2} V${end}`;
  });
  return {
    ...data, regions: regions.map(({items, ...region}) => region), nodes, edges,
    width: Math.max(...regions.map(({box}) => box[0] + box[2])) + margin,
    height: Math.max(...regions.map(({box}) => box[1] + box[3])) + margin,
  };
}

// Shared by the standalone page and hosts that supply live, permission-filtered data.
function mountRoadmapAtlas(root, data, options = {}) {
  if (!data.width) data = positionRoadmapAtlas(data);
  const el = id => root.querySelector('#' + id);
  const labels = options.labels || {};
  const controller = new AbortController();
  const {signal} = controller;
  const view = el('view');
  const world = el('world');
  const nodes = new Map(data.nodes.map(n => [n.id, n]));
  const regions = new Map(data.regions.map(r => [r.key, r]));
  const providers = {ma:'Math Academy', hs:'Hyperskill', local:'本地课程', supplement:'专题补充'};
  const relationship = {prerequisite:'来源先修', planned:'课程所需先修', bridge:'学习衔接', ...labels.relationship};
  const materialLabels = {draft:'源端草稿', pending:'待转化', incomplete:'原材料待补', complete:'原材料齐全', ...labels.material};
  const palette = ['core','wire','front','back','local'];
  const providerLabels = new Set(data.nodes.map(node => node.sourceLabel || providers[node.provider]));
  const incoming = new Map(data.nodes.map(n => [n.id, []]));
  const outgoing = new Map(data.nodes.map(n => [n.id, []]));
  for (const edge of data.edges) {
    incoming.get(edge.to).push(edge);
    outgoing.get(edge.from).push(edge);
  }

  function dom(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function svg(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function button(text, action, css) {
    const item = dom('button', css, text);
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  }

  function positioned(item, box) {
    ['left','top','width','height'].forEach((key, index) => { item.style[key] = `${box[index]}px`; });
    return item;
  }

  const camera = {x:0,y:0,scale:1};
  const cards = new Map();
  const tabs = new Map();
  const filters = new Map();
  const pointers = new Map();
  let selected = null;
  let stage = data.regions[0].key;
  let source = '';
  let dragged = false;
  let full = false;
  const query = el('query');
  const resultList = el('results');
  const mini = el('mini');
  const diagram = svg('svg', {class:'wires', width:data.width, height:data.height, 'aria-hidden':'true'});
  const minimap = svg('svg', {viewBox:`0 0 ${data.width} ${data.height}`, 'aria-hidden':'true'});
  const miniCamera = svg('rect', {id:'camera'});
  const defs = svg('defs', {});
  for (const [id, color] of [['head','--edge'],['head-active','--accent'],['head-reading','--bridge']]) {
    const mark = svg('marker', {id, viewBox:'0 0 10 8', markerWidth:9, markerHeight:8, refX:9.5, refY:4,
      orient:'auto', markerUnits:'userSpaceOnUse'});
    mark.append(svg('path', {d:'M0 0 10 4 0 8Z',fill:`var(${color})`}));
    defs.append(mark);
  }
  diagram.append(defs);
  world.style.width = `${data.width}px`;
  world.style.height = `${data.height}px`;
  el('facts').textContent = labels.facts || `${data.nodes.length} 个 Topic · ${data.regions.length} 个分区`;

  for (const [index, region] of data.regions.entries()) {
    const color = palette[index % palette.length];
    region.color = color;
    const tab = button('', () => { setSelection(null); focusRegion(region); }, 'rg');
    tab.dataset.group = color;
    tab.dataset.region = region.key;
    tab.append(dom('i','rg-dot'), dom('span','',region.label), dom('span','rg-count',String(region.count)));
    el('regions').append(tab);
    tabs.set(region.key, tab);
    const zone = positioned(dom('div','zone'), region.box);
    zone.dataset.group = color;
    world.append(zone);
    const [x,y,w,h] = region.box;
    const box = svg('rect', {x,y,width:w,height:h,rx:10,fill:'var(--zone-bg)',stroke:'var(--zone)','data-group':color});
    minimap.append(box);
  }

  world.append(diagram);
  const paths = data.edges.map(edge => {
    const kind = edge.type === 'bridge' ? ' reading' : edge.type === 'planned' ? ' planned' : '';
    const cross = nodes.get(edge.from).region !== nodes.get(edge.to).region ? ' cross' : '';
    const path = svg('path', {d:edge.path, class:'edge'+kind+cross, 'data-from':edge.from, 'data-to':edge.to});
    diagram.append(path);
    return {edge, path};
  });

  for (const region of data.regions) {
    const label = dom('div','zone-title',region.label);
    label.dataset.group = region.color;
    label.style.left = `${region.box[0]+14}px`;
    label.style.top = `${region.box[1]+12}px`;
    if (region.reference) label.append(dom('small','',region.reference));
    world.append(label);
  }

  function sourceOf(node) {
    return node.sourceLabel || providers[node.provider];
  }

  function externalLink(url,text,css) {
    const link = dom('a',css,text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function statusOf(node) {
    if (node.materialStatus === 'draft') return 'draft';
    if (node.conversionStatus === 'pending') return 'pending';
    return node.materialStatus;
  }

  function statusBadge(node) {
    const status = statusOf(node);
    return status ? dom('span',`material ${status}`,materialLabels[status]) : null;
  }

  for (const node of data.nodes) {
    const destination = data.linkMode === 'sources' ? node.siteTopicUrl || node.url : null;
    const group = regions.get(node.region).color;
    const card = positioned(button('', () => locate(node), 'node'), node.box);
    const [x,y,w,h] = node.box;
    card.dataset.id = node.id;
    card.dataset.group = group;
    card.classList.toggle('is-goal', Boolean(node.target));
    card.title = node.title;
    options.bindCard?.(card, node);
    const origin = dom('small','node-origin',sourceOf(node));
    const badge = statusBadge(node);
    if (badge) origin.append(badge);
    card.append(dom('span','node-title',node.title),origin);
    world.append(card);
    let link;
    if (options.open && node.openable) {
      card.dataset.linked = '';
      link = positioned(button('↗', () => options.open(node), 'node-link'), [x+w-36,y+4,32,32]);
      link.title = labels.open;
      link.setAttribute('aria-label', labels.open + ' · ' + node.title);
      world.append(link);
    } else if (!options.open && destination) {
      card.dataset.linked = '';
      link = positioned(externalLink(destination,'↗','node-link'), [x+w-36,y+4,32,32]);
      link.dataset.topicId = node.id;
      link.setAttribute('aria-label', `在${node.siteTopicUrl ? '站内' : '来源网站'}打开 ${node.title}`);
      link.title = node.siteTopicUrl ? '打开站内 Topic' : '打开原课';
      world.append(link);
    }
    cards.set(node.id, {card,link});
    minimap.append(svg('rect', {x,y,width:w,height:h,fill:'var(--zone)','data-group':group}));
  }
  minimap.append(miniCamera);
  mini.append(minimap);

  for (const label of providerLabels.size > 1 ? ['', ...providerLabels] : []) {
    const item = button(label || labels.sources || '全部来源', () => filterSource(label), 'source-filter');
    item.dataset.source = label;
    filters.set(label,item);
    el('sources').append(item);
  }
  for (const kind of Object.keys(relationship)) {
    if (!data.edges.some(edge => edge.type === kind)) continue;
    const key = dom('span');
    key.append(dom('i',`line-key ${kind === 'bridge' ? 'reading' : kind}`), relationship[kind]);
    el('legend').append(key);
  }
  if (data.nodes.some(node => node.target)) {
    const key = dom('span');
    key.append(dom('i','goal-key'), labels.goal || '目标课节');
    el('legend').append(key);
  }

  const fitScale = () => Math.max(.01, Math.min((view.clientWidth-20)/data.width,(view.clientHeight-20)/data.height));
  const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
  const offset = (value, viewport, size) => size < viewport-18 ? (viewport-size)/2 : clamp(value,viewport-size-18,18);

  function paint() {
    const {clientWidth:w, clientHeight:h} = view;
    camera.x = offset(camera.x,w,data.width*camera.scale);
    camera.y = offset(camera.y,h,data.height*camera.scale);
    world.style.transform = `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`;
    world.classList.toggle('overview', camera.scale < .36);
    el('zoom').textContent = `${Math.round(camera.scale*100)}%`;
    el('out').disabled = camera.scale <= fitScale()+.001;
    el('in').disabled = camera.scale >= 2.1;
    const left = Math.max(0,-camera.x/camera.scale);
    const top = Math.max(0,-camera.y/camera.scale);
    miniCamera.setAttribute('x',left);
    miniCamera.setAttribute('y',top);
    miniCamera.setAttribute('width',Math.max(0,Math.min(data.width,(w-camera.x)/camera.scale)-left));
    miniCamera.setAttribute('height',Math.max(0,Math.min(data.height,(h-camera.y)/camera.scale)-top));
    el('place').textContent = full ? labels.all || '全图' : regions.get(stage)?.label || labels.map || '路线图';
    for (const [key,tab] of tabs) tab.setAttribute('aria-pressed',String(!full && key === stage));
  }

  function pointAt(x,y,scale,sx=view.clientWidth/2,sy=view.clientHeight/2) {
    camera.scale = clamp(scale,fitScale(),2.1);
    camera.x = sx-x*camera.scale;
    camera.y = sy-y*camera.scale;
    paint();
  }

  function zoom(factor,sx=view.clientWidth/2,sy=view.clientHeight/2) {
    const scale = clamp(camera.scale*factor,fitScale(),2.1);
    full = scale <= fitScale()+.001;
    pointAt((sx-camera.x)/camera.scale,(sy-camera.y)/camera.scale,scale,sx,sy);
  }

  function overview() {
    full = true;
    setSelection(null);
    pointAt(data.width/2,data.height/2,fitScale());
  }

  function focusRegion(region) {
    const [x,y,w] = region.box;
    stage = region.key;
    full = false;
    const mobile = view.clientWidth < 540;
    const scale = clamp((view.clientWidth-38)/w,.77,.99);
    pointAt(mobile ? x+9 : x+w/2,y,scale,mobile ? 10 : view.clientWidth/2,18);
  }

  function locate(node) {
    if (!matchesSource(node)) filterSource('');
    const [x,y,w,h] = node.box;
    stage = node.region;
    full = false;
    pointAt(x+w/2,y+h/2,clamp(camera.scale,.9,1.3));
    setSelection(node.id);
  }

  function ancestors(id) {
    const all = new Set();
    const stack = [id];
    while (stack.length) {
      const next = stack.pop();
      if (all.has(next)) continue;
      all.add(next);
      stack.push(...incoming.get(next).filter(e => e.type !== 'bridge').map(e => e.from));
    }
    return all;
  }

  function relationList(title, edges, key) {
    const section = dom('section','detail-section');
    const list = dom('ul');
    section.append(dom('h3','',title),list);
    for (const edge of edges) {
      const node = nodes.get(edge[key]);
      const row = dom('li');
      const item = button(node.title, () => locate(node));
      item.title = relationship[edge.type];
      row.append(item,dom('small','relation-group',regions.get(node.region).label));
      list.append(row);
    }
    return section;
  }

  function describe() {
    const panel = dom('div');
    if (selected) {
      const node = nodes.get(selected);
      panel.append(dom('p','detail-title',node.title));
      panel.append(dom('p','detail-meta',[sourceOf(node),node.course,regions.get(node.region).label].filter(Boolean).join(' · ')));
      const badge = statusBadge(node);
      if (badge) panel.append(badge);
      if (node.context && node.context !== node.title) panel.append(dom('p','detail-meta',node.context));
      if (options.open && node.openable) panel.append(button(labels.open, () => options.open(node), 'source-jump'));
      else if (!options.open && data.linkMode === 'sources' && node.url) panel.append(externalLink(node.url,'打开原课','source-jump'));
      if (incoming.get(selected).length) panel.append(relationList(labels.parents || '直接前置与衔接',incoming.get(selected),'from'));
      if (outgoing.get(selected).length) panel.append(relationList(labels.children || '直接后续与衔接',outgoing.get(selected),'to'));
      return panel;
    }
    const byRegion = new Map();
    for (const edge of data.edges) {
      const a = regions.get(nodes.get(edge.from).region);
      const b = regions.get(nodes.get(edge.to).region);
      if (a === b) continue;
      const name = `${a.label} → ${b.label}`;
      if (!byRegion.has(name)) byRegion.set(name,[]);
      byRegion.get(name).push(edge);
    }
    for (const [name,edges] of byRegion) {
      const details = dom('details','cross-pair');
      details.append(dom('summary','',name),relationList(labels.children || '后续 Topic',edges,'to'));
      panel.append(details);
    }
    if (!byRegion.size) panel.append(dom('p','detail-meta',labels.hint || '可选择 Topic 查看它的直接前置和后续。'));
    return panel;
  }

  function setSelection(id) {
    selected = id;
    const all = id ? ancestors(id) : new Set();
    const related = new Set(all);
    if (id) {
      incoming.get(id).forEach(e => related.add(e.from));
      outgoing.get(id).forEach(e => related.add(e.to));
    }
    world.classList.toggle('is-tracing',Boolean(id));
    for (const [key,{card,link}] of cards) {
      card.classList.toggle('current',key === id);
      card.classList.toggle('related',related.has(key));
      card.setAttribute('aria-pressed',String(key === id));
      link?.classList.toggle('related',related.has(key));
    }
    for (const {edge,path} of paths) {
      const nearby = Boolean(id && (edge.from === id || edge.to === id));
      path.classList.toggle('lit',edge.type !== 'bridge' && all.has(edge.from) && all.has(edge.to));
      path.classList.toggle('near',edge.type !== 'bridge' && nearby);
      path.classList.toggle('bridge-lit',edge.type === 'bridge' && nearby);
    }
    el('clear').hidden = !id;
    el('detail').replaceChildren(describe());
    const mobile = el('mobile-detail');
    mobile.hidden = !id;
    mobile.open = Boolean(id);
    if (id) el('mobile-info').replaceChildren(describe());
  }

  const matchesSource = node => !source || sourceOf(node) === source;

  function filterSource(label) {
    source = label;
    if (selected && !matchesSource(nodes.get(selected))) setSelection(null);
    for (const [name,item] of filters) item.setAttribute('aria-pressed',String(name === label));
    for (const [id,{card,link}] of cards) {
      const visible = matchesSource(nodes.get(id));
      card.classList.toggle('is-filtered',!visible);
      link?.classList.toggle('is-filtered',!visible);
    }
    for (const {edge,path} of paths) {
      path.classList.toggle('is-filtered',!matchesSource(nodes.get(edge.from)) || !matchesSource(nodes.get(edge.to)));
    }
    if (!resultList.hidden) search();
  }

  function search() {
    const terms = query.value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    resultList.replaceChildren();
    resultList.hidden = !terms.length;
    if (!terms.length) return;
    const choices = data.nodes.filter(node => matchesSource(node) && terms.every(term =>
      [node.title,node.context,node.course,node.sourceId,node.step,node.id,sourceOf(node),materialLabels[statusOf(node)]].join(' ').toLocaleLowerCase().includes(term)));
    for (const node of choices.slice(0,35)) {
      const result = button('',() => { locate(node); resultList.hidden = true; query.focus(); });
      result.append(dom('span','',node.title),dom('small','',`${sourceOf(node)} · ${regions.get(node.region).label}`));
      resultList.append(result);
    }
    if (!choices.length) resultList.append(dom('p','',labels.empty || '没有匹配的 Topic'));
  }

  query.addEventListener('input',search);
  query.addEventListener('keydown',e => {
    if (e.key === 'Escape' && !resultList.hidden) { e.preventDefault(); resultList.hidden = true; }
    if (!resultList.hidden && e.key === 'Enter') resultList.querySelector('button')?.click();
    if (!resultList.hidden && e.key === 'ArrowDown') { e.preventDefault(); resultList.querySelector('button')?.focus(); }
  });
  root.addEventListener('click',e => { if (!e.target.closest('.search-box')) resultList.hidden = true; }, {signal});
  el('clear').onclick = () => setSelection(null);
  el('fit').onclick = overview;
  el('out').onclick = () => zoom(1/1.2);
  el('in').onclick = () => zoom(1.2);
  mini.addEventListener('click',e => {
    if (!e.detail) { overview(); return; }
    const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(minimap.getScreenCTM().inverse());
    full = false;
    stage = data.regions.find(({box:[x,y,w,h]}) => point.x >= x && point.x <= x+w && point.y >= y && point.y <= y+h)?.key;
    pointAt(point.x,point.y,Math.max(.77,camera.scale));
  });

  view.addEventListener('wheel',e => {
    e.preventDefault();
    const rect = view.getBoundingClientRect();
    zoom(Math.exp(-clamp(e.deltaY,-120,120)*.003),e.clientX-rect.left,e.clientY-rect.top);
  },{passive:false});
  view.addEventListener('keydown',e => {
    if (e.target !== view) return;
    const shift = {ArrowLeft:[70,0],ArrowRight:[-70,0],ArrowUp:[0,70],ArrowDown:[0,-70]}[e.key];
    if (shift) { camera.x += shift[0]; camera.y += shift[1]; paint(); }
    else if (e.key === '+' || e.key === '=') zoom(1.2);
    else if (e.key === '-') zoom(1/1.2);
    else if (e.key === '0') overview();
    else if (e.key === 'Escape') setSelection(null);
    else return;
    e.preventDefault();
  });

  const pointerPoint = e => [e.clientX,e.clientY];
  const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
  view.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    if (!pointers.size) dragged = false;
    pointers.set(e.pointerId,pointerPoint(e));
  });
  view.addEventListener('pointermove', e => {
    const before = pointers.get(e.pointerId);
    if (!before) return;
    const after = pointerPoint(e);
    if (!dragged && pointers.size === 1 && distance(before,after) < 5) return;
    if (!view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);
    dragged = true;
    view.classList.add('panning');
    if (pointers.size > 1) {
      const other = [...pointers].find(([key]) => key !== e.pointerId)[1];
      const rect = view.getBoundingClientRect();
      const oldX = (before[0]+other[0])/2-rect.left;
      const oldY = (before[1]+other[1])/2-rect.top;
      pointAt((oldX-camera.x)/camera.scale,(oldY-camera.y)/camera.scale,
        camera.scale * distance(after,other)/Math.max(1,distance(before,other)),
        (after[0]+other[0])/2-rect.left,(after[1]+other[1])/2-rect.top);
    } else {
      camera.x += after[0]-before[0];
      camera.y += after[1]-before[1];
      paint();
    }
    pointers.set(e.pointerId,after);
  });
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (!pointers.size) view.classList.remove('panning');
  }
  window.addEventListener('pointerup',endPointer,{signal});
  window.addEventListener('pointercancel',endPointer,{signal});
  view.addEventListener('click',e => { if (e.detail && dragged) { e.preventDefault(); e.stopPropagation(); } },true);
  view.addEventListener('dragstart',e => e.preventDefault());
  const observer = new ResizeObserver(() => {
    if (full) pointAt(data.width/2,data.height/2,fitScale());
    else if (selected) {
      const [x,y,w,h] = nodes.get(selected).box;
      pointAt(x+w/2,y+h/2,camera.scale);
    } else paint();
  });
  observer.observe(view);

  filterSource('');
  setSelection(null);
  focusRegion(data.regions[0]);
  return () => { controller.abort(); observer.disconnect(); };
}
