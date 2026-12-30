import {appendCatalogOutline, categorizeCatalog} from './catalog-outline.js?v=dc8e313b26dd78c1';
import {createOutlineExpansion} from './task-tree.js?v=dc8e313b26dd78c1';
import {t} from './i18n.js?v=dc8e313b26dd78c1';

const node = (tag, className) => {
  const element = document.createElement(tag); element.className = className; return element;
};

// Courses and banks share navigation and page structure, while their adapters
// retain ownership of content, permissions and learning state.
export function catalogPath(kind, id = null, rootId = null) {
  const path = `/${kind}` + (id ? '/' + encodeURIComponent(id) : '');
  return path + (id && rootId ? '?root=' + encodeURIComponent(rootId) : '');
}

export function courseWorkspaceId(route) {
  const match = route?.path.match(/^\/courses\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function workspaceSection(route) {
  if (!route?.subjectId) return null;
  if (/^\/banks(?:\/|$)/.test(route.path)) {
    return route.params.get('review') === '1' || route.params.get('card') === '1' ? null : 'banks';
  }
  if (/^\/courses(?:\/|$)/.test(route.path) || /^\/topic\//.test(route.path)) {
    return route.params.has('bank') ? 'banks' : 'courses';
  }
  return null;
}

export function createWorkspaceLocations(parseRoute) {
  const locations = new Map(), sidebarScrolls = new Map();
  const key = (subject, section) => `${subject}:${section}`;
  return {
    remember(hash, sidebarScroll, origin) {
      const route = parseRoute(hash), section = workspaceSection(route);
      if (!section || route.params.has('workspace') || origin?.workspace) return;
      let destination = hash;
      // The reader keeps its course and section in history.state, not the public URL.
      if (origin?.course && origin.page === hash.split('?')[0]) {
        route.params.set('course', origin.course);
        if (origin.root) route.params.set('root', origin.root);
        destination = origin.page + '?' + route.params;
      }
      locations.set(key(route.subjectId, section), destination);
      if (sidebarScroll !== undefined) sidebarScrolls.set(hash, sidebarScroll);
    },
    href(subject, section, fallback) { return locations.get(key(subject, section)) || fallback; },
    sidebarScroll(hash) { return sidebarScrolls.get(hash) || 0; },
    clear() { locations.clear(); sidebarScrolls.clear(); },
  };
}

export function catalogCard(entry) {
  const card = node('article', 'courseChoice');
  const title = node('h2', '');
  title.textContent = entry.title;
  const description = node('p', 'courseDescription');
  description.textContent = entry.description || entry.subject_title || '';
  card.append(title, description);
  return card;
}

export function catalogView({title, entries, renderEntry, expanded, keyPrefix, empty}) {
  const heading = node('header', 'studyCatalogHeader');
  const label = node('h1', 'portalPageTitle');
  label.textContent = title;
  heading.append(label);
  const grid = node('div', 'courseGrid');
  let beforeSearch = null;
  // Native toggle events are asynchronous. Don't persist search results, even
  // if the user follows a match and leaves the directory without clearing it.
  const outlineState = expanded && {
    get: key => expanded.get(key),
    set(key, open) {
      if (!beforeSearch && open !== (expanded.get(key) ?? false)) expanded.set(key, open);
    },
  };
  const categories = categorizeCatalog(grid, {expanded: outlineState, keyPrefix});
  const rows = entries.map(entry => {
    const card = renderEntry(entry);
    appendCatalogOutline(card, entry, renderEntry, {expanded: outlineState, keyPrefix});
    const groups = categories.append(entry, card);
    const categoryNames = (entry.category_path || []).flatMap(segment => [segment.title, segment.title_en]);
    const text = [entry.title, entry.subject_title, entry.description, ...categoryNames].filter(Boolean).join(' ').toLocaleLowerCase();
    const outline = [...card.querySelectorAll('.catalogOutlineRow')].map(row =>
      ({row, text: row.querySelector('h2').textContent.toLocaleLowerCase()}));
    return {card, text, outline, groups};
  });
  if (!rows.length && empty) grid.append(empty());
  const hasOutline = entries.some(entry => entry.outline?.length || entry.category_path?.length);
  if (rows.length > 1 || hasOutline) {
    const controls = node('div', 'studyCatalogControls');
    const expansion = hasOutline ? createOutlineExpansion(grid) : null;
    const filter = node('input', 'studyFilter');
    filter.type = 'search';
    filter.placeholder = t('catalog.filterEntries');
    filter.setAttribute('aria-label', filter.placeholder);
    controls.append(filter);
    if (expansion) controls.append(expansion.button);
    const result = node('p', 'studyFilterResult');
    result.setAttribute('role', 'status');
    result.hidden = true;
    function updateFilter() {
      const query = filter.value.trim().toLocaleLowerCase();
      if (query && expansion && !beforeSearch) {
        beforeSearch = new Map([...grid.querySelectorAll('.courseUnitGroup')].map(group => [group, group.open]));
      }
      const reveal = new Set();
      let count = 0, total = 0;
      for (const {card, text, outline, groups} of rows) {
        // Prerequisites own `hidden`. Clearing a search must never unlock a card.
        let match = text.includes(query);
        if (query && !card.hidden) {
          for (const item of outline) {
            if (!item.text.includes(query) || item.row.closest('[hidden]')) continue;
            match = true;
            for (let parent = item.row.parentElement; parent !== card; parent = parent.parentElement) {
              if (parent.tagName === 'DETAILS') reveal.add(parent);
            }
          }
        }
        card.toggleAttribute('data-filtered', !match);
        if (card.hidden) continue;
        total++;
        if (match) {
          count++;
          if (query) for (const group of groups) reveal.add(group);
        }
      }
      for (const group of grid.querySelectorAll('.catalogCategory')) group.toggleAttribute('data-filtered',
        Boolean(query) && !reveal.has(group));
      if (beforeSearch) {
        for (const [group, open] of beforeSearch) group.open = open || reveal.has(group);
        if (!query) beforeSearch = null;
      }
      expansion?.sync();
      result.hidden = !query;
      result.textContent = count ? t('catalog.matchCount', {count, total}) : t('catalog.noMatch');
    }
    filter.addEventListener('input', updateFilter);
    const visibility = new MutationObserver(updateFilter);
    visibility.observe(grid, {subtree: true, attributes: true, attributeFilter: ['hidden']});
    heading.append(controls, result);
  }
  return {heading, grid};
}

export function workspaceLayout(sidebar) {
  const layout = node('div', 'dashboardLayout'), tasks = node('div', 'dashboardTasks');
  layout.append(sidebar, tasks);
  return {layout, tasks};
}

// Draft cards are navigation entries only. Keep the server's learning tasks,
// progress and dependency state intact while placing drafts in the same outline.
export function courseDisplayEntries(data, outline = []) {
  // Review priority applies to the course view even when prerequisites affect API order.
  const tasks = [...data.tasks].sort((a, b) => Number(b.type === 'Review') - Number(a.type === 'Review'));
  const drafts = (data.topics || []).filter(topic => topic.status === 'read_only').map(topic => ({
    id: `draft:${topic.id}`, topic_id: topic.id, title: topic.title, presentation: 'draft',
    progress: topic.progress,
    prerequisites: topic.prerequisites, prerequisite_details: topic.prerequisite_details,
  }));
  const planned = data.planned_outline;
  const placeholders = Object.entries(planned?.pending || {}).map(([id, title]) => ({
    id: `pending-import:${id}`, topic_id: id, title, presentation: 'pending-import', locked: true,
  }));
  if (!drafts.length && !placeholders.length) return {entries: tasks, drafts, hierarchy: data.pending_hierarchy, sourceOrder: []};
  const units = planned?.units || (outline.length ? outline : data.units || []);
  const root = data.course.root_id;
  const visible = new Set([...(data.topics || []).map(topic => topic.id), ...placeholders.map(topic => topic.topic_id)]);
  const hierarchy = units.filter(unit => unit.id !== root).map(unit => ({
    ...unit, parent_id: unit.parent_id === root ? null : unit.parent_id,
    topic_ids: (unit.topic_ids || []).filter(id => visible.has(id)),
  }));
  const lessons = [...tasks.filter(task => task.type === 'Lesson'), ...drafts, ...placeholders];
  const byTopic = new Map(lessons.map(task => [task.topic_id, task]));
  const sourceOrder = units.flatMap(unit => [unit.id, ...(unit.topic_ids || []).map(id => byTopic.get(id)?.id || id)]);
  const positions = new Map(sourceOrder.map((id, index) => [id, index]));
  lessons.sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
  return {entries: [...tasks.filter(task => task.type !== 'Lesson'), ...lessons], drafts, hierarchy, sourceOrder};
}
