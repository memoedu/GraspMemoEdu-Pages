import { getLanguage, t } from './i18n.js?v=9d5a8b35fd95aec1';
import {
  DEFAULT_COLLECTIONS,
  DEFAULT_DOMAINS,
  collectionSubjectSummary,
  groupSubjectsByDomain,
  localizedBadge,
  localizedDescription,
  localizedSecondaryTitle,
  localizedTitle,
} from './taxonomy.js?v=9d5a8b35fd95aec1';

const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const link = (text, href, className) => {
  const node = element('a', className, text); node.href = href; return node;
};
const decode = value => { try { return decodeURIComponent(value); } catch { return value; } };
// One Math reference palette, with subject hue/chroma and emphasis strength.
// Math and violet keep matching luminance; other accents have stronger contrast.
export const subjectHues = {
  math: null,
  physics: 26,
  biology: 145,
  english: 275,
  chinese: 9,
  chemistry: 0,
  cs: 185,
  japanese: 350,
  ml: 222,
  pl: 38,
  se: 204,
  linguistics: 168,
};
// Violet needs less chroma to remain a restrained deep purple at the same luminance.
const subjectChroma = { english: .55, japanese: .4, pl: .85, se: .9, linguistics: .85 };
const subjectEmphasis = {
  physics: .75,
  biology: .75,
  chinese: .75,
  japanese: .72,
  ml: .88,
  pl: .74,
  se: .84,
  linguistics: .76,
};
const monochromeInk = new Set(['--ma-navy', '--ma-blue', '--link-color', '--score-color', '--progress-complete']);
export const mathPalette = {
  "--ma-navy": "#1e194e",
  "--ma-blue": "#096bb7",
  "--soft-blue": "#f3f8fc",
  "--link-color": "#0577c7",
  "--link-hover": "#0864a6",
  "--button-hover": "#075892",
  "--button-active": "#084f85",
  "--score-color": "#0877bf",
  "--progress-complete": "#176bb5",
  "--progress-active": "#78b6ed",
  "--progress-paused": "#a5cff3",
  "--progress-ready": "#c9e4ff",
  "--selection-border": "#98c6e9",
  "--lesson-progress": "#a8cae4",
  "--muted-accent-border": "#9db9cf",
  "--control-hover-border": "#c4d9e8",
  "--control-border": "#d6e4ef",
  "--intro-border": "#d7e7f2",
  "--intro-background": "#daebf7",
  "--task-hover-border": "#c7dbe9",
  "--answer-help-background": "#f5f9fc",
  "--subtle-accent-border": "#dce6ed",
  "--subtle-accent-background": "#f7fafc",
  "--answer-background": "#f8fafb"
};
const linear = value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
const luminance = rgb => rgb.reduce((sum, value, index) => sum + linear(value) * [.2126, .7152, .0722][index], 0);
const hsl = (hue, saturation, lightness) => {
  const a = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map(n => {
    const k = (n + hue / 30) % 12;
    return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
};
function recolor(hex, subjectId) {
  if (subjectId === 'math') return hex;
  const rgb = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const high = Math.max(...rgb), low = Math.min(...rgb), lightness = (high + low) / 2;
  const saturation = subjectId === 'chemistry' ? 0 : Math.min(1, (high - low) / (1 - Math.abs(2 * lightness - 1) || 1) * (subjectChroma[subjectId] ?? 1.15));
  const baseLuminance = luminance(rgb);
  const target = baseLuminance * (baseLuminance > .05 && baseLuminance < .5 ? subjectEmphasis[subjectId] ?? 1 : 1);
  let lower = 0, upper = 1;
  for (let index = 0; index < 28; index++) {
    const mid = (lower + upper) / 2;
    if (luminance(hsl(subjectHues[subjectId], saturation, mid)) < target) lower = mid;
    else upper = mid;
  }
  return '#' + hsl(subjectHues[subjectId], saturation, (lower + upper) / 2)
    .map(value => Math.round(value * 255).toString(16).padStart(2, '0')).join('');
}
export function subjectPalette(subjectId = 'math') {
  const id = Object.hasOwn(subjectHues, subjectId) ? subjectId : 'math';
  const palette = Object.fromEntries(Object.entries(mathPalette).map(([token, value]) => [token,
    id === 'chemistry' && monochromeInk.has(token) ? '#111111' :
    id === 'chemistry' && ['--link-hover', '--button-hover', '--button-active'].includes(token) ? '#000000' : recolor(value, id)]));
  if (id === 'physics') Object.assign(palette, {
    '--link-color': '#E67E00', '--ma-blue': '#E67E00', '--score-color': '#E67E00',
    '--progress-complete': '#E67E00', '--link-hover': '#d87500',
    '--button-hover': '#d87500', '--button-active': '#cc6e00'
  });
  return palette;
}
export const subjectAccent = subject => subjectPalette(subject?.id)['--link-color'];
const accent = subjectAccent;
const emblems = {
  math: '∑',
  physics: 'φ',
  english: 'Aa',
  chinese: '文',
  biology: '叶',
  chemistry: '⚗',
  cs: 'CS',
  japanese: 'あ',
  ml: 'ML',
  pl: 'λ',
  se: 'SE',
  linguistics: 'ɸ',
};
// Selected together for homepage cards and the subject navbar: P2 / B3 / C2 plus vector marks for CS & Linguistics tracks.
const subjectMarks = {
  physics: '<path d="M9 8h22M20 8v3l9 17M10 28a19 19 0 0 0 17 4" /><circle cx="29" cy="28" r="4" fill="currentColor" stroke="none"/>',
  biology: '<path d="M33 20c0 9-5 14-14 13S6 30 6 21 9 7 18 7 33 10 33 20Z"/><circle cx="20" cy="20" r="5"/><path d="m11 16 2-2m13 13 2-2m-15 2 2 1"/>',
  chemistry: '<path d="m20 5 13 7v16l-13 7-13-7V12ZM20 10l8 5m0 10-8 5M12 15v10"/>',
  ml: '<circle cx="11" cy="13" r="3"/><circle cx="11" cy="27" r="3"/><circle cx="21" cy="20" r="3"/><circle cx="30" cy="15" r="3"/><circle cx="30" cy="25" r="3"/><path d="m13.6 14.8 5 3.6m-5 7 5-3.6m4.8-.6 4.2-2.2m-4.2 3.2 4.2 2"/>',
  se: '<rect x="8" y="9" width="10" height="8" rx="1.5"/><rect x="22" y="9" width="10" height="8" rx="1.5"/><rect x="15" y="23" width="10" height="8" rx="1.5"/><path d="M13 17v3h14v-3M20 20v3"/>',
  linguistics: '<path d="M20 9 10 19m10-10 10 10M10 19l-3 9m3-9 5 9m15-9-5 9m5-9 3 9"/><circle cx="20" cy="9" r="2.2" fill="currentColor" stroke="none"/>',
};

export const subjectLabel = subject => (getLanguage() === 'en' && subject.title_en) || subject.title;

export function subjectHref(subjectId, path = '/courses') {
  const suffix = path.startsWith('/') ? path : '/' + path;
  return '#/subjects/' + encodeURIComponent(subjectId) + suffix;
}

export function collectionHref(collectionId) {
  return '#/collections/' + encodeURIComponent(collectionId);
}

export function freeStudySection({subjectId, path} = {}) {
  if (subjectId) return null;
  if (path === '/free-study' || path === '/free-study/courses') return 'courses';
  const section = path?.match(/^\/free-study\/(banks|reading|guide|code)$/)?.[1];
  if (section) return section;
  if (path === '/free-study/cards' || /^\/free-study\/reviews(?:\/[^/]+)?$/.test(path)) return 'reviews';
  return null;
}

export function freeStudyTab(route = {}) {
  const tab = route.params?.get('workspace') || route.topicOrigin?.workspace;
  if (route.subjectId && ['courses', 'banks', 'reviews', 'reading', 'guide'].includes(tab)) return tab;
  if (route.path?.startsWith('/qa') && tab === 'qa') return 'qa';
  return freeStudySection(route);
}

export function freeStudyHref(section) {
  if (section === 'qa') return '#/qa?workspace=qa';
  return section === 'courses' ? '#/free-study' : `#/free-study/${section}`;
}

export function withFreeStudyTab(hash, tab) {
  const [path, search] = hash.split('?');
  const params = new URLSearchParams(search);
  params.set('workspace', tab);
  return path + '?' + params;
}

export function parsePlatformRoute(hash = '#/') {
  const raw = (hash || '#/').replace(/^#/, '');
  const queryIndex = raw.indexOf('?');
  const path = (queryIndex < 0 ? raw : raw.slice(0, queryIndex)) || '/';
  const search = queryIndex < 0 ? '' : raw.slice(queryIndex);
  const params = new URLSearchParams(search);
  const collectionMatch = path.match(/^\/collections\/([^/]+)\/?$/);
  if (collectionMatch) {
    return { subjectId: null, collectionId: decode(collectionMatch[1]), path: '/collections/' + decode(collectionMatch[1]), params };
  }
  const match = path.match(/^\/subjects\/([^/]+)(\/.*)?$/);
  if (match) {
    const subjectId = decode(match[1]);
    const localPath = !match[2] || match[2] === '/' ? '/courses' : match[2];
    if (/^\/(qa|help-requests)(\/|$)/.test(localPath)) {
      const globalPath = localPath.replace('/help-requests', '/qa');
      return {subjectId: null, path: globalPath, params, canonicalHash: '#' + globalPath + search};
    }
    return { subjectId, path: localPath, params,
      ...(!match[2] || match[2] === '/' ? { canonicalHash: subjectHref(subjectId, '/courses') + search } : {}) };
  }
  if (/^\/(?:learn|courses|guide)(?:\/|$)/.test(path) || /^\/(?:topic|review)\//.test(path)) {
    return { subjectId: 'math', path, params, canonicalHash: subjectHref('math', path) + search };
  }
  return { subjectId: null, path, params };
}

function emblem(subject) {
  const symbol = element('img', 'subjectEmblem');
  symbol.src = subjectLogo(subject);
  symbol.alt = '';
  symbol.setAttribute('aria-hidden', 'true');
  return symbol;
}

function renderSubjectCard(subject, { onRestricted } = {}) {
  const card = link('', subjectHref(subject.id), 'subjectCard');
  card.dataset.subjectId = subject.id;
  if (subject.available === false && onRestricted) {
    card.addEventListener('click', event => { event.preventDefault(); onRestricted(subject); });
  }
  card.style.setProperty('--card-accent', accent(subject));
  const top = element('div', 'subjectCardTop');
  top.append(emblem(subject));
  const arrow = element('span', 'subjectCardArrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  top.append(arrow);
  const name = element('h3', 'subjectName', subjectLabel(subject));
  const secondary = getLanguage() === 'en' ? subject.title : subject.title_en;
  const description = (getLanguage() === 'en' && subject.description_en) || subject.description || '';
  card.append(top, name);
  if (secondary && secondary !== subjectLabel(subject)) card.append(element('p', 'subjectSecondaryName', secondary));
  if (description) card.append(element('p', 'subjectDescription', description));
  const count = Number.isInteger(subject.course_count) && subject.course_count > 0 ? subject.course_count : 0;
  card.append(element('span', 'subjectCardStatus', count
    ? t(count === 1 ? 'platform.courseCountOne' : 'platform.courseCountMany', {count})
    : t('platform.noCourses')));
  return card;
}

function renderCollectionCard(collection, subjects) {
  const card = link('', collectionHref(collection.id), 'collectionCard');
  card.dataset.collectionId = collection.id;
  const top = element('div', 'collectionCardTop');
  const badgeText = localizedBadge(collection) || t('taxonomy.examAxisBadge');
  top.append(element('span', 'collectionBadge', badgeText));
  const arrow = element('span', 'subjectCardArrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  top.append(arrow);
  const name = element('h3', 'collectionName', localizedTitle(collection));
  const secondary = localizedSecondaryTitle(collection);
  const description = localizedDescription(collection);
  card.append(top, name);
  if (secondary) card.append(element('p', 'collectionSecondaryName', secondary));
  if (description) card.append(element('p', 'collectionDescription', description));
  const mappedSubjects = collectionSubjectSummary(collection, subjects);
  if (mappedSubjects.length) {
    const pills = element('div', 'collectionSubjectPills');
    for (const entry of mappedSubjects) {
      const label = subjectLabel(entry.subject) + (entry.partial ? ` · ${t('taxonomy.partialMapped')}` : '');
      const pill = element('span', 'collectionSubjectPill', label);
      pill.style.setProperty('--pill-accent', accent(entry.subject));
      pills.append(pill);
    }
    card.append(pills);
  }
  card.append(element('span', 'subjectCardStatus', t('taxonomy.openCollection')));
  return card;
}

export function renderSubjectHome(subjects, {
  domains = DEFAULT_DOMAINS,
  collectionsData = DEFAULT_COLLECTIONS,
  activeView = 'disciplines',
  onRestricted,
} = {}) {
  const section = element('section', 'subjectHome');
  section.setAttribute('aria-labelledby', 'subjectHomeTitle');
  const heading = element('header', 'subjectHomeHeading');
  heading.append(element('p', 'subjectKicker', t('platform.kicker')));
  const title = element('h1', 'subjectBrand', 'GraspMemoEdu');
  title.id = 'subjectHomeTitle';
  heading.append(title, element('p', 'subjectWelcome', t('platform.welcome')));

  const axisNav = element('nav', 'taxonomyAxisBar');
  axisNav.setAttribute('aria-label', t('taxonomy.axisSwitcherLabel'));
  const disciplinesLink = link(t('taxonomy.axisDisciplines'), '#/', 'taxonomyAxisTab');
  const collectionsLink = link(t('taxonomy.axisCollections'), '#/?view=collections', 'taxonomyAxisTab');
  const isCollections = activeView === 'collections';
  disciplinesLink.classList.toggle('active', !isCollections);
  collectionsLink.classList.toggle('active', isCollections);
  if (!isCollections) disciplinesLink.setAttribute('aria-current', 'page');
  else collectionsLink.setAttribute('aria-current', 'page');
  axisNav.append(disciplinesLink, collectionsLink);
  heading.append(axisNav);
  section.append(heading);

  const downloads = element('section', 'subjectDownloads');
  downloads.setAttribute('aria-labelledby', 'subjectDownloadsTitle');
  const copy = element('div', 'subjectDownloadsCopy');
  const downloadsTitle = element('h2', 'subjectDownloadsTitle', t('platform.downloads'));
  downloadsTitle.id = 'subjectDownloadsTitle';
  copy.append(downloadsTitle, element('p', 'subjectDownloadsDescription', t('platform.downloadsDescription')));
  downloads.append(copy, link(t('platform.openDownloads'), new URL('./download.html', import.meta.url).href, 'subjectDownloadsLink'));
  section.append(downloads);

  if (isCollections) {
    const axes = collectionsData?.axes?.length ? collectionsData.axes : DEFAULT_COLLECTIONS.axes;
    const collections = collectionsData?.collections || [];
    for (const axis of axes) {
      const group = collections.filter(item => item.axis_id === axis.id);
      if (!group.length) continue;
      const axisSection = element('section', 'domainSection collectionAxisSection');
      axisSection.dataset.axisId = axis.id;
      const header = element('header', 'domainHeader');
      const titleRow = element('div', 'domainTitleRow');
      titleRow.append(element('h2', 'domainTitle', localizedTitle(axis)));
      const secondary = localizedSecondaryTitle(axis);
      if (secondary) titleRow.append(element('span', 'domainSecondaryTitle', secondary));
      header.append(titleRow);
      const desc = localizedDescription(axis);
      if (desc) header.append(element('p', 'domainDescription', desc));
      const grid = element('div', 'collectionGrid');
      for (const collection of group) grid.append(renderCollectionCard(collection, subjects));
      axisSection.append(header, grid);
      section.append(axisSection);
    }
  } else {
    for (const group of groupSubjectsByDomain(subjects, domains)) {
      const domainBlock = element('section', 'domainSection');
      domainBlock.dataset.domainId = group.domain.id;
      const header = element('header', 'domainHeader');
      const titleRow = element('div', 'domainTitleRow');
      titleRow.append(element('h2', 'domainTitle', localizedTitle(group.domain)));
      const secondary = localizedSecondaryTitle(group.domain);
      if (secondary) titleRow.append(element('span', 'domainSecondaryTitle', secondary));
      header.append(titleRow);
      const desc = localizedDescription(group.domain);
      if (desc) header.append(element('p', 'domainDescription', desc));
      const grid = element('div', 'subjectGrid');
      for (const subject of group.subjects) {
        grid.append(renderSubjectCard(subject, { onRestricted }));
      }
      domainBlock.append(header, grid);
      section.append(domainBlock);
    }
  }

  const freeStudy = link(t('freeStudy.title'), '#/free-study', 'subjectFreeStudy');
  const arrow = element('span', 'subjectCardArrow', '→');
  arrow.setAttribute('aria-hidden', 'true');
  freeStudy.append(arrow);
  section.append(freeStudy);

  return section;
}

export function renderSubjectEmpty(subject) {
  const section = element('section', 'subjectEmpty');
  section.style.setProperty('--card-accent', accent(subject));
  section.setAttribute('aria-labelledby', 'subjectEmptyTitle');
  const back = link(t('platform.allSubjectsBack'), '#/', 'subjectBack');
  const panel = element('div', 'subjectEmptyPanel');
  panel.append(emblem(subject));
  const title = element('h1', 'subjectEmptyTitle', subjectLabel(subject)); title.id = 'subjectEmptyTitle';
  panel.append(title, element('p', 'subjectEmptyMessage', t('platform.emptySubject')));
  const actions = element('div', 'subjectEmptyActions');
  actions.append(link(t('platform.subjectGuide'), subjectHref(subject.id, '/guide'), 'subjectGuideLink'),
    link(t('platform.allSubjects'), '#/', 'subjectAllLink'));
  panel.append(actions); section.append(back, panel);
  return section;
}

export function applySubjectTheme(subject, { home = false } = {}) {
  const palette = subjectPalette(subject?.id);
  const color = home ? '#000000' : palette['--link-color'];
  document.documentElement.style.setProperty('--subject-accent', color);
  document.documentElement.style.setProperty('--subject-accent-soft', color + '12');
  document.documentElement.style.setProperty('--primary-text', subject?.id === 'physics' ? '#000000' : '#ffffff');
  document.documentElement.style.setProperty('--primary-weight', subject?.id === 'physics' ? '700' : '400');
  for (const [name, value] of Object.entries(palette)) document.documentElement.style.setProperty(name, value);
  document.body.classList.toggle('platformTheme', home);
  document.body.classList.toggle('subjectTemplate', Boolean(subject));
  document.body.classList.toggle('hasSubjectContext', Boolean(subject));
  document.body.dataset.subject = subject?.id || '';
  document.body.dataset.platformContext = subject ? 'subject' : 'platform';
}

export function subjectLogo(subject) {
  if (!subject) return new URL('./favicon.svg?v=9d5a8b35fd95aec1', import.meta.url).href;
  const color = subjectPalette(subject.id)[subjectMarks[subject.id] ? '--link-color' : '--ma-navy'];
  const fontSize = (emblems[subject.id] || '').length > 1 ? '18' : '22';
  const fontWeight = (emblems[subject.id] || '').length > 1 ? ' font-weight="700"' : '';
  const mark = subjectMarks[subject.id]
    ? '<g stroke="' + color + '" color="' + color + '" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + subjectMarks[subject.id] + '</g>'
    : subject.id === 'math'
    ? '<path d="M12 11h17M12 29h17M27 11 17 20l10 9" fill="none" stroke="' + color + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    : '<text x="20" y="27" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + fontSize + '"' + fontWeight + ' fill="' + color + '">' + (emblems[subject.id] || '·') + '</text>';
  return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="7" fill="#fff" stroke="#e0e0e0"/>' + mark + '</svg>');
}
