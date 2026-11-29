import {t, translateMessage} from './i18n.js?v=91753bbd39b06029';
import {subjectHref, subjectLabel} from './subjects.js?v=91753bbd39b06029';
import {catalogPath, workspaceLayout} from './catalog-workspace.js?v=91753bbd39b06029';

const encode = encodeURIComponent;

export function createFreeStudyView({root, request, scopedRequest, savedCourseRoot, taskTree, node, control, link, loading}) {
  let dispose = () => {};

  async function reviewLinks(subjects) {
    const selection = (await request('free-study')).subjects.filter(entry => entry.show_reviews);
    const enabled = subjects.filter(subject => selection.some(entry => entry.subject_id === subject.id));
    if (!enabled.length) return null;
    const section = node('section', 'incompleteTasks');
    section.append(node('h2', 'trainingSectionTitle', t('freeStudy.subjectReviews')));
    const results = await Promise.allSettled(enabled.map(subject => scopedRequest('free-study/course-reviews', undefined, subject.id)));
    for (const [index, subject] of enabled.entries()) {
      const group = node('section', 'courseTree');
      const href = path => subjectHref(subject.id, path.replace(/^#/, ''));
      group.append(link(subjectLabel(subject), href('/reviews'), 'secondaryButton'));
      const result = results[index];
      if (result.status === 'rejected') {
        group.append(node('p', 'fieldError', translateMessage(result.reason.message)));
      } else if (result.value.tasks.length) {
        const list = node('div', 'courseTree');
        const target = task => href(task.start_href + (task.start_href.includes('?') ? '&' : '?') + 'course=' + encode(task.course_id));
        taskTree(list, {...result.value, course: {id: `free-study:${subject.id}`}}, {review: true, target});
        group.append(node('h3', 'trainingSectionTitle', t('freeStudy.courseReviews')), list);
      }
      section.append(group);
    }
    return section;
  }

  async function open({subjects, isCurrent}) {
    let selection = (await request('free-study')).subjects;
    if (!isCurrent()) return;

    const title = node('h1', 'portalPageTitle', t('freeStudy.title'));
    const market = control(t('freeStudy.market'), 'secondaryButton', () => edit());
    market.setAttribute('aria-haspopup', 'dialog');
    const header = node('header', 'freeStudyHeader');
    header.append(title, market);
    const sidebar = node('nav', 'freeStudySidebar');
    sidebar.setAttribute('aria-label', t('freeStudy.selectedSubjects'));
    const {layout, tasks} = workspaceLayout(sidebar);
    layout.classList.add('freeStudyLayout');

    const dialog = node('dialog', 'identityDialog freeStudyMarket');
    dialog.setAttribute('aria-labelledby', 'freeStudyMarketTitle');
    const dialogTitle = node('h2', '', t('freeStudy.market'));
    dialogTitle.id = 'freeStudyMarketTitle';
    const dialogHeader = node('div', 'dialogHeading');
    const close = control(t('freeStudy.close'), 'textButton', () => dialog.close());
    dialogHeader.append(dialogTitle, close);
    const chooser = node('select');
    chooser.id = 'freeStudySubject';
    const field = node('label', '', t('freeStudy.subject'));
    field.htmlFor = chooser.id;
    for (const subject of subjects) {
      const option = node('option', '', subjectLabel(subject));
      option.value = subject.id;
      chooser.append(option);
    }
    const editor = node('div');
    dialog.append(dialogHeader, field, chooser, editor);
    const current = id => selection.find(entry => entry.subject_id === id);

    let editGeneration = 0;
    dispose = () => {
      ++editGeneration;
      if (dialog.open) dialog.close();
    };

    function render() {
      tasks.replaceChildren();
      sidebar.replaceChildren();
      sidebar.hidden = !selection.length;
      layout.classList.toggle('freeStudyEmpty', !selection.length);
      if (!selection.length) {
        tasks.append(node('p', 'portalEmpty', t('freeStudy.empty')));
        return;
      }
      for (const subject of subjects) {
        const entry = current(subject.id);
        if (!entry) continue;
        const section = node('section', 'freeStudySubject');
        const id = `freeStudy-${subject.id}`;
        const heading = node('h2', '', subjectLabel(subject));
        heading.id = id;
        section.setAttribute('aria-labelledby', id);
        const bar = node('header', 'freeStudyHeader');
        bar.append(heading, control(t('freeStudy.edit'), 'textButton', () => edit(subject.id)));
        section.append(bar);
        sidebar.append(control(subjectLabel(subject), 'textButton', () => {
          heading.tabIndex = -1;
          heading.focus({preventScroll: true});
          heading.scrollIntoView({block: 'start'});
        }));
        if (entry.course) {
          const coursePath = catalogPath('courses', entry.course.id, savedCourseRoot(entry.course.id, subject.id));
          section.append(collection(t('freeStudy.currentCourse'), [link(entry.course.title, subjectHref(subject.id, coursePath))]));
        }
        if (entry.banks.length) section.append(collection(t('training.banks'), entry.banks.map(bank =>
          link(bank.title, subjectHref(subject.id, catalogPath('banks', bank.id))))));
        if (!entry.course && !entry.banks.length) section.append(node('p', 'inputHint', t('freeStudy.noContent')));
        tasks.append(section);
      }
    }

    function collection(title, links) {
      const section = node('div');
      const list = node('ul', 'freeStudyLinks');
      for (const anchor of links) {
        const item = node('li'); item.append(anchor); list.append(item);
      }
      section.append(node('h3', 'trainingSectionTitle', title), list);
      return section;
    }

    function checkbox(label, checked) {
      const row = node('label', 'freeStudyOption'), input = node('input');
      input.type = 'checkbox'; input.checked = checked;
      row.append(input, node('span', '', label));
      return {row, input};
    }

    async function loadEditor() {
      const subjectId = chooser.value, generation = ++editGeneration;
      const active = () => isCurrent() && dialog.open && generation === editGeneration;
      editor.replaceChildren(loading());
      try {
        const data = await scopedRequest('free-study/banks', undefined, subjectId);
        if (!active()) return;
        const entry = current(subjectId);
        const selected = new Set(entry?.banks.map(bank => bank.id));
        const banks = node('fieldset', 'freeStudyOptions');
        banks.append(node('legend', '', t('training.banks')));
        const inputs = new Map();
        for (const bank of data.banks) {
          const {row, input} = checkbox(bank.title, selected.has(bank.id));
          banks.append(row); inputs.set(bank.id, input);
        }
        if (!inputs.size) banks.append(node('p', 'inputHint', t('freeStudy.noBanks')));
        const reviews = checkbox(t('freeStudy.showReviews'), Boolean(entry?.show_reviews));
        const actions = node('div', 'dialogActions');
        const status = node('p', 'fieldError');
        status.setAttribute('role', 'alert');
        const save = control(t(entry ? 'freeStudy.save' : 'freeStudy.add'), 'primaryButton', () => submit(true));
        const remove = control(t('freeStudy.remove'), 'textButton', () => submit(false));
        if (entry) actions.append(remove);
        actions.append(save);
        editor.replaceChildren(node('p', 'inputHint', t('freeStudy.courseFollows')), banks, reviews.row, status, actions);

        async function submit(enabled) {
          if (save.disabled) return;
          const bankIds = [...inputs].filter(([, input]) => input.checked).map(([id]) => id);
          chooser.disabled = close.disabled = banks.disabled = reviews.input.disabled = save.disabled = remove.disabled = true;
          status.textContent = '';
          let saved = false;
          try {
            const result = await request('free-study', {method: 'POST', body: {
              subject_id: subjectId, enabled, bank_ids: enabled ? bankIds : [], show_reviews: enabled && reviews.input.checked,
            }});
            if (!isCurrent()) return;
            selection = result.subjects;
            saved = true;
            if (active()) dialog.close();
            render();
          } catch (error) {
            if (active()) status.textContent = translateMessage(error.message);
          } finally {
            chooser.disabled = close.disabled = banks.disabled = reviews.input.disabled = save.disabled = remove.disabled = false;
            if (saved) market.focus();
          }
        }
      } catch (error) {
        if (active()) editor.replaceChildren(node('p', 'fieldError', translateMessage(error.message)),
          control(t('freeStudy.retry'), 'secondaryButton', () => void loadEditor()));
      }
    }

    function edit(subjectId = subjects.find(subject => !current(subject.id))?.id || subjects[0]?.id) {
      if (!subjectId || chooser.disabled) return;
      chooser.value = subjectId;
      dialog.showModal();
      void loadEditor();
    }

    chooser.addEventListener('change', () => void loadEditor());
    dialog.addEventListener('cancel', event => { if (close.disabled) event.preventDefault(); });
    market.disabled = !subjects.length;
    root.replaceChildren(header, layout, dialog);
    render();
  }

  return {open, reviewLinks, stop: () => { dispose(); dispose = () => {}; }};
}
