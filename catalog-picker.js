import {bindProcessingTarget} from './reading-workbench.js?v=a4edc00f2a1f6030';
import {t, translateMessage} from './i18n.js?v=a4edc00f2a1f6030';
import {collectionHref, subjectLabel, subjectPalette} from './subjects.js?v=a4edc00f2a1f6030';
import {appendCatalogOutline, categorizeCatalog} from './catalog-outline.js?v=a4edc00f2a1f6030';
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_DOMAINS,
  groupSubjectsByDomain,
  localizedDescription,
  localizedTitle,
  normalizeCollectionsData,
  referencedCollectionSubjects,
  resolveCollectionSections,
} from './taxonomy.js?v=a4edc00f2a1f6030';

const node = (tag, cls, text) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (text !== undefined) item.textContent = text;
  return item;
};

export function createCatalogPicker({
  button,
  panel,
  readSubjects,
  readCatalog,
  selectCourse,
  getSubject,
  onSelected,
  readBanks = async () => ({banks: []}),
  onBankSelected,
  getSelectedRoot = () => null,
  workspace,
  onWorkspaceChange,
  readCollections = async () => DEFAULT_COLLECTIONS,
  onCollectionNavigate = href => { location.hash = href; },
}) {
  let sequence = 0, subjects = [], domains = DEFAULT_DOMAINS, collectionsData = DEFAULT_COLLECTIONS;
  let mode = 'disciplines', browsing = null, browsingCollection = null, catalog = null, collectionSections = null, saving = false;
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
    const keyPrefix = scope + ':' + kind + ':' + browsing;
    const categories = categorizeCatalog(grid, {expanded, keyPrefix});
    for (const item of items) {
      const entry = node('div', 'catalogSelection'); entry.append(choice(item));
      appendCatalogOutline(entry, item, choice, {expanded, keyPrefix});
      categories.append(item, entry);
    }
    content.append(grid);
  }

  function renderModeSwitch(navigation) {
    if (workspace?.()) return;
    const switcher = node('div', 'catalogModeSwitch');
    const bySubject = node('button', 'catalogModeButton', t('nav.subjects'));
    bySubject.type = 'button';
    bySubject.disabled = saving;
    bySubject.setAttribute('aria-pressed', String(mode === 'disciplines'));
    bySubject.addEventListener('click', () => {
      if (mode === 'disciplines' || saving) return;
      mode = 'disciplines';
      void browse(browsing || getSubject() || subjects[0]?.id || 'math');
    });

    const byCollection = node('button', 'catalogModeButton', t('taxonomy.collectionsShort'));
    byCollection.type = 'button';
    byCollection.disabled = saving;
    byCollection.setAttribute('aria-pressed', String(mode === 'collections'));
    byCollection.addEventListener('click', () => {
      if (mode === 'collections' || saving) return;
      mode = 'collections';
      const firstId = collectionsData.collections[0]?.id || 'gaokao';
      void browseCollection(browsingCollection || firstId);
    });

    switcher.append(bySubject, byCollection);
    navigation.append(switcher);
  }

  function render(error = null, loading = false) {
    button.disabled = saving;
    const inWorkspace = Boolean(workspace?.());
    const activeMode = inWorkspace ? 'disciplines' : mode;
    const subjectId = activeMode === 'collections' ? 'math' : (browsing || getSubject() || 'math');
    panel.dataset.subjectId = subjectId;
    for (const [name, value] of Object.entries(subjectPalette(subjectId))) panel.style.setProperty(name, value);
    panel.replaceChildren(); panel.setAttribute('aria-busy', String(loading || saving));
    const container = node('div', 'catalogPanelContent'), navigation = node('nav', 'catalogSubjects');
    navigation.setAttribute('aria-label', t('nav.subjects'));
    renderModeSwitch(navigation);

    if (activeMode === 'disciplines') {
      for (const group of groupSubjectsByDomain(subjects, domains)) {
        const groupBox = node('div', 'catalogDomainGroup');
        groupBox.dataset.domainId = group.domain.id;
        groupBox.append(node('div', 'catalogDomainHeading', localizedTitle(group.domain)));
        for (const subject of group.subjects) {
          const item = node('button', 'catalogSubject', subjectLabel(subject)); item.type = 'button';
          item.dataset.subjectId = subject.id; item.disabled = saving;
          item.setAttribute('aria-pressed', String(subject.id === browsing));
          item.addEventListener('click', () => browse(subject.id)); groupBox.append(item);
        }
        navigation.append(groupBox);
      }
    } else {
      for (const collection of collectionsData.collections || []) {
        const item = node('button', 'catalogSubject catalogCollectionButton', localizedTitle(collection));
        item.type = 'button';
        item.dataset.collectionId = collection.id;
        item.disabled = saving;
        item.setAttribute('aria-pressed', String(collection.id === browsingCollection));
        item.addEventListener('click', () => browseCollection(collection.id));
        navigation.append(item);
      }
    }

    const content = node('div', 'catalogCourseArea');
    if (activeMode === 'collections') {
      const currentCollection = (collectionsData.collections || []).find(c => c.id === browsingCollection);
      if (currentCollection) {
        const headingRow = node('div', 'catalogCollectionHeading');
        headingRow.append(node('h2', '', localizedTitle(currentCollection)));
        const openPage = node('a', 'textButton catalogCollectionOpen', `${t('taxonomy.openCollection')} ↗`);
        openPage.href = collectionHref(currentCollection.id);
        openPage.addEventListener('click', () => close(false));
        headingRow.append(openPage);
        content.append(headingRow);
        const desc = localizedDescription(currentCollection);
        if (desc) content.append(node('p', 'catalogStatus', desc));
      }
      if (loading) content.append(node('p', 'catalogStatus', t('catalog.loading')));
      else if (error) {
        content.append(node('p', 'catalogStatus', translateMessage(error.message)));
        const retry = node('button', 'catalogRetry', t('portal.retry.10')); retry.type = 'button';
        retry.addEventListener('click', () => browseCollection(browsingCollection)); content.append(retry);
      } else if (collectionSections) {
        let total = 0;
        for (const sec of collectionSections) {
          if (!sec.items.length && !sec.scopeNotes.length) continue;
          content.append(node('h3', '', sec.title));
          if (sec.items.length) {
            const grid = node('div', 'catalogCourseGrid');
            for (const item of sec.items) {
              total += 1;
              const card = node('button', 'catalogCourse');
              card.type = 'button';
              card.disabled = saving || !item.href || item.available === false;
              if (item.subject) card.append(node('span', 'catalogBadge', subjectLabel(item.subject)));
              card.append(node('strong', '', item.title));
              if (item.description) card.append(node('span', '', item.description));
              card.addEventListener('click', () => {
                if (!item.href) return;
                close(false);
                onCollectionNavigate(item.href);
              });
              grid.append(card);
            }
            content.append(grid);
          }
          for (const noteItem of sec.scopeNotes) {
            total += 1;
            content.append(node('p', 'catalogStatus', `${subjectLabel(noteItem.subject)}：${noteItem.note}`));
          }
        }
        if (!total) content.append(node('p', 'catalogStatus', t('taxonomy.collectionEmpty')));
      }
      container.append(navigation, content); panel.append(container);
      return;
    }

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
          if (kind === 'course' && !control.disabled) bindProcessingTarget(control,{kind:'course',id:entry.id,root:entry.root_id || null},item.title);
          return control;
        };
        appendCollection(content, kind, items, choice, 'picker:workspace');
      }
    } else if (catalog) {
      const courseCard = (course, rootId = null) => {
        const card = node('button', 'catalogCourse'); card.type = 'button'; card.dataset.courseId = course.id;
        if (course.available !== false) bindProcessingTarget(card,{kind:'course',id:course.id,root:rootId},course.title);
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
    mode = 'disciplines';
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

  async function browseCollection(collectionId) {
    if (saving) return;
    mode = 'collections';
    browsingCollection = collectionId; collectionSections = null; const ticket = ++sequence; render(null, true);
    try {
      const raw = await readCollections();
      if (!current(ticket)) return;
      collectionsData = normalizeCollectionsData(raw);
      const target = collectionsData.collections.find(c => c.id === collectionId) || collectionsData.collections[0];
      if (!target) { collectionSections = []; render(); return; }
      browsingCollection = target.id;
      const catalogsBySubject = new Map(), banksBySubject = new Map();
      await Promise.all(referencedCollectionSubjects(target).map(async sid => {
        const [cat, bankData] = await Promise.all([
          readCatalog(sid).catch(() => ({courses: []})),
          readBanks(sid).catch(() => ({banks: []})),
        ]);
        catalogsBySubject.set(sid, cat || {courses: []});
        banksBySubject.set(sid, bankData || {banks: []});
      }));
      if (!current(ticket)) return;
      collectionSections = resolveCollectionSections(target, {subjects, catalogsBySubject, banksBySubject});
      render();
    } catch (error) { if (current(ticket)) render(error); }
  }

  async function show() {
    panel.hidden = false; button.setAttribute('aria-expanded', 'true');
    const ticket = ++sequence; render(null, true);
    try {
      const [result, rawCollections] = await Promise.all([
        readSubjects(),
        readCollections().catch(() => DEFAULT_COLLECTIONS),
      ]);
      if (!current(ticket)) return;
      subjects = result.subjects;
      if (Array.isArray(result.domains) && result.domains.length) domains = result.domains;
      collectionsData = normalizeCollectionsData(rawCollections);
      if (!Array.isArray(subjects) || !subjects.length) throw new Error(t('portal.the.course.catalog.is.temporarily.unavailable.17'));
      if (!workspace?.() && mode === 'collections') {
        await browseCollection(browsingCollection || collectionsData.collections[0]?.id || 'gaokao');
      } else {
        const preferred = getSubject();
        await browse(subjects.some(subject => subject.id === preferred) ? preferred : subjects[0].id);
      }
    } catch (error) { if (current(ticket)) render(error); }
  }

  button.addEventListener('click', () => open() ? close() : show());
  document.addEventListener('click', event => {
    const path = event.composedPath();
    if (open() && !path.includes(panel) && !path.includes(button)) close(false);
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && open()) { event.preventDefault(); close(); } });
  window.addEventListener('hashchange', () => close(false));
  return {
    reset() {
      close(false);
      subjects = [];
      domains = DEFAULT_DOMAINS;
      collectionsData = DEFAULT_COLLECTIONS;
      mode = 'disciplines';
      catalog = null;
      workspaceCatalog = null;
      collectionSections = null;
      browsing = null;
      browsingCollection = null;
      saving = false;
      button.disabled = false;
      sequence++;
    },
  };
}
