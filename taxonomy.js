import { getLanguage, t } from './i18n.js?v=415a09405aa81cce';

export const DEFAULT_DOMAINS = [
  {
    id: 'natural-science',
    title: '数理与自然科学',
    title_en: 'Mathematics & Natural Sciences',
    description: '从形式推演到实验观察，理解自然与数理规律。',
    description_en: 'Explore mathematical structures and natural laws through reasoning and observation.',
  },
  {
    id: 'computer-science',
    title: '计算机科学',
    title_en: 'Computer Science',
    description: '从计算原理到智能模型、编程语言与软件工程系统。',
    description_en: 'Understand computation across core principles, machine intelligence, programming languages, and software systems.',
  },
  {
    id: 'language-learning',
    title: '语言学习',
    title_en: 'Language Learning',
    description: '在真实语境、词汇与句法训练中建立多语言直觉。',
    description_en: 'Build multilingual intuition through contextual reading, vocabulary, and grammar practice.',
  },
  {
    id: 'humanities-linguistics',
    title: '人文与语言学',
    title_en: 'Humanities & Linguistics',
    description: '在阅读表达中沉淀思考，并探究人类语言自身的结构与符号系统。',
    description_en: 'Read and express ideas with clarity while investigating the formal structure of human language.',
  },
  {
    id: 'social-sciences',
    title: '社会科学',
    title_en: 'Social Sciences',
    description: '研究个人选择、市场与社会制度。',
    description_en: 'Explore individual choices, markets and institutions.',
  },
];

export const DEFAULT_SUBJECT_DOMAINS = {
  math: 'natural-science',
  physics: 'natural-science',
  chemistry: 'natural-science',
  biology: 'natural-science',
  ml: 'computer-science',
  pl: 'computer-science',
  se: 'computer-science',
  cs: 'computer-science',
  english: 'language-learning',
  japanese: 'language-learning',
  chinese: 'humanities-linguistics',
  linguistics: 'humanities-linguistics',
  economics: 'social-sciences',
};

export const DEFAULT_DLC_MOUNTS = [
  {
    id: 'context-reading',
    slot: 'nav',
    navigation: 'reading',
    route: '/reading',
    title: '语境阅读库',
    title_en: 'Context Reading',
    domains: ['language-learning'],
    subjects: [],
    exclude_subjects: [],
  },
];

export const DEFAULT_COLLECTIONS = {
  schema: 1,
  axes: [
    {
      id: 'exam',
      title: '考试与应试视角',
      title_en: 'Exam Perspectives',
      description: '区别于学科树分类，按应试目标跨学科映射课程、章节子树与专项题库。',
      description_en: 'Cross-subject mappings of courses, chapter subtrees, and banks organized by exam goals.',
    },
  ],
  collections: [
    {
      id: 'gaokao',
      axis_id: 'exam',
      title: '高考应试',
      title_en: 'Gaokao Preparation',
      badge: '考试视角',
      badge_en: 'Exam Perspective',
      description: '跨学科映射高考相关的数理化生、语文课程及英语应试子模块；不作为学科的简单子集，通用语言学习与大学高阶内容不混入其中。',
      description_en: 'Maps Gaokao-relevant courses and targeted English exam modules across disciplines without mixing general language learning or university extensions.',
      sections: [
        {
          id: 'gaokao-stem',
          title: '数学与理科应试',
          title_en: 'Mathematics & Sciences',
          description: '映射数学、物理、化学、生物中面向高考应试的课程与题库。',
          description_en: 'Courses and question banks mapped from Mathematics, Physics, Chemistry, and Biology.',
          mappings: [
            { kind: 'subject_scope', subject_id: 'math', exclude_courses: [], exclude_banks: [] },
            { kind: 'subject_scope', subject_id: 'physics', exclude_courses: [], exclude_banks: [] },
            { kind: 'subject_scope', subject_id: 'chemistry', exclude_courses: [], exclude_banks: [] },
            { kind: 'subject_scope', subject_id: 'biology', exclude_courses: [], exclude_banks: [] },
          ],
        },
        {
          id: 'gaokao-chinese-english',
          title: '语文与英语应试模块',
          title_en: 'Chinese & Exam English',
          description: '语文课程及英语中专门面向高考应试的局部模块（通用英语语境与多语言训练保留在语言学习大类中）。',
          description_en: 'Chinese courses plus explicitly mapped exam-oriented English modules, keeping general language materials separate.',
          mappings: [
            { kind: 'subject_scope', subject_id: 'chinese', exclude_courses: [], exclude_banks: [] },
            {
              kind: 'subject_scope',
              subject_id: 'english',
              include_courses: [],
              include_banks: [],
              note: '仅纳入显式映射到高考应试的英语课程、章节或题库，不自动纳入通用英语学习材料。',
              note_en: 'Includes only explicitly mapped exam-English courses, units, or banks.',
            },
          ],
        },
      ],
    },
  ],
};

