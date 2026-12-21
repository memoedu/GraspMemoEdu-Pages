import {t} from './i18n.js?v=e2485b545f74d3b2';
import {subjectLabel} from './subjects.js?v=e2485b545f74d3b2';
import {catalogPath} from './catalog-workspace.js?v=e2485b545f74d3b2';
import {createReviewTaskStarter} from './review-papers.js?v=e2485b545f74d3b2';

const same = (left, right) => left.kind === right.kind && left.id === right.id &&
  (left.root_id || null) === (right.root_id || null) && (left.topic_id || null) === (right.topic_id || null);

export function createFreeStudyView({request, scopedRequest, getSubjects, sourceHref, taskTree, node}) {
  const read = async section => (await request('free-study/selection?section=' + section)).selection;
  const scoped = (path, subject) => scopedRequest(path, undefined, subject);

  async function collections(section, subject) {
    const requested = [
      ...(['courses', 'reviews'].includes(section) ? [['course', 'catalog', 'courses', item => item.available]] : []),
      ...(['banks', 'reviews'].includes(section) ? [['bank', 'training/catalog', 'banks', () => true]] : []),
      ...(section === 'reading' ? [['reading', 'context-library', 'items', () => true]] : []),
    ];
    if (section === 'guide') {
      const entry = getSubjects().find(item => item.id === subject);
      return [{kind: 'guide', items: [{id: subject, title: subjectLabel(entry)}]}];
    }
    return Promise.all(requested.map(async ([kind, path, key, visible]) =>
      ({kind, items: (await scoped(path, subject))[key].filter(visible)})));
  }

  async function picker(section, subject) {
    const [data, selection] = await Promise.all([collections(section, subject), read(section)]);
    let selected = selection[subject] || [];
    return {
      collections: data,
      selected: entry => selected.some(current => same(current, entry)),
      async toggle(entry) {
        const result = await request('free-study/selection', {method: 'POST', body: {
          section, subject_id: subject, entry, selected: !selected.some(current => same(current, entry)),
        }});
        selected = result.entries;
      },
    };
  }

  async function entries(section) {
    const selection = await read(section);
    const sections = await Promise.all(getSubjects().filter(subject => selection[subject.id]?.length).map(async subject => {
      const catalog = await collections(section, subject.id);
      return selection[subject.id].flatMap(entry => {
        const item = catalog.find(group => group.kind === entry.kind)?.items.find(item =>
          item.id === entry.id && (!entry.topic_id || item.topic_id === entry.topic_id));
        if (!item) return [];
        const root = entry.root_id && item.outline?.find(unit => unit.id === entry.root_id);
        if (entry.root_id && !root) return [];
        const parents = new Map(item.outline?.map(unit => [unit.id, unit.parent_id]));
        const outline = root ? item.outline.filter(unit => {
          if (unit.id === root.id) return false;
          let parent = unit.parent_id;
          while (parent && parent !== root.id) parent = parents.get(parent);
          return parent === root.id;
        }).map(unit => ({...unit, parent_id: unit.parent_id === root.id ? null : unit.parent_id})) : item.outline;
        return [{...item, ...(root ? {title: root.title, description: '', root_id: root.id, outline} : {}),
          subject_id: subject.id, subject_title: subjectLabel(subject)}];
      });
    }));
    return sections.flat();
  }

  function reviewContext(isCurrent) {
    const starters = new Map();
    function starter(subject) {
      if (!starters.has(subject)) starters.set(subject, createReviewTaskStarter({
        request: (path, options) => scopedRequest(path + '?selected=1', options, subject),
        href: path => sourceHref(subject, path, 'reviews'), isCurrent,
      }));
      return starters.get(subject);
    }
    return {
      async load() {
        const selection = await read('reviews');
        const sources = getSubjects().filter(subject => selection[subject.id]?.length);
        return Promise.all(sources.map(async subject => {
          const [inbox, course] = await Promise.all([
            scoped('review-papers/inbox?selected=1', subject.id),
            scoped('free-study/course-reviews?selected=true', subject.id),
          ]);
          return {subject: subject.id, title: subjectLabel(subject), inbox, course};
        }));
      },
      start: task => starter(task.subject_id)(task),
      courseTasks(target, result) {
        if (!result.course.tasks.length && !result.course.waiting_review_count) return;
        const list = node('div', 'courseTree');
        const url = task => {
          const [path, query] = task.start_href.replace(/^#/, '').split('?');
          const params = new URLSearchParams(query);
          params.set('course', task.course_id);
          return sourceHref(result.subject, path + '?' + params, 'reviews');
        };
        taskTree(list, {...result.course, course: {id: 'review:' + result.subject}}, {review: true, target: url});
        target.append(node('h3', 'trainingSectionTitle', t('freeStudy.courseReviews')), list);
        if (result.course.waiting_review_count) target.append(node('p', 'inputHint',
          t('review.waitingCount', {count: result.course.waiting_review_count}) + ' · ' + t('review.nextDue',
            {time: new Date(result.course.next_waiting_at).toLocaleString()})));
      },
    };
  }

  return {entries, picker, reviewContext};
}
