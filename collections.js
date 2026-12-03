import { t, translateMessage } from './i18n.js?v=e0398fe1f9bdfae6';
import { collectionHref, subjectAccent, subjectLabel } from './subjects.js?v=e0398fe1f9bdfae6';
import {
  DEFAULT_COLLECTIONS,
  collectionSubjectSummary,
  localizedBadge,
  localizedDescription,
  localizedSecondaryTitle,
  localizedTitle,
  normalizeCollectionsData,
  referencedCollectionSubjects,
  resolveCollectionSections,
} from './taxonomy.js?v=e0398fe1f9bdfae6';

const node = (tag, className = '', text) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = text;
  return el;
};

const link = (text, href, className = '') => {
  const el = node('a', className, text);
  el.href = href;
  return el;
};

const KIND_KEYS = {
  course: 'taxonomy.kindCourse',
  course_unit: 'taxonomy.kindCourseUnit',
  bank: 'taxonomy.kindBank',
  bank_group: 'taxonomy.kindBankGroup',
  topic: 'taxonomy.kindTopic',
  placeholder: 'taxonomy.kindPlaceholder',
};

export function createCollectionsView({
  root,
  readCollections,
  readSubjects,
  readCatalog,
  readBanks,
  isSubjectRestricted = () => false,
}) {
  let epoch = 0;

  function stop() {
    epoch += 1;
  }

  function loadingView() {
    const box = node('section', 'portalLoading');
    box.setAttribute('aria-live', 'polite');
    box.append(node('span', 'spinner'), node('p', '', t('taxonomy.loadingCollection')));
    return box;
  }

  function renderPage(collection, subjects, sections, restrictedSubjects, initialFilter = 'all') {
    let activeFilter = initialFilter || 'all';
    const page = node('section', 'collectionPage');
    page.dataset.collectionId = collection.id;

    const topNav = node('div', 'collectionBackBar');
    topNav.append(
      link(t('taxonomy.backToCollections'), '#/?view=collections', 'subjectBack'),
      node('span', 'collectionBackDivider', '·'),
      link(t('platform.allSubjects'), '#/', 'subjectBack'),
    );

    const header = node('header', 'collectionPageHeader');
    const badge = localizedBadge(collection) || t('taxonomy.examAxisBadge');
    header.append(node('span', 'collectionBadge', badge));
    const titleRow = node('div', 'collectionTitleRow');
    titleRow.append(node('h1', 'collectionPageTitle', localizedTitle(collection)));
    const secondary = localizedSecondaryTitle(collection);
    if (secondary) titleRow.append(node('span', 'collectionSecondaryName', secondary));
    header.append(titleRow);
    const desc = localizedDescription(collection);
    if (desc) header.append(node('p', 'collectionPageDescription', desc));

    const summarySubjects = collectionSubjectSummary(collection, subjects);
    const filterBar = node('div', 'collectionFilterBar');
    filterBar.setAttribute('role', 'toolbar');
    filterBar.setAttribute('aria-label', t('taxonomy.filterBySubject'));

    const bodyHost = node('div', 'collectionSectionsHost');

    function syncBody() {
      for (const btn of filterBar.querySelectorAll('button[data-filter-subject]')) {
        const selected = btn.dataset.filterSubject === activeFilter;
        btn.classList.toggle('active', selected);
        btn.setAttribute('aria-pressed', String(selected));
      }
      bodyHost.replaceChildren();
      let visibleItemCount = 0;
      let visibleNoteCount = 0;

      if (restrictedSubjects.length) {
        const filteredRestricted = activeFilter === 'all'
          ? restrictedSubjects
          : restrictedSubjects.filter(item => item.id === activeFilter);
        for (const subj of filteredRestricted) {
          const notice = node('p', 'collectionScopeNote', `${subjectLabel(subj)}：${t('该功能需注册账号才能使用')}`);
          bodyHost.append(notice);
          visibleNoteCount += 1;
        }
      }

      for (const section of sections) {
        const items = activeFilter === 'all'
          ? section.items
          : section.items.filter(item => item.subjectId === activeFilter);
        const notes = activeFilter === 'all'
          ? section.scopeNotes
          : section.scopeNotes.filter(item => item.subjectId === activeFilter);
        if (!items.length && !notes.length) continue;

        const secEl = node('section', 'collectionSection');
        secEl.dataset.sectionId = section.id;
        const secHead = node('header', 'collectionSectionHeader');
        secHead.append(node('h2', 'collectionSectionTitle', section.title));
        if (section.description) secHead.append(node('p', 'collectionSectionDescription', section.description));
        secEl.append(secHead);

        if (items.length) {
          const grid = node('div', 'collectionItemGrid');
          for (const item of items) {
            visibleItemCount += 1;
            const card = node('article', 'collectionItemCard');
            card.dataset.mappingKind = item.kind;
            if (item.subjectId) card.dataset.subjectId = item.subjectId;
            if (item.subject) {
              card.style.setProperty('--card-accent', subjectAccent(item.subject));
              card.style.setProperty('--card-button-text', item.subjectId === 'physics' ? '#000000' : '#ffffff');
              card.style.setProperty('--card-button-weight', item.subjectId === 'physics' ? '700' : '400');
            }

            const meta = node('div', 'collectionItemMeta');
            if (item.subject) {
              const subjPill = node('span', 'collectionSubjectPill', subjectLabel(item.subject));
              subjPill.style.setProperty('--pill-accent', subjectAccent(item.subject));
              meta.append(subjPill);
            }
            meta.append(node('span', 'collectionKindTag', t(KIND_KEYS[item.kind] || 'taxonomy.kindCourse')));
            card.append(meta, node('h3', 'collectionItemTitle', item.title));
            if (item.description) card.append(node('p', 'collectionItemDescription', item.description));

            const actions = node('div', 'collectionItemActions');
            if (item.href && item.available !== false) {
              const labelKey = item.kind === 'bank' || item.kind === 'bank_group' ? 'taxonomy.openBank' : 'portal.learn.31';
              actions.append(link(t(labelKey), item.href, 'primaryButton collectionOpenLink'));
            } else {
              const disabled = node('span', 'collectionUnavailableTag', t(item.kind === 'placeholder' ? 'taxonomy.plannedSlot' : 'catalog.restricted'));
              actions.append(disabled);
            }
            card.append(actions);
            grid.append(card);
          }
          secEl.append(grid);
        }

        for (const noteItem of notes) {
          visibleNoteCount += 1;
          const noteEl = node('p', 'collectionScopeNote');
          noteEl.dataset.subjectId = noteItem.subjectId;
          noteEl.append(
            node('strong', '', `${subjectLabel(noteItem.subject)} · ${t('taxonomy.partialMapped')}：`),
            document.createTextNode(noteItem.note),
          );
          secEl.append(noteEl);
        }

        bodyHost.append(secEl);
      }

      if (!visibleItemCount && !visibleNoteCount) {
        const empty = node('div', 'portalEmpty');
        empty.append(node('p', '', t('taxonomy.collectionEmpty')));
        bodyHost.append(empty);
      }
    }

    const makeFilterButton = (id, labelText) => {
      const btn = node('button', 'collectionFilterPill', labelText);
      btn.type = 'button';
      btn.dataset.filterSubject = id;
      btn.addEventListener('click', () => {
        activeFilter = id;
        const baseHash = collectionHref(collection.id);
        const nextHash = id === 'all' ? baseHash : `${baseHash}?subject=${encodeURIComponent(id)}`;
        if (location.hash !== nextHash) history.replaceState(null, '', nextHash);
        syncBody();
      });
      return btn;
    };

    if (summarySubjects.length > 1) {
      filterBar.append(makeFilterButton('all', t('students.allSubjects')));
      for (const entry of summarySubjects) {
        const text = subjectLabel(entry.subject) + (entry.partial ? ` (${t('taxonomy.partialMapped')})` : '');
        filterBar.append(makeFilterButton(entry.subjectId, text));
      }
      header.append(filterBar);
    }

    syncBody();
    page.append(topNav, header, bodyHost);
    return page;
  }

  async function open(collectionId, { filterSubjectId = 'all', titleSetter } = {}) {
    const ticket = ++epoch;
    root.replaceChildren(loadingView());
    try {
      const [rawCollections, subjectResult] = await Promise.all([readCollections(), readSubjects()]);
      if (ticket !== epoch) return;
      const collectionsData = normalizeCollectionsData(rawCollections || DEFAULT_COLLECTIONS);
      const subjects = subjectResult?.subjects || [];
      const collection = collectionsData.collections.find(item => item.id === collectionId);
      if (!collection) {
        const missing = node('section', 'portalMessage');
        missing.append(
          node('h2', '', t('taxonomy.collectionNotFoundTitle')),
          node('p', '', t('taxonomy.collectionNotFound')),
          link(t('taxonomy.backToCollections'), '#/?view=collections', 'primaryButton'),
        );
        root.replaceChildren(missing);
        return;
      }
      if (titleSetter) titleSetter(localizedTitle(collection));
      const subjectIds = referencedCollectionSubjects(collection);
      const catalogsBySubject = new Map();
      const banksBySubject = new Map();
      const restrictedSubjects = [];

      await Promise.all(subjectIds.map(async sid => {
        const subj = subjects.find(item => item.id === sid);
        if (!subj) return;
        if (isSubjectRestricted(subj)) {
          restrictedSubjects.push(subj);
          return;
        }
        const [cat, bankData] = await Promise.all([
          readCatalog(sid).catch(() => ({ courses: [] })),
          readBanks(sid).catch(() => ({ banks: [] })),
        ]);
        catalogsBySubject.set(sid, cat || { courses: [] });
        banksBySubject.set(sid, bankData || { banks: [] });
      }));
      if (ticket !== epoch) return;

      const sections = resolveCollectionSections(collection, {
        subjects,
        catalogsBySubject,
        banksBySubject,
      });
      root.replaceChildren(renderPage(collection, subjects, sections, restrictedSubjects, filterSubjectId || 'all'));
    } catch (error) {
      if (ticket !== epoch) return;
      const box = node('section', 'portalMessage');
      box.append(node('h2', '', t('portal.unable.to.load.8')), node('p', '', translateMessage(error?.message)));
      root.replaceChildren(box);
    }
  }

  return { open, stop };
}