export const localizedTitle = item => (getLanguage() === 'en' && item?.title_en) || item?.title || '';
export const localizedSecondaryTitle = item => {
  const secondary = getLanguage() === 'en' ? item?.title : item?.title_en;
  return secondary && secondary !== localizedTitle(item) ? secondary : '';
};
export const localizedDescription = item => (getLanguage() === 'en' && item?.description_en) || item?.description || '';
export const localizedBadge = item => (getLanguage() === 'en' && item?.badge_en) || item?.badge || '';
export const localizedNote = item => (getLanguage() === 'en' && item?.note_en) || item?.note || '';
export const localizedAlias = item => (getLanguage() === 'en' && item?.alias_title_en) || item?.alias_title || '';

export function subjectDomainId(subject) {
  return subject?.domain_id || DEFAULT_SUBJECT_DOMAINS[subject?.id] || 'other';
}

export function groupSubjectsByDomain(subjects = [], domains = DEFAULT_DOMAINS) {
  const domainList = Array.isArray(domains) && domains.length ? domains : DEFAULT_DOMAINS;
  const buckets = new Map(domainList.map(domain => [domain.id, { domain, subjects: [] }]));
  const fallback = [];
  for (const subject of subjects) {
    const domainId = subjectDomainId(subject);
    if (buckets.has(domainId)) buckets.get(domainId).subjects.push(subject);
    else fallback.push(subject);
  }
  const groups = [...buckets.values()].filter(group => group.subjects.length > 0);
  if (fallback.length) {
    groups.push({
      domain: {
        id: 'other',
        title: t('taxonomy.otherDomain'),
        title_en: 'Other Subjects',
        description: '',
        description_en: '',
      },
      subjects: fallback,
    });
  }
  return groups;
}

export function resolveSubjectDlcs(subject, dlcMounts = DEFAULT_DLC_MOUNTS) {
  if (!subject) return [];
  const mounts = Array.isArray(dlcMounts) && dlcMounts.length ? dlcMounts : DEFAULT_DLC_MOUNTS;
  const domainId = subjectDomainId(subject);
  return mounts.filter(mount => {
    const excluded = Array.isArray(mount.exclude_subjects) && mount.exclude_subjects.includes(subject.id);
    if (excluded) return false;
    const byDomain = Array.isArray(mount.domains) && mount.domains.includes(domainId);
    const bySubject = Array.isArray(mount.subjects) && mount.subjects.includes(subject.id);
    return byDomain || bySubject;
  });
}

export function hasSubjectNavDlc(subject, navigationKey, dlcMounts = DEFAULT_DLC_MOUNTS) {
  return resolveSubjectDlcs(subject, dlcMounts).some(mount => mount.slot === 'nav' && mount.navigation === navigationKey);
}

const dlcSlotRenderers = new Map();

export function registerDlcRenderer(dlcId, renderer) {
  dlcSlotRenderers.set(dlcId, renderer);
}

export function mountDlcSlot(container, slotName, subject, dlcMounts = DEFAULT_DLC_MOUNTS, context = {}) {
  const active = resolveSubjectDlcs(subject, dlcMounts).filter(mount => mount.slot === slotName && dlcSlotRenderers.has(mount.id));
  if (!active.length) return null;
  const bar = document.createElement('div');
  bar.className = 'dlcSlotHost';
  bar.dataset.dlcSlot = slotName;
  for (const mount of active) {
    const rendered = dlcSlotRenderers.get(mount.id)(mount, subject, context);
    if (rendered) bar.append(rendered);
  }
  if (!bar.childElementCount) return null;
  container.append(bar);
  return bar;
}

