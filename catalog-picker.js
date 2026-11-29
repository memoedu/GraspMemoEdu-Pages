import {t, translateMessage} from './i18n.js?v=70608fa2e51ba528';
import {subjectLabel, subjectPalette} from './subjects.js?v=70608fa2e51ba528';
import {appendCatalogOutline} from './catalog-outline.js?v=70608fa2e51ba528';

const node = (tag, cls, text) => {
  const item = document.createElement(tag); item.className = cls;
  if (text !== undefined) item.textContent = text;
  return item;
};
export function createCatalogPicker({button, panel, readSubjects, readCatalog, selectCourse, getSubject, onSelected,
  readBanks = async () => ({banks: []}), onBankSelected, getSelectedRoot = () => null, workspace,
  onWorkspaceChange}) {
  let sequence = 0, subjects = [], browsing = null, catalog = null, saving = false;
  let workspaceCatalog = null;
  const workspaceLabels = {course: 'nav.courses', bank: 'training.banks', reading: 'nav.reading', guide: 'nav.guide'};
  const expanded = new Map();
  const open = () => !panel.hidden;
  const current = ticket => ticket === sequence && open();
  function close(focus = true) {
    if (!open()) return;
    sequence++; panel.hidden = true; button.setAttribute('aria-expanded', 'false');
    if (focus) button.focus();
  }
  function appendCollection(content, kind, items, choice, scope) {
    content.append(node('h3', '', t(workspaceLabels[kind])));
    if (!items.length) content.append(node('p', 'catalogStatus', t(kind === 'bank' ? 'training.empty' : 'catalog.empty')));
    const grid = node('div', 'catalogCourseGrid');
    for (const item of items) {
      const entry = node('div', 'catalogSelection'); entry.append(choice(item));
      appendCatalogOutline(entry, item, choice, {expanded, keyPrefix: scope + ':' + kind + ':' + browsing});
      grid.append(entry);
    }
    content.append(grid);
  }
  function render(error = null, loading = false) {
    button.disabled = saving;
    const subjectId = browsing || getSubject() || 'math';
    panel.dataset.subjectId = subjectId;
    for (const [name, value] of Object.entries(subjectPalette(subjectId))) panel.style.setProperty(name, value);
    panel.replaceChildren(); panel.setAttribute('aria-busy', String(loading || saving));
    const container = node('div', 'catalogPanelContent'), navigation = node('nav', 'catalogSubjects');
    navigation.setAttribute('aria-label', t('nav.subjects'));
    for (const subject of subjects) {
      const item = node('button', 'catalogSubject', subjectLabel(subject)); item.type = 'button';
      item.dataset.subjectId = subject.id; item.disabled = saving;
      item.setAttribute('aria-pressed', String(subject.id === browsing));
      item.addEventListener('click', () => browse(subject.id)); navigation.append(item);
    }
    const content = node('div', 'catalogCourseArea');
    const title = subjects.find(s => s.id === browsing);
    if (title) content.append(node('h2', '', subjectLabel(title)));
    if (loading) content.append(node('p', 'catalogStatus', t('catalog.loading')));
    else if (error) {
      content.append(node('p', 'catalogStatus', translateMessage(error.message)));
      const retry = node('button', 'catalogRetry', t('portal.retry.10')); retry.type = 'button';
      retry.addEventListener('click', () => subjects.length ? browse(browsing) : show()); content.append(retry);
    } else if (workspaceCatalog) {
      for (const {kind, items} of workspaceCatalog.collections) {
        const choice = (item, rootId = null) => {
          const entry = {kind, id: item.id, root_id: rootId, topic_id: item.topic_id || null};
          const control = node('button', 'catalogCourse'); control.type = 'button';
          control.dataset.workspaceEntry = kind + ':' + [entry.topic_id, entry.id, rootId].filter(Boolean).join(':');
          const selected = workspaceCatalog.selected(entry);
          control.setAttribute('aria-pressed', String(selected));
          control.disabled = saving;
          control.append(node('strong', '', item.title));
          if (item.topic_title || item.description) control.append(node('span', '', item.topic_title || item.description));
          if (selected) control.append(node('span', 'catalogBadge', t('catalog.selected')));
          control.addEventListener('click', async () => {
            if (saving) return;
            saving = true;
            const ticket = sequence, key = control.dataset.workspaceEntry;
            panel.setAttribute('aria-busy', 'true');
            for (const item of panel.querySelectorAll('button')) item.disabled = true;
            let failure;
            try {
              await workspaceCatalog.toggle(entry);
              if (current(ticket)) onWorkspaceChange?.();
            } catch (error) {
              failure = error;
            } finally {
              saving = false;
              if (current(ticket)) {
                render();
                const currentChoice = [...panel.querySelectorAll('[data-workspace-entry]')].find(item => item.dataset.workspaceEntry === key);
                currentChoice?.focus();
                if (failure) {
                  const status = node('p', 'fieldError', translateMessage(failure.message));
                  status.setAttribute('role', 'alert'); currentChoice?.after(status);
                }
              }
            }
          });
          return control;
        };
        appendCollection(content, kind, items, choice, 'picker:workspace');
      }
    } else if (catalog) {
      const courseCard = (course, rootId = null) => {
        const card = node('button', 'catalogCourse'); card.type = 'button'; card.dataset.courseId = course.id;
        const selected = course.id === catalog.selected_course_id && rootId === getSelectedRoot(course.id, browsing);
        card.setAttribute('aria-pressed', String(selected));
        card.disabled = saving || course.available === false;
        card.append(node('strong', '', course.title));
        if (course.description) card.append(node('span', '', course.description));
        if (course.available === false) card.append(node('span', 'catalogBadge', t('catalog.restricted')));
        else if (selected) card.append(node('span', 'catalogBadge', t('catalog.selected')));
        card.addEventListener('click', async () => {
          if (saving) return;
          saving = true; const ticket = sequence, subjectId = browsing;
          render();
          try {
            await selectCourse(course.id, subjectId, rootId);
            if (!current(ticket)) return;
            close(); onSelected(course.id, subjectId, rootId);
          } catch (error) {
            if (current(ticket)) { saving = false; render(error); }
          } finally { saving = false; button.disabled = false; }
        }); return card;
      };
      appendCollection(content, 'course', catalog.courses, courseCard, 'picker');
      content.append(node('p', 'catalogDraftHint', t('catalog.draftHint')));
      const bankCard = (bank, rootId = null) => {
        const card = node('button', 'catalogCourse'); card.type = 'button'; card.dataset.bankId = bank.id;
        card.disabled = saving;
        card.append(node('strong', '', bank.title));
        if (bank.description) card.append(node('span', '', bank.description));
        card.addEventListener('click', () => { const subjectId = browsing; close(); onBankSelected?.(bank.id, subjectId, rootId); });
        return card;
      };
      appendCollection(content, 'bank', catalog.banks, bankCard, 'picker');
    }
    container.append(navigation, content); panel.append(container);
  }
  async function browse(subjectId) {
    if (saving) return;
    browsing = subjectId; catalog = null; workspaceCatalog = null; const ticket = ++sequence; render(null, true);
    try {
      const picker = workspace?.();
      if (picker) {
        const next = await picker(subjectId);
        if (current(ticket)) { workspaceCatalog = next; render(); }
        return;
      }
      const [next, bankData] = await Promise.all([readCatalog(subjectId), readBanks(subjectId)]);
      if (!current(ticket)) return;
      if (!Array.isArray(next.courses)) throw new Error(t('portal.the.course.catalog.is.temporarily.unavailable.17'));
      if (!Array.isArray(bankData.banks)) throw new Error(t('training.empty'));
      catalog = {...next, banks: bankData.banks}; render();
    } catch (error) { if (current(ticket)) render(error); }
  }
  async function show() {
    panel.hidden = false; button.setAttribute('aria-expanded', 'true');
    const ticket = ++sequence; render(null, true);
    try {
      const result = await readSubjects();
      if (!current(ticket)) return;
      subjects = result.subjects;
      if (!Array.isArray(subjects) || !subjects.length) throw new Error(t('portal.the.course.catalog.is.temporarily.unavailable.17'));
      const preferred = getSubject();
      await browse(subjects.some(subject => subject.id === preferred) ? preferred : subjects[0].id);
    } catch (error) { if (current(ticket)) render(error); }
  }
  button.addEventListener('click', () => open() ? close() : show());
  document.addEventListener('click', event => {
    // A subject click renders new children before it bubbles to document.
    // Use the original event path so that detached target is still inside.
    const path = event.composedPath();
    if (open() && !path.includes(panel) && !path.includes(button)) close(false);
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && open()) { event.preventDefault(); close(); } });
  window.addEventListener('hashchange', () => close(false));
  return {reset() { close(false); subjects = []; catalog = null; workspaceCatalog = null; browsing = null; saving = false; button.disabled = false; sequence++; }};
}