export function normalizeCollectionsData(raw) {
  if (!raw || !Array.isArray(raw.collections)) return DEFAULT_COLLECTIONS;
  return {
    schema: raw.schema || 1,
    axes: Array.isArray(raw.axes) && raw.axes.length ? raw.axes : DEFAULT_COLLECTIONS.axes,
    collections: raw.collections,
  };
}

export function collectionSubjectSummary(collection, subjects = []) {
  const byId = new Map(subjects.map(item => [item.id, item]));
  const summary = new Map();
  for (const section of collection?.sections || []) {
    for (const mapping of section.mappings || []) {
      if (!mapping.subject_id) continue;
      const partial = mapping.kind !== 'subject_scope'
        || Array.isArray(mapping.include_courses)
        || Array.isArray(mapping.include_banks)
        || (Array.isArray(mapping.exclude_courses) && mapping.exclude_courses.length > 0)
        || (Array.isArray(mapping.exclude_banks) && mapping.exclude_banks.length > 0);
      const previous = summary.get(mapping.subject_id);
      summary.set(mapping.subject_id, {
        subjectId: mapping.subject_id,
        subject: byId.get(mapping.subject_id) || { id: mapping.subject_id, title: mapping.subject_id, title_en: mapping.subject_id },
        partial: previous ? previous.partial && partial : partial,
      });
    }
  }
  return [...summary.values()];
}

export function referencedCollectionSubjects(collection) {
  const ids = new Set();
  for (const section of collection?.sections || []) {
    for (const mapping of section.mappings || []) {
      if (mapping.subject_id) ids.add(mapping.subject_id);
    }
  }
  return [...ids];
}

function buildTargetHref(subjectId, suffix, collectionId) {
  const [pathname, rawQuery] = suffix.split('?');
  const params = new URLSearchParams(rawQuery || '');
  if (collectionId) params.set('collection', collectionId);
  const search = params.toString();
  return `#/subjects/${encodeURIComponent(subjectId)}${pathname.startsWith('/') ? pathname : '/' + pathname}${search ? '?' + search : ''}`;
}

export function resolveCollectionSections(collection, { subjects = [], catalogsBySubject = new Map(), banksBySubject = new Map() } = {}) {
  const subjectsById = new Map(subjects.map(item => [item.id, item]));
  const sections = [];
  for (const section of collection?.sections || []) {
    const items = [];
    const scopeNotes = [];
    const seenKeys = new Set();
    const pushItem = entry => {
      if (seenKeys.has(entry.key)) return;
      seenKeys.add(entry.key);
      items.push(entry);
    };
    for (const mapping of section.mappings || []) {
      const subjectId = mapping.subject_id || null;
      const subject = subjectId ? (subjectsById.get(subjectId) || { id: subjectId, title: subjectId, title_en: subjectId }) : null;
      const catalog = subjectId ? catalogsBySubject.get(subjectId) : null;
      const bankData = subjectId ? banksBySubject.get(subjectId) : null;
      const courses = catalog?.courses || [];
      const banks = bankData?.banks || [];
      const note = localizedNote(mapping);
      const alias = localizedAlias(mapping);

      if (mapping.kind === 'placeholder') {
        pushItem({
          key: `placeholder:${section.id}:${mapping.title}`,
          kind: 'placeholder',
          subjectId,
          subject,
          title: alias || localizedTitle(mapping),
          description: note,
          available: false,
          href: null,
        });
        continue;
      }

      if (mapping.kind === 'subject_scope') {
        const includeCourses = Array.isArray(mapping.include_courses) ? new Set(mapping.include_courses) : null;
        const excludeCourses = new Set(mapping.exclude_courses || []);
        const includeBanks = Array.isArray(mapping.include_banks) ? new Set(mapping.include_banks) : null;
        const excludeBanks = new Set(mapping.exclude_banks || []);
        let matchedCount = 0;
        for (const course of courses) {
          if (excludeCourses.has(course.id)) continue;
          if (includeCourses && !includeCourses.has(course.id)) continue;
          matchedCount++;
          pushItem({
            key: `course:${subjectId}:${course.id}`,
            kind: 'course',
            subjectId,
            subject,
            courseId: course.id,
            title: course.title,
            description: course.description || note,
            available: course.available !== false,
            href: buildTargetHref(subjectId, `/courses/${encodeURIComponent(course.id)}`, collection.id),
          });
        }
        for (const bank of banks) {
          if (excludeBanks.has(bank.id)) continue;
          if (includeBanks && !includeBanks.has(bank.id)) continue;
          matchedCount++;
          pushItem({
            key: `bank:${subjectId}:${bank.id}`,
            kind: 'bank',
            subjectId,
            subject,
            bankId: bank.id,
            title: bank.title,
            description: bank.description || note,
            available: true,
            href: buildTargetHref(subjectId, `/banks/${encodeURIComponent(bank.id)}`, collection.id),
          });
        }
        if (matchedCount === 0 && note) {
          scopeNotes.push({ subjectId, subject, note });
        }
      } else if (mapping.kind === 'course') {
        const course = courses.find(item => item.id === mapping.course_id);
        if (!course) continue;
        pushItem({
          key: `course:${subjectId}:${course.id}`,
          kind: 'course',
          subjectId,
          subject,
          courseId: course.id,
          title: alias || course.title,
          description: note || course.description || '',
          available: course.available !== false,
          href: buildTargetHref(subjectId, `/courses/${encodeURIComponent(course.id)}`, collection.id),
        });
      } else if (mapping.kind === 'course_unit') {
        const course = courses.find(item => item.id === mapping.course_id);
        const unit = course?.outline?.find(item => item.id === mapping.root_id);
        if (!course || !unit) continue;
        pushItem({
          key: `course_unit:${subjectId}:${course.id}:${unit.id}`,
          kind: 'course_unit',
          subjectId,
          subject,
          courseId: course.id,
          rootId: unit.id,
          title: alias || `${course.title} · ${unit.title}`,
          description: note || course.description || '',
          available: course.available !== false,
          href: buildTargetHref(subjectId, `/courses/${encodeURIComponent(course.id)}?root=${encodeURIComponent(unit.id)}`, collection.id),
        });
      } else if (mapping.kind === 'bank') {
        const bank = banks.find(item => item.id === mapping.bank_id);
        if (!bank) continue;
        pushItem({
          key: `bank:${subjectId}:${bank.id}`,
          kind: 'bank',
          subjectId,
          subject,
          bankId: bank.id,
          title: alias || bank.title,
          description: note || bank.description || '',
          available: true,
          href: buildTargetHref(subjectId, `/banks/${encodeURIComponent(bank.id)}`, collection.id),
        });
      } else if (mapping.kind === 'bank_group') {
        const bank = banks.find(item => item.id === mapping.bank_id);
        if (!bank) continue;
        const unit = bank.outline?.find(item => item.id === mapping.group_id);
        pushItem({
          key: `bank_group:${subjectId}:${bank.id}:${mapping.group_id}`,
          kind: 'bank_group',
          subjectId,
          subject,
          bankId: bank.id,
          groupId: mapping.group_id,
          title: alias || (unit ? `${bank.title} · ${unit.title}` : `${bank.title} · ${mapping.group_id}`),
          description: note || bank.description || '',
          available: true,
          href: buildTargetHref(subjectId, `/banks/${encodeURIComponent(bank.id)}?groupId=${encodeURIComponent(mapping.group_id)}`, collection.id),
        });
      } else if (mapping.kind === 'topic') {
        const course = mapping.course_id ? courses.find(item => item.id === mapping.course_id) : courses[0];
        if (mapping.course_id && !course) continue;
        const query = mapping.course_id ? `?course=${encodeURIComponent(mapping.course_id)}` : '';
        pushItem({
          key: `topic:${subjectId}:${mapping.topic_id}`,
          kind: 'topic',
          subjectId,
          subject,
          topicId: mapping.topic_id,
          title: alias || mapping.topic_id,
          description: note || course?.title || '',
          available: course ? course.available !== false : true,
          href: buildTargetHref(subjectId, `/topic/${encodeURIComponent(mapping.topic_id)}${query}`, collection.id),
        });
      }
    }
    sections.push({
      id: section.id,
      title: localizedTitle(section),
      description: localizedDescription(section),
      items,
      scopeNotes,
    });
  }
  return sections;
}
