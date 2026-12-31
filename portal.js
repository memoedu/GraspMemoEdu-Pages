import {createAvatarMenu} from './avatars.js?v=3d9c716ff6acc397';
import {installAnnouncements} from './announcements.js?v=3d9c716ff6acc397';
import {mountGlossaryPage, configureGlossary} from './glossary.js?v=3d9c716ff6acc397';
import {mountProjectReader, offerProjectReader} from './project-reader.js?v=3d9c716ff6acc397';
import {bindProcessingTarget, readingHref, workbenchEntry} from './reading-workbench.js?v=3d9c716ff6acc397';
import { t, getLanguage, setLanguage, locale, translateMessage, learningTitle } from "./i18n.js?v=3d9c716ff6acc397";
import {attachFormulaEditing} from './formula-input.js?v=3d9c716ff6acc397';
import {prepareMathContent, renderPlainMath} from './math-presentation.js?v=3d9c716ff6acc397';
import {remnoteTopicLink, topicBindingPath} from './topic-sync-navigation.js?v=3d9c716ff6acc397';
import { createReviewView } from "./review.js?v=3d9c716ff6acc397";
import { renderCourseGraph } from "./course-graph.js?v=3d9c716ff6acc397";
import {questionInput, choiceTypeField} from './question-input.js?v=3d9c716ff6acc397';
import {lessonTaskLabel, readingBlockTitle, readingFields, readingSectionHeading, configureCarelessMarks, carelessLearner, carelessStored, saveCarelessSetting, appendReviewQueueIcon} from './learning-ui.js?v=3d9c716ff6acc397';
import {enhanceTopicContent, optionCodeBlocksEnabled, setOptionCodeBlocksEnabled} from './topic-content.js?v=3d9c716ff6acc397';
import {bindTopicCode, mountCodeBlocks} from './code-blocks.js?v=3d9c716ff6acc397';
import {bindReadingSelectionPage} from './content-lines.js?v=3d9c716ff6acc397';
import {reportableContent, placeContentActions, installContentReporting, installHelpRequests, installReadingPageToggle, correctionShortcuts} from './content-report.js?v=3d9c716ff6acc397';
import {createProgressiveReading, mountReadingLibrary, literatureLibraryEntry, progressiveReadingEnabled, progressiveSettingText,
  readingLibraryEntry, readingQueueEntry, flashcardQueueEntry, staticReadingContent} from './progressive-reading.js?v=3d9c716ff6acc397';
import {createCatalogPicker} from './catalog-picker.js?v=3d9c716ff6acc397';
import {catalogPath, courseWorkspaceId, createWorkspaceLocations, catalogCard, catalogView, workspaceLayout, courseDisplayEntries} from './catalog-workspace.js?v=3d9c716ff6acc397';
import {createAtomicView} from './atomic.js?v=3d9c716ff6acc397';
import {ideaFeedback, ideaFeedbackHash, ideaFeedbackId, ideaSetupSection, renderIdeaSetupSection} from './idea-setup.js?v=3d9c716ff6acc397';
import {sourceAttributions} from './memory-chunk.js?v=3d9c716ff6acc397';
import {prepareCodeEditor} from './code-workspace.js?v=3d9c716ff6acc397';
import {createTrainingView} from './training.js?v=3d9c716ff6acc397';
import {createReadingAppearance, readingStyleSettings} from './reading-appearance.js?v=3d9c716ff6acc397';
import {focusLearningPage, createFocusMode, focusReaderRoute, freeReadingFocusRoute, pendingFocusNext} from './focus-mode.js?v=3d9c716ff6acc397';
import {topicCutColorEnabled, setTopicCutColorEnabled} from './outline-frame.js?v=3d9c716ff6acc397';
import {beginQuestionToolTransition, finishQuestionToolTransition} from './question-tools.js?v=3d9c716ff6acc397';
import { collectionHref, subjectHref, parsePlatformRoute, freeStudySection, freeStudyTab, freeStudyHref, withFreeStudyTab,
  renderSubjectHome, applySubjectTheme, subjectLabel, subjectLogo } from "./subjects.js?v=3d9c716ff6acc397";
import { DEFAULT_COLLECTIONS, DEFAULT_DLC_MOUNTS, DEFAULT_DOMAINS, hasSubjectNavDlc, localizedTitle, mountDlcSlot, normalizeCollectionsData } from './taxonomy.js?v=3d9c716ff6acc397';
import { createCollectionsView } from './collections.js?v=3d9c716ff6acc397';
import {renderSubjectLanding} from './subject-landing.js?v=3d9c716ff6acc397';

import {createPaperView} from './review-papers.js?v=3d9c716ff6acc397';
import {createFreeStudyView} from './free-study.js?v=3d9c716ff6acc397';
import {mountCodeLibrary} from './code-workspace.js?v=3d9c716ff6acc397';
import {attachSourceAssist} from './code-assistant.js?v=3d9c716ff6acc397';
import {createContextLibraryView} from './context-library.js?v=3d9c716ff6acc397';

import {createOutlineGroup, createOutlineExpansion, renderTaskTree, enhanceMarkdownOutline, orderTopicSiblings} from './task-tree.js?v=3d9c716ff6acc397';
import {referenceAnswer, prepareAnswerContent, submittedAnswer} from './self-assessment.js?v=3d9c716ff6acc397';
import {createHelpFeedback, feedbackDetails} from './help-feedback.js?v=3d9c716ff6acc397';
import {createStudentDashboard} from './student-dashboard.js?v=3d9c716ff6acc397';
import {autocompleteGroups, autocompleteEnabled, setAutocompleteEnabled, setInputCompletions} from './autocomplete.js?v=3d9c716ff6acc397';
import {whiteboardCasEnabled, setWhiteboardCasEnabled, whiteboardLanguage, setWhiteboardLanguage} from './whiteboard.js?v=3d9c716ff6acc397';
import {whiteboardTutorMode, setWhiteboardTutorMode} from './whiteboard-tutor.js?v=3d9c716ff6acc397';
import {currentPwa, isStandalone, installEntry, routeInPwaScope, pwaLocationKey, restorableHash, observeScopeDeparture} from './pwa-location.js?v=3d9c716ff6acc397';

const $ = (id) => document.getElementById(id);
const node = (tag, className = "", text) => {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined && text !== null) item.textContent = text;
  return item;
};
const control = (text, className, action) => { const item = node("button", className, text); item.type = "button"; item.addEventListener("click", action); return item; };
const percent = (value) => Number.isFinite(Number(value)) && value !== null ? Math.max(0, Math.min(100, Number(value))) : null;
const percentLabel = (value, mode) => {
  const progress = percent(value);
  if (progress === null) return "—";
  const rounded = mode === 'mastery' && progress < 100 ? Math.min(99, Math.round(progress)) : Math.round(progress);
  return `${rounded.toLocaleString(locale())}%`;
};
const encode = encodeURIComponent;
const taskLabelKeys = {Review: 'portal.reviewTask', Placement: 'portal.diagnostic.0', Supplemental: 'portal.supplemental.diagnostic.1', Quiz: 'portal.assessment.2', Exam: 'portal.assessment.2'};
const statusNames = { not_started: t("portal.not.started.3"), in_progress: t("portal.in.progress.4"), paused: t("portal.paused.5"), completed: t("portal.completed.6") };
const roundButton = (text, action) => control(text, "portalStart", action);

export function initPortal(bridge) {
  configureGlossary((path, options) => bridge.request(path, {...options, timeout: 120000}), () => {
    const access = bridge.getAccess();
    return access && JSON.stringify([access.learner_id, access.features, access.topics?.map(topic => topic.id)]);
  });
  configureCarelessMarks(bridge);
  let chatModule, attachChatEditor, renderChatMarkdown;
  async function loadChat() {
    const module = await (chatModule ||= import('./vendor/chat/chat.js?v=3d9c716ff6acc397').catch(error => { chatModule = null; throw error; }));
    ({attachChatEditor, renderChatMarkdown} = module);
    module.configureChatImages(ident => bridge.request('help-images?image_id=' + encode(ident)));
  }
  const root = $("portalContent");
  let catalog = null, profile = null, identity = null, selectedCourse = null, selectedRoot = null;
  let subjects = null, domains = DEFAULT_DOMAINS, dlcMounts = DEFAULT_DLC_MOUNTS, collectionsData = null;
  let catalogSubject = null, activeSubject = null, navigationSubjectId = null;
  let sequence = 0, currentHash = "", currentRoute = null, busyCourse = false;
  const news = installAnnouncements({bridge, node, control, t, getLanguage,
    atHome: () => currentHash === routeKey() && (currentRoute?.path === '/' || currentRoute?.path === '/home')});
  let expandedTask = null, paging = false, historyError = null, guideVersion = null, guideLoaded = false;
  const expandedUnits = new Map();
  const guideExpansion = new Map();
  let refreshTimer = null, menuTimer = null, popoverTimer = null, pageTimer = null;
  let guideObjectUrls = [];
  let graphScroll = 0, feedbackContext = {}, feedbackBusy = false, renderedDay = null, activeHistory = null;
  let helpReporting = null;
  let helpSummary = null, helpSummaryBusy = false, helpSummaryAt = 0, helpFeedRefresh = null, helpReadObserver = null;
  const chatEditors = new Set();
  function pruneChatEditors(all = false) {
    for (const editor of chatEditors) if (all || !editor.host.isConnected) {editor.destroy(); chatEditors.delete(editor);}
  }
  const replyDrafts = new Map(), readBankGroups = new Map();
  const dashboards = new Map(), scrolls = new Map(), answerCache = new Map();
  const workspaceLocations = createWorkspaceLocations(parsePlatformRoute);
  const bankRoute = route => route?.subjectId && /^\/banks(?:\/|$)/.test(route.path);
  const bankReview = route => bankRoute(route) && (route.params.get('review') === '1' || route.params.get('card') === '1');
  function rememberWorkspaceLocation(hash, leaving = false) {
    const sidebar = $('traininghistoryPanel') || $('historyPanel');
    workspaceLocations.remember(hash, leaving ? sidebar?.scrollTop || 0 : undefined, currentRoute?.topicOrigin);
  }
  function clearWorkspaceLocations() {
    if (graphDialog.open) graphDialog.close();
    workspaceLocations.clear(); readBankGroups.clear(); currentHash = ''; navigationSubjectId = null;
  }
  const routeKey = () => location.hash || "#/";
  const installed = isStandalone();
  const installLink = $('pwaInstallLink');
  let renderedLearningLocation = null;
  function learningLocationKey() {
    const access = bridge.getAccess();
    if (!installed || !access?.learner_id || bridge.getIdentityProblem()) return null;
    return pwaLocationKey(currentPwa, bridge.getApiOrigin(), access);
  }
  function resetLearningLocation() {
    renderedLearningLocation = null;
    const key = learningLocationKey();
    if (key) { try { localStorage.removeItem(key); } catch {} }
  }
  function saveLearningLocation() {
    if (!renderedLearningLocation || renderedLearningLocation.key !== learningLocationKey()) return;
    const hash = routeKey();
    // Reader controls can replace query parameters without dispatching hashchange.
    if (hash.split('?')[0] !== renderedLearningLocation.path || !restorableHash(currentPwa, hash)) return;
    if (hash === currentPwa.home) return resetLearningLocation();
    try { localStorage.setItem(renderedLearningLocation.key, hash); } catch {}
  }
  if (installed) {
    installLink.target = '_blank';
    installLink.rel = 'noopener';
    observeScopeDeparture(currentPwa, resetLearningLocation);
  }
  const selectedDashboard = () => dashboards.get(selectedCourse);
  const timezone = () => profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const query = (fields) => new URLSearchParams(Object.entries(fields).filter(([, value]) => value !== null && value !== undefined && value !== "")).toString();
  const scopedRequest = (path, options, subjectId) => bridge.request(
    subjectId && !new URLSearchParams(path.split('?')[1]).has('subject_id')
      ? `${path}${path.includes("?") ? "&" : "?"}subject_id=${encode(subjectId)}` : path, options);
  const taskCourse = route => route?.params.get('course_scope') ||
    (isTopicPage(route?.path) && route.params.get('course_id')) || route?.topicOrigin?.course ||
    (route?.path.startsWith('/review/') ? route.params.get('course') : courseWorkspaceId(route));
  const answerKey = (taskId, courseId) => JSON.stringify([currentRoute?.subjectId, courseId, taskId]);
  const call = (path, options) => {
    const params = new URLSearchParams(path.split('?')[1]);
    const course = taskCourse(currentRoute);
    const reference = currentRoute?.params.get('reference_topic');
    if (course && reference && path.startsWith('review-papers/')) {
      const [name, search] = path.split('?');
      const query = new URLSearchParams(search);
      query.set('topic_id', reference);
      query.set('course_id', course);
      query.set('subject_id', currentRoute.subjectId);
      return scopedRequest(name + '?' + query, options, currentRoute.subjectId);
    }
    if (course && reference && path.startsWith('training/')) {
      const query = new URLSearchParams({topic_id: reference, course_id: course});
      return scopedRequest(`${path}${path.includes('?') ? '&' : '?'}${query}`, options, currentRoute.subjectId);
    }
    const task = params.has('topic_id') || /^tasks\/[^/]+\/answers(?:\?|$)/.test(path) ||
      (path.split('?')[0] === 'progressive-reading' && (options?.body?.topic_id || params.has('membership')));
    return scopedRequest(course && task && !params.has('course_id')
      ? `${path}${path.includes('?') ? '&' : '?'}course_id=${encode(course)}` : path, options, currentRoute?.subjectId);
  };
  const allowed = (feature) => Boolean(bridge.getAccess()?.features?.includes(feature));
  const canUseHelp = () => Boolean(!bridge.getIdentityProblem() && (bridge.getAccess()?.is_admin ||
    (bridge.getAccess()?.is_student && allowed('request_help'))));
  const canSendIdeaFeedback = () => canUseHelp() && !bridge.getAccess()?.is_admin;
  const ideaFeedbackKind = params => {
    const kind = params.get('idea-feedback');
    return Object.hasOwn(ideaFeedback, kind) ? kind : null;
  };
  const rootKey = (courseId, subjectId) => `graspmemoedu:catalog-root:${bridge.getAccess()?.learner_id}:${subjectId}:${courseId}`;
  function savedCourseRoot(courseId, subjectId) {
    try { return localStorage.getItem(rootKey(courseId, subjectId)); } catch { return null; }
  }
  function rememberCourseRoot(courseId, subjectId, rootId) {
    try { rootId ? localStorage.setItem(rootKey(courseId, subjectId), rootId) : localStorage.removeItem(rootKey(courseId, subjectId)); } catch {}
    selectedRoot = rootId || null; dashboards.clear();
  }
  async function saveCourseSelection(courseId, subjectId, rootId = null) {
    if (busyCourse) throw new Error(t('portal.selecting.32'));
    busyCourse = true;
    try {
      const result = await scopedRequest('catalog/select', {method: 'POST', body: {course_id: courseId}}, subjectId);
      if (result.selected_course_id !== courseId) throw new Error(t('catalog.saveUnconfirmed'));
      rememberCourseRoot(courseId, subjectId, rootId);
      return result;
    } finally { busyCourse = false; }
  }
  const loadCollections = async () => collectionsData || (collectionsData = normalizeCollectionsData(await bridge.request('collections').catch(() => DEFAULT_COLLECTIONS)));
  const catalogPicker = createCatalogPicker({
    button: $('catalogToggle'), panel: $('catalogPanel'),
    readSubjects: async () => {
      if (!subjects) {
        const loaded = await bridge.request('subjects');
        subjects = loaded.subjects;
        if (Array.isArray(loaded.domains) && loaded.domains.length) domains = loaded.domains;
        if (Array.isArray(loaded.dlc_mounts) && loaded.dlc_mounts.length) dlcMounts = loaded.dlc_mounts;
      }
      const tab = freeStudyTab(currentRoute || undefined);
      return {
        subjects: tab && tab !== 'qa' ? subjects.filter(subject =>
          !subjectRestricted(subject) && (tab !== 'guide' || subject.guide_available !== false)) : subjects,
        domains,
      };
    },
    readCollections: loadCollections,
    onCollectionNavigate: href => { if (location.hash === href) void route(); else location.hash = href; },
    readCatalog: subjectId => scopedRequest('catalog', undefined, subjectId),
    readBanks: subjectId => scopedRequest('training/catalog', undefined, subjectId),
    onBankSelected: (bankId, subjectId, rootId) => { location.hash = subjectHref(subjectId, `/banks/${encode(bankId)}${rootId ? '?root=' + encode(rootId) : ''}`); },
    selectCourse: saveCourseSelection, getSubject: () => currentRoute?.subjectId, getSelectedRoot: savedCourseRoot,
    workspace: () => {
      const tab = freeStudyTab(currentRoute || undefined);
      return tab && tab !== 'qa' && tab !== 'code' ? subject => freeStudy.picker(tab, subject) : null;
    },
    onWorkspaceChange: () => {
      if (freeStudySection(currentRoute || undefined)) void route();
    },
    onSelected: (courseId, subjectId, rootId) => {
      catalog = null; selectedCourse = courseId; dashboards.clear();
      const hash = subjectHref(subjectId, catalogPath('courses', courseId, rootId)); scrolls.delete(hash);
      if (location.hash === hash) void route(); else location.hash = hash;
    },
  });
  const sourceHref = (subject, path, tab) => {
    const hash = withFreeStudyTab(subjectHref(subject, path), tab);
    return isTopicPage(path.split('?')[0]) ? canonicalTopicHref(hash) : hash;
  };
  const courseHomeHref = () => localHref(catalogPath('courses', selectedCourse, selectedRoot));
  const localHref = (path, course = null, rootId = null) => {
    let raw = path.replace(/^#/, '');
    const [pathname, search] = raw.split('?');
    const params = new URLSearchParams(search);
    const courseReview = /^\/review\//.test(pathname) ||
      /^\/banks\/[^/]+\/[^/]+$/.test(pathname) && params.get('review') === '1';
    if ((courseReview || isTopicPage(pathname)) && /^\/courses\/[^/]+(?:\/progress)?$/.test(currentRoute?.path || '')) {
      course = decodeURIComponent(currentRoute.path.split('/')[2]);
      rootId = currentRoute.params.get('root');
    }
    // A cross-subject task must also work in a fresh tab with no history state.
    if (isTopicPage(pathname) && !params.has('bank') && !params.has('course_scope')) {
      const origin = course || currentRoute?.params.get('course_scope');
      const scope = origin && (bridge.getAccess()?.ignore_external_prerequisites && courseWorkspaceId(currentRoute) === origin
        ? origin : catalog?.courses.find(item => item.id === origin)?.course_scope);
      if (scope) {
        params.set('course_scope', scope);
        raw = pathname + '?' + params;
      }
    }
    if (course && courseReview) {
      params.set('course', course);
      if (rootId) params.set('root', rootId);
      raw = pathname + '?' + params;
    }
    if (/^\/reviews(?:\/|$)/.test(pathname) && /^\/reviews(?:\/|$)/.test(currentRoute?.path || '') &&
        currentRoute.params.has('course_scope') && currentRoute.params.has('reference_topic')) {
      params.set('course_scope', currentRoute.params.get('course_scope'));
      params.set('reference_topic', currentRoute.params.get('reference_topic'));
      raw = pathname + '?' + params;
    }
    if (currentRoute?.params.get('focus') === '1' && focusReaderRoute(currentRoute)
        && focusReaderRoute({path: pathname})) {
      raw = focusMode.readerHref(raw);
    }
    if (/^\/subjects\/[^/]+\/topic\//.test(raw)) return canonicalTopicHref('#' + raw);
    if (freeStudySection(currentRoute || undefined) && /^\/reviews(?:\/|\?|$)/.test(raw)) {
      const practice = currentRoute.params.get('practice') === '1';
      return `#/free-study${raw}${practice ? (raw.includes('?') ? '&' : '?') + 'practice=1' : ''}`;
    }
    const tab = freeStudyTab(currentRoute || undefined);
    if (tab === 'reviews' && /^\/reviews(?:\/|\?|$)/.test(raw) && !/^\/reviews\//.test(raw)) return freeStudyHref(tab);
    if (/^\/(learn|courses|banks|guide|reading|topic|review|reviews)(\/|\?|$)/.test(raw)) {
      const subject = currentRoute?.subjectId || 'math';
      if (tab && tab !== 'qa' && currentRoute?.subjectId) return sourceHref(subject, raw, tab);
      const hash = subjectHref(subject, raw);
      return isTopicPage(raw.split('?')[0]) ? canonicalTopicHref(hash) : hash;
    }
    if (tab === 'qa' && /^\/qa(?:\/|\?|$)/.test(raw)) return withFreeStudyTab(`#${raw}`, tab);
    return `#${raw}`;
  };
  const link = (text, href, className = "") => { const item = node("a", className, text); item.href = localHref(href); return item; };
  const pageTitle = (label) => `${label}${activeSubject ? ` · ${subjectLabel(activeSubject)}` : ""} · GraspMemoEdu`;
  const apiDate = (value, withTime = false) => {
    if (!value || !Number.isFinite(Date.parse(value))) return "—";
    return new Intl.DateTimeFormat(locale(), { timeZone: timezone(), year: "numeric", month: "2-digit", day: "2-digit", ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}) }).format(new Date(value));
  };
  const dayKey = (value) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone(), year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
  const clockTime = (value) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat(locale(), { timeZone: timezone(), hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—";
  const focusMode = createFocusMode({
    toolbar: $('focusToolbar'), toggle: $('focusToggle'), nextHref: nextLearningHref,
    fullscreen: $('focusFullscreen'), fullscreenNotice: $('focusFullscreenNotice'),
    locationChanged: () => {
      currentHash = routeKey(); currentRoute = parseRoute(); saveLearningLocation();
      if (!focusReaderRoute(currentRoute)) return;
      for (const anchor of root.querySelectorAll('a[href^="#/"]')) {
        if (focusReaderRoute(parsePlatformRoute(anchor.hash))) anchor.href = focusMode.readerHref(anchor.hash);
      }
    },
    modeChanged: () => contentReporting.refresh(),
    extremeChanged: () => {
      // Refresh already-visible feedback without rebuilding the active answer editor.
      bridge.refreshFocusCompletion?.();
      review.refreshFocusFeedback();
      atomic.refreshFocusFeedback();
      training.refreshFocusFeedback();
    },
    appearance: createReadingAppearance($('focusToggle')),
  });
  const review = createReviewView({
    ...bridge, request: call, root,
    homeHref: () => freeStudyTab(currentRoute || undefined) === 'reviews' ? freeStudyHref('reviews') : courseHomeHref(),
    formatDate: value => apiDate(value, true), showFeedback,
    completionAction: focusMode.completion, extremeFocus: focusMode.extreme,
    progressChanged: () => { dashboards.clear(); answerCache.clear(); },
    setSession: id => {
      const params = new URLSearchParams(currentRoute.params); params.set('session', id);
      history.replaceState(null, '', `${location.hash.split('?')[0]}?${params}`);
      currentHash = routeKey(); currentRoute = parseRoute();
    },
  });
  const topicHomeHref = () => {
    const bank = currentRoute?.params?.get('bank');
    return bank ? localHref(`/banks/${encode(bank)}`) : courseHomeHref();
  };
  const atomic = createAtomicView({...bridge, request: call, root, href: localHref, homeHref: topicHomeHref,
    completionAction: focusMode.completion, extremeFocus: focusMode.extreme,
    resumeTopic: next => { root.hidden = true; void bridge.openTopic(next.topic_id, currentRoute?.subjectId, null,
      {courseId: taskCourse(currentRoute)}); },
    homeLabel: () => t(currentRoute?.params?.has('bank') ? 'training.back' : 'nav.backHome'),
    reviewHref: () => localHref('/reviews'), formatDate: value => apiDate(value, true),
    progressChanged: () => { dashboards.clear(); answerCache.clear(); focusMode.invalidateNext(); }});
  const contextLibrary = createContextLibraryView({...bridge, request: call, root,
    readingReady: () => focusMode.readingReady(currentRoute),
    returnToDirectory: () => {
      if (freeStudyTab(currentRoute || undefined) !== 'reading') return false;
      navigate(freeStudyHref('reading')); return true;
    }});
  const progressive = createProgressiveReading({...bridge, subject: () => currentRoute?.subjectId, course: () => taskCourse(currentRoute),
    request: call, href: localHref, mathStyle, readerHref: focusMode.readerHref, courseEntryFooter, coursePlacement});
  installReadingPageToggle(progressive.toggle);
  const training = createTrainingView({...bridge, request: call, root, href: localHref,
    readerHref: path => focusMode.readerHref(localHref(path)),
    completionAction: focusMode.completion, extremeFocus: focusMode.extreme,
    formatDate: value => apiDate(value, true), courseSidebar, taskTree, taskVisibilityOptions, renderHistory, emptyCatalog,
    openGraph, progressChanged: () => { dashboards.clear(); answerCache.clear(); },
    completeGroup: (bank, group, rootId) => {
      const target = localHref(`/banks/${encode(bank)}?${query({groupId: group, root: rootId})}`);
      scrolls.delete(target); navigate(target);
    }});
  const paperRequest = (path, options) => freeStudySection(currentRoute || undefined) && path.startsWith('review-papers/')
    ? bridge.request(path + (path.includes('?') ? '&' : '?') + 'scope=' +
      (currentRoute.params.get('practice') === '1' ? 'personal-practice' : 'personal'), options) : call(path, options);
  const papers = createPaperView({...bridge, request: paperRequest, root, href: localHref,
    formatDate: value => apiDate(value, true), courseSidebar, taskTree,
    progressChanged: () => { dashboards.clear(); answerCache.clear(); }});
  const freeStudy = createFreeStudyView({request: bridge.request, scopedRequest, sourceHref, taskTree, node,
    getSubjects: () => (subjects || []).filter(subject => !subjectRestricted(subject))});
  const collectionsView = createCollectionsView({
    root,
    readCollections: loadCollections,
    readSubjects: () => subjects ? Promise.resolve({subjects, domains}) : bridge.request('subjects'),
    readCatalog: subjectId => scopedRequest('catalog', undefined, subjectId),
    readBanks: subjectId => scopedRequest('training/catalog', undefined, subjectId),
    isSubjectRestricted: subjectRestricted,
  });
  let stopClipLibrary = null, stopLuteBook = null, stopReadingLibrary = null, stopConstruction = null;
  let readingQueueExpansion = {learner: null, groups: new Map()};

  function navigate(path, replace = false) {
    const hash = localHref(path);
    if (location.hash === hash) return route();
    if (replace) { history.replaceState(null, "", hash); return route(); }
    location.hash = hash;
  }
  // Navigation hints live in history. Explicit course_scope is part of the access context.
  function isTopicPage(path) {
    return /^\/topic\/[^/?]+(?:\/content)?$/.test(path);
  }
  function canonicalTopicHref(hash) {
    const route = parsePlatformRoute(hash);
    if (!isTopicPage(route.path) || route.params.has('bank')) return hash;
    for (const key of ['course', 'root', 'workspace']) route.params.delete(key);
    return subjectHref(route.subjectId, route.path) + (route.params.size ? '?' + route.params : '');
  }
  function parseRoute(previous = null) {
    const route = parsePlatformRoute(routeKey());
    if (!isTopicPage(route.path) || route.params.has('bank')) return route;
    const page = subjectHref(route.subjectId, route.path), stored = history.state?.topicOrigin;
    const legacyCourse = route.params.get('course'), workspace = route.params.get('workspace');
    let origin = stored?.page === page ? stored : null;
    if (legacyCourse || workspace) {
      origin = {course: legacyCourse, root: route.params.get('root'), workspace};
    } else if (!origin && previous?.subjectId === route.subjectId) {
      const course = previous.path.match(/^\/courses\/([^/]+)(?:\/progress)?$/);
      if (course || /^\/review\//.test(previous.path)) {
        origin = {course: course ? decodeURIComponent(course[1]) : previous.params.get('course'),
          root: previous.params.get('root'), workspace: freeStudyTab(previous)};
      } else origin = previous.topicOrigin;
    }
    const canonical = canonicalTopicHref(routeKey());
    if (origin || canonical !== routeKey()) {
      route.topicOrigin = origin ? {...origin, page} : null;
      if (canonical !== location.hash || (origin && stored?.page !== page)) {
        history.replaceState({...history.state, topicOrigin: route.topicOrigin}, '', canonical);
      }
      return {...parsePlatformRoute(canonical), topicOrigin: route.topicOrigin};
    }
    return route;
  }
  function loading(text = t("portal.loading.learning.materials.7")) {
    const box = node("section", "portalLoading");
    box.setAttribute("aria-live", "polite"); box.append(node("span", "spinner"), node("p", "", text)); return box;
  }
  function errorBox(message, retry, heading = t("portal.unable.to.load.8")) {
    const box = node("section", "portalMessage"); box.setAttribute("role", "status");
    box.append(node("h2", "", heading), node("p", "", message ? translateMessage(message) : t("portal.the.service.is.temporarily.unavailable.please.try.again.later.9")));
    if (retry) box.append(control(t("portal.retry.10"), "primaryButton", retry));
    return box;
  }
  function emptyBox(text) {
    const box = node('div', 'portalEmpty');
    box.append(node('p', '', text));
    return box;
  }
  function emptyCatalog(workspace, subjectMessage) {
    if (!workspace) return emptyBox(t(subjectMessage));
    const box = emptyBox(t('freeStudy.selectContent'));
    const toggle = $('catalogToggle');
    box.append(control(t('catalog.title'), 'secondaryButton', () => {
      if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
      toggle.focus();
    }));
    return box;
  }
  function mathStyle(css, id = "portalMathStyle") {
    let style = $(id); if (!style) { style = node("style"); style.id = id; document.head.append(style); }
    style.textContent = css || "";
  }
  function trustedContent(html, references) { const item = node("div", "courseContent"); item.innerHTML = html || ""; enhanceTopicContent(item, references); return item; }
  const bar = document.querySelector('.topBarContainer');
  const navigation = bar.querySelector('.mainNavigation');
  const navigationLinks = [...navigation.querySelectorAll('[data-navigation]')];
  // A second row can appear on narrow screens, at high zoom or with longer translations.
  // The same measured height feeds the article, sidebar and catalog offsets.
  new ResizeObserver(() => {
    const height = bar.offsetHeight;
    if (height) document.body.style.setProperty('--study-header-height', height + 'px');
  }).observe(bar);

  function updateNavigation(subject, workspace) {
    const qa = currentRoute?.path.startsWith('/qa');
    const subjectId = subject?.id || (qa && navigationSubjectId);
    const section = workspace || (qa ? 'qa' : currentRoute?.path === '/home' ? 'home' : null);
    document.body.classList.toggle('studyWorkspace', Boolean(subject || workspace || qa));
    document.body.classList.toggle('freeStudyTheme', Boolean(workspace));
    $('catalogToggle').hidden = workspace === 'qa' || workspace === 'code';
    for (const item of navigationLinks) {
      const key = item.dataset.navigation;
      item.hidden = key === 'glossary' ? false : key === 'home' ? !subjectId || Boolean(workspace)
        : key === 'qa' ? !canUseHelp() : !workspace;
      const active = key === 'glossary' ? currentRoute?.path === '/glossary' : section === key;
      item.classList.toggle('active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
      if (key === 'glossary') item.href = '#/glossary';
      else if (key === 'home') item.href = subjectId ? subjectHref(subjectId) : '#/';
      else if (workspace) item.href = freeStudyHref(key);
      else if (key === 'qa') item.href = '#/qa';
    }
  }
  function updateSubjectContext(subject) {
    if (subject) navigationSubjectId = subject.id;
    const changed = activeSubject?.id !== subject?.id;
    activeSubject = subject;
    if (changed) { showHelpSummary(null); helpSummaryAt = 0; }
    const home = !currentRoute?.subjectId && (currentRoute?.path === "/" || Boolean(currentRoute?.collectionId));
    applySubjectTheme(subject, {home});
    const inFreeStudy = freeStudyTab(currentRoute || undefined);
    updateNavigation(subject, inFreeStudy);
    const logo = bar.querySelector('.portalLogo');
    const name = subject ? subjectLabel(subject) : t('nav.independentStudy');
    logo.hidden = !subject && !inFreeStudy;
    logo.href = subject ? subjectHref(subject.id) : freeStudyHref('courses');
    logo.querySelector('img').hidden = !subject;
    if (subject) logo.querySelector('img').src = subjectLogo(subject);
    const suffix = getLanguage() === 'en' ? /\bLearning$/i : /学习$/;
    logo.querySelector('span').textContent = subject && !suffix.test(name) ? t('platform.learningName', {
      subject: getLanguage() === 'en' && subject.id === 'math' ? 'Math' : name}) : name;
    logo.setAttribute('aria-label', name + ' · ' + t(subject ? 'subject.home' : 'nav.courses'));
    $("topicHomeLink").href = topicHomeHref();
    if (changed && subject) void refreshHelpSummary(true);
  }
  const avatars = createAvatarMenu(bridge, () => showMenu(false));
  function updateUser(picture) {
    const current = bridge.getAccess();
    const expired = bridge.getIdentityProblem();
    const rawName = profile?.display_name || current?.display_name;
    const name = expired ? t("portal.not.signed.in.11") : current?.role === "guest" && (!rawName || rawName === "游客") ? t("portal.guest.12") : rawName || t("portal.guest.12");
    const parts = name.trim().split(/\s+/);
    const initials = /^[A-Za-z]/.test(name) ? (parts.length > 1 ? parts[0][0] + parts.at(-1)[0] : name.slice(0, 2)).toUpperCase() : [...name].slice(0, 2).join("");
    avatars.display(expired ? null : current, initials || t("portal.g.13"), picture);
    $("userMenuButton").setAttribute("aria-label", t("portal.userMenu", { name }));
    $("menuDisplayName").textContent = name;
    $("menuRole").textContent = expired ? t("portal.session.expired.14") : current?.is_admin ? t('admin.identity') : current?.role === 'account' ? t(current.is_advanced_learner ? 'account.advancedLearner' : 'account.standardLearner') + ' · ' + t(current.is_student ? 'account.student' : 'account.nonStudent') : t("portal.guest.16");
    updateNavigation(activeSubject, freeStudyTab(currentRoute || undefined));
    void refreshHelpSummary();
    $('pauseInboxLink').hidden = !current?.is_admin;
    $('studentsLink').hidden = !current?.is_admin;
    $('learningDashboardLink').hidden = !canViewPersonalReport(current);
    $('personalProgressLink').hidden = !canViewPersonalReport(current);
    helpReporting?.refresh();
    $("menuAccountPurpose").hidden = current?.role !== "account" || current?.purpose !== "test";
    $("logoutButton").hidden = current?.role !== "account";
  }
  function showHelpSummary(result) {
    helpSummary = result;
    const count = result?.unread_count || 0;
    $('qaUnreadCount').hidden = !count;
    $('qaUnreadCount').textContent = count > 99 ? '99+' : String(count || '');
    $('qaNavLink').setAttribute('aria-label', count ? t('help.unreadCount', {count}) : t('help.pageTitle'));
  }
  async function refreshHelpSummary(force = false) {
    if (!canUseHelp()) { showHelpSummary(null); helpSummaryAt = 0; return; }
    if (helpSummaryBusy || document.hidden || (!force && Date.now() - helpSummaryAt < 15000)) return;
    const learner = bridge.getAccess()?.learner_id;
    helpSummaryBusy = true;
    try {
      const result = await bridge.request('help-center?summary=true');
      if (learner !== bridge.getAccess()?.learner_id || !canUseHelp()) return;
      const changed = helpSummary && result.activity_key !== helpSummary.activity_key;
      showHelpSummary(result); helpSummaryAt = Date.now();
      if (changed) helpFeedRefresh?.();
    } catch { /* Keep the last known count; the page exposes retry errors. */ }
    finally { helpSummaryBusy = false; }
  }
  function showMenu(show) {
    clearTimeout(menuTimer); $("userMenu").hidden = !show; $("userMenuButton").setAttribute("aria-expanded", String(show));
  }
  function delayHideMenu() { clearTimeout(menuTimer); menuTimer = setTimeout(() => { if (!$("userMenuHost").contains(document.activeElement)) showMenu(false); }, 100); }
  $("userMenuHost").addEventListener("mouseenter", () => showMenu(true));
  $("userMenuHost").addEventListener("mouseleave", delayHideMenu);
  $("userMenuHost").addEventListener("focusin", () => showMenu(true));
  $("userMenuHost").addEventListener("focusout", delayHideMenu);
  $("userMenuButton").addEventListener("click", () => showMenu(true));
  $("identityButton").addEventListener("click", () => showMenu(false));
  $("passwordSetupButton").addEventListener("click", () => showMenu(false));
  $("logoutButton").addEventListener("click", async () => { showMenu(false); await bridge.returnToGuest(); });
  $("supportButton").addEventListener("click", () => { showMenu(false); showFeedback(); });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("#userMenuHost")) showMenu(false);
    if (!event.target.closest(".portalTask, #focusToolbar") && expandedTask) collapseTasks();
  });
  document.addEventListener("keydown", (event) => { if (event.key === "Escape") { showMenu(false); hidePopovers(); collapseTasks(); } });

  async function basics(ticket, subjectId, isSiteHome) {
    const subjectRequest = subjects ? Promise.resolve({subjects, domains, dlc_mounts: dlcMounts}) : bridge.request("subjects");
    const profileRequest = (async () => {
      // The public site directory only needs verified access and the subjects
      // response. Settings and learning routes still load the full profile.
      if (isSiteHome || currentRoute.path === '/home') return profile;
      const next = profile || await bridge.request("profile");
      if (ticket !== sequence || next.timezone || currentRoute.path === '/dashboard') return next;
      try {
        return await bridge.request("profile", {method: "POST", body: {
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        }});
      } catch { return next; /* Settings can retry; display uses browser time. */ }
    })();
    // Bank workspaces own their directory. Course choices are loaded only on
    // course routes or by the shared picker, not on the bank's critical path.
    const needsCatalog = subjectId && currentRoute.path !== '/home' && !bankRoute(currentRoute);
    const catalogRequest = subjectRequest.then(result => {
      if (ticket !== sequence || !needsCatalog || subjectRestricted(result.subjects?.find(item => item.id === subjectId))) return null;
      return catalog && catalogSubject === subjectId ? catalog : scopedRequest("catalog", undefined, subjectId);
    });
    const [nextSubjects, nextProfile, nextCatalog] = await Promise.all([subjectRequest, profileRequest, catalogRequest]);
    if (ticket !== sequence) return;
    const subject = nextSubjects.subjects?.find(item => item.id === subjectId);
    if (!Array.isArray(nextSubjects.subjects) || (needsCatalog && !subjectRestricted(subject) && !Array.isArray(nextCatalog?.courses))) throw new Error(t("portal.the.course.catalog.is.temporarily.unavailable.17"));
    subjects = nextSubjects.subjects;
    if (Array.isArray(nextSubjects.domains) && nextSubjects.domains.length) domains = nextSubjects.domains;
    if (Array.isArray(nextSubjects.dlc_mounts) && nextSubjects.dlc_mounts.length) dlcMounts = nextSubjects.dlc_mounts;
    profile = nextProfile;
    if (needsCatalog) { catalog = nextCatalog; catalogSubject = subjectId; }
    else if (catalogSubject !== subjectId) { catalog = null; catalogSubject = null; }
    const workspaceCourse = courseWorkspaceId(currentRoute);
    const readerCourse = taskCourse(currentRoute);
    selectedCourse = workspaceCourse || readerCourse || catalog?.selected_course_id || null;
    selectedRoot = workspaceCourse || readerCourse ? (currentRoute.topicOrigin?.root ?? currentRoute.params.get('root')) : savedCourseRoot(selectedCourse, subjectId);
    if (!catalog?.courses.find(c => c.id === selectedCourse)?.outline?.some(u => u.id === selectedRoot)) selectedRoot = null;
    updateUser();
  }
  function subjectRestricted(subject) {
    return Boolean(subject && bridge.getAccess()?.role !== 'account' && subject.requires_account);
  }
  function restrictedNotice(subject, home = false) {
    const notice = node('section', 'subjectAccessNotice'); notice.setAttribute('role', 'status');
    notice.append(node('p', '', t('该功能需注册账号才能使用')),
      control(t('account.login'), 'primaryButton', () => bridge.openIdentity()));
    if (!home) notice.append(link(getLanguage() === 'en' ? 'All subjects' : '返回所有学科', '#/', 'textButton'));
    if (home) { root.querySelector('.subjectAccessNotice')?.remove(); root.querySelector('.subjectHomeHeading')?.append(notice); }
    else { document.title = pageTitle(subjectLabel(subject)); root.replaceChildren(node('h1', 'portalPageTitle', subjectLabel(subject)), notice); }
  }
  async function dashboard(id, cursor = null, rootId = id === selectedCourse ? selectedRoot : null, options) {
    const data = await call(`dashboard?${query({ course_id: id, cursor, limit: 25, root_id: rootId })}`, options);
    if (!data.course || !Array.isArray(data.tasks) || !Array.isArray(data.history)) throw new Error(t("portal.course.learning.records.are.temporarily.unavailable.18"));
    return data;
  }
  function mergeDashboard(id, data, append = false) {
    const previous = dashboards.get(id);
    const sameHistory = Boolean(data.course.root_id === previous?.course.root_id && data.history_revision && data.history_revision === previous?.history_revision);
    const all = append ? [...(previous?.history || []), ...data.history] : sameHistory ? [...data.history, ...(previous?.history || [])] : data.history;
    const historyRows = [...new Map(all.map((task) => [task.id, task])).values()]
      .sort((a, b) => Date.parse(b.completed_at || 0) - Date.parse(a.completed_at || 0));
    const merged = { ...data, history: historyRows };
    if (!append && sameHistory && previous?.history?.length > data.history.length && previous.history_cursor !== undefined) {
      merged.history_cursor = previous.history_cursor; merged.has_more = previous.has_more;
    }
    dashboards.set(id, merged); return merged;
  }
  function releaseGuideAssets() { for (const url of guideObjectUrls) URL.revokeObjectURL(url); guideObjectUrls = []; }
  let stopProjectReader;
  function stopPageWork(keepTrainingFrame = false) {
    stopDashboardMap?.(); stopDashboardMap = null;
    displayedCourses = null;
    stopProjectReader?.(); stopProjectReader = null;
    pruneChatEditors(true);
    clearTimeout(refreshTimer); refreshTimer = null;
    clearTimeout(pageTimer);
    releaseGuideAssets();
    review.stop();
    atomic.stop();
    const retireTraining = training.stop(keepTrainingFrame);
    papers.stop();
    contextLibrary.stop();
    collectionsView.stop();
    stopClipLibrary?.(); stopClipLibrary = null;
    stopLuteBook?.(); stopLuteBook = null;
    stopReadingLibrary?.(); stopReadingLibrary = null;
    stopConstruction?.(); stopConstruction = null;
    hidePopovers();
    helpFeedRefresh = null;
    helpReadObserver?.disconnect();
    helpReadObserver = null;
    return retireTraining;
  }
  let retireTrainingFrame;
  async function route(event, resumeKey = null, startupError = null, redirectedNext = false) {
    news.leave();
    renderedLearningLocation = null;
    function forgetUnavailableLocation() {
      // A different window might have saved a newer location while this one loaded.
      try {
        if (localStorage.getItem(resumeKey) === resumedHash) localStorage.removeItem(resumeKey);
      } catch {}
      return navigate(currentPwa.home, true);
    }
    const resumedHash = location.hash;
    // A reader can replace the hash while selecting a question without firing
    // hashchange. Its actual departure URL is the authoritative location.
    const previousHash = currentHash && (event?.oldURL ? new URL(event.oldURL).hash : currentHash);
    if (previousHash) {
      scrolls.set(previousHash, window.scrollY);
      rememberWorkspaceLocation(previousHash, true);
    }
    const next = pendingFocusNext() || redirectedNext;
    currentRoute = parseRoute(currentRoute);
    const continuing = next && focusReaderRoute(currentRoute) && currentRoute.params.get('focus') === '1';
    if (!redirectedNext && retireTrainingFrame) {
      retireTrainingFrame();
      retireTrainingFrame = null;
    }
    if (continuing && !redirectedNext) beginQuestionToolTransition();
    if (!continuing) finishQuestionToolTransition();
    if (currentRoute.path === '/idea-setup') {
      currentRoute = {...parsePlatformRoute(ideaSetupHash), canonicalHash: ideaSetupHash};
    }
    if (/^\/help-requests(?:\/|$)/.test(currentRoute.path)) {
      currentRoute.path = currentRoute.path.replace('/help-requests', '/qa');
      currentRoute.subjectId = null;
      currentRoute.canonicalHash = '#' + currentRoute.path;
    }
    if (currentRoute.canonicalHash && currentRoute.canonicalHash !== location.hash) history.replaceState(null, "", currentRoute.canonicalHash);
    currentHash = routeKey();
    const entry = installEntry(currentRoute);
    installLink.href = entry.url.href;
    installLink.dataset.i18n = entry.label;
    installLink.textContent = t(entry.label);
    focusMode.start(currentRoute, continuing);
    let readerOpened = false, usesPortal = true;
    const ticket = ++sequence;
    const keepLesson = continuing && !$('appLayout').hidden;
    retireTrainingFrame = stopPageWork(continuing) || retireTrainingFrame;
    bridge.setReadingAppearance(null);
    if (!continuing) bridge.noteTopic();
    showMenu(false); collapseTasks();
    if (graphDialog.open) graphDialog.close();
    root.hidden = keepLesson || Boolean(retireTrainingFrame);
    bridge.leaveTopic({keepView: keepLesson});
    root.classList.toggle("reviewShell", currentRoute.path.startsWith("/review/"));
    if (bridge.getIdentityProblem()) {
      root.hidden = true;
      root.replaceChildren();
      bridge.endTopicTransition?.();
      finishQuestionToolTransition();
      retireTrainingFrame?.();
      retireTrainingFrame = null;
      return;
    }
    updateSubjectContext(subjects?.find(subject => subject.id === currentRoute.subjectId) || null);
    // Keep the existing view visible during navigation, but disable old actions.
    root.inert = true; root.setAttribute('aria-busy', 'true');
    if (!root.childElementCount) root.replaceChildren(loading());
    try {
      if (startupError) throw startupError;
      if (subjects) await bridge.refreshAccess();
      else if (!bridge.getAccess()) await bridge.ensureIdentity();
      if (ticket !== sequence) return;
      const remnoteTarget = remnoteTopicLink(resumedHash);
      if (remnoteTarget) {
        try {
          const {topic_id, subject_id} = await call(topicBindingPath(remnoteTarget.deviceId, remnoteTarget.topicId));
          if (ticket !== sequence) return;
          return navigate(subjectHref(subject_id, '/topic/' + encode(topic_id)), true);
        } catch (error) {
          if (ticket !== sequence) return;
          const message = node('p', 'notice', error.message);
          const action = node('button', 'textButton', getLanguage() === 'en' ? 'Switch account' : '切换账号');
          action.type = 'button';
          action.onclick = () => $('identityButton').click();
          root.replaceChildren(message, action);
          return;
        }
      }
      const { path, params, subjectId } = currentRoute;
      const isSiteHome = path === '/' && !subjectId;
      await basics(ticket, subjectId, isSiteHome);
      if (ticket !== sequence) return;
      if (!restorableHash(currentPwa, currentHash)) resetLearningLocation();
      const subject = subjects.find(item => item.id === subjectId);
      if (resumeKey && subjectId && (!subject || subjectRestricted(subject))) return forgetUnavailableLocation();
      if (subjectId && !subject) throw new Error(t("platform.unknownSubject"));
      updateSubjectContext(subject || null);
      if (subjectRestricted(subject)) { restrictedNotice(subject); return; }
      const courseEntry = topicCourseEntry(currentRoute);
      if (courseEntry) params.set('course_scope', courseEntry.course_id);
      if (isSiteHome) {
        document.title = "GraspMemoEdu";
        const activeView = params.get("view") === "collections" ? "collections" : "disciplines";
        const currentCollections = activeView === "collections" ? await loadCollections() : (collectionsData || DEFAULT_COLLECTIONS);
        if (ticket !== sequence) return;
        root.replaceChildren(renderSubjectHome(
          subjects.map(item => ({...item, available: subjectRestricted(item) ? false : item.available})),
          {domains, collectionsData: currentCollections, activeView, onRestricted: item => restrictedNotice(item, true)},
        ));
      } else if (path === '/glossary') {
        document.title = pageTitle(t('nav.glossary'));
        const data = await bridge.request('glossary', {fresh: true, timeout: 120000});
        if (ticket !== sequence) return;
        mountGlossaryPage(root, data.terms, params.get('term'),
          (url, options) => bridge.request(url, {...options, fresh: true}), () => ticket === sequence);
      } else if (currentRoute.collectionId) {
        await collectionsView.open(currentRoute.collectionId, {
          filterSubjectId: params.get('subject') || 'all',
          titleSetter: label => { document.title = `${label} · GraspMemoEdu`; },
        });
      } else if (freeStudySection(currentRoute)) {
        await renderFreeStudySection(path, ticket);
      } else if (subject && path === '/home') {
        document.title = pageTitle(t('subject.home'));
        root.replaceChildren(renderSubjectLanding(subject, {
          reading: hasSubjectNavDlc(subject, 'reading', dlcMounts),
          canUseHelp: canUseHelp(), workspaceLocations,
          learner: bridge.getAccess()?.learner_id,
          search: (body, signal) => scopedRequest('subject-search', {method: 'POST', body, signal}, subjectId),
          current: () => ticket === sequence,
        }));
      } else if (subjectId && path === '/project-reader') {
        const guide = await bridge.request('clipper/project-reader', {fresh:true});
        if (ticket !== sequence) return;
        document.title = pageTitle(guide.title);
        stopProjectReader = mountProjectReader(root, guide, bridge.request);
      } else if (path === "/learn") {
        // Compatibility only: the selected course now owns its task page.
        let viewedCourse = selectedCourse;
        if (params.get("taskId")) {
          const result = await call(`tasks/${encode(params.get("taskId"))}/answers`);
          if (ticket !== sequence) return;
          viewedCourse = result.task?.course_id;
          answerCache.set(answerKey(params.get("taskId"), viewedCourse), result);
        }
        const nextParams = new URLSearchParams(params);
        if (!nextParams.has('root') && viewedCourse === selectedCourse && selectedRoot) nextParams.set('root', selectedRoot);
        return navigate(catalogPath('courses', viewedCourse) + (nextParams.size ? '?' + nextParams : ''), true);
      } else if (courseWorkspaceId(currentRoute)) {
        document.title = pageTitle(t('nav.courses'));
        const data = await dashboard(selectedCourse);
        if (ticket !== sequence) return;
        renderCourseWorkspace(mergeDashboard(selectedCourse, data), params.get('taskId'), ticket);
      } else if (path === "/courses") {
        document.title = pageTitle(t("nav.courses")); await renderCourses();
      } else if (path === '/reading') {
        document.title = pageTitle(t('nav.reading'));
        const bookId = params.get('lute_book');
        const constructionId = params.get('construction');
        if (subjectId && bookId) {
          if (bridge.getAccess()?.role === 'account') {
            await renderLuteBook(ticket, bookId, params.get('page') || '1', subjectId);
          } else restrictedNotice(subject);
        } else if (subjectId && constructionId) {
          if (bridge.getAccess()?.role === 'account') {
            await renderConstruction(ticket, subjectId, constructionId, params.get('paragraph'));
          } else restrictedNotice(subject);
        } else if (params.get('progressive') === '1') {
          await progressive.show(root, params, () => ticket === sequence);
          if (ticket === sequence && root.querySelector('.progressiveContent') && params.get('topic')) {
            bridge.noteTopic(params.get('topic'), subjectId, taskCourse(currentRoute));
          }
        } else {
          await contextLibrary.show(params.get('topic'), params.get('material'));
          if (ticket === sequence && progressive.enabled() && !params.has('material')) {
            root.querySelector('.contextLibrary h1')?.after(progressive.entry());
          }
          if (ticket === sequence && subjectId && !params.has('material') && !params.has('topic')
              && bridge.getAccess()?.role === 'account') {
            void renderConstruction(ticket, subjectId);
          }
        }
      } else if (path === '/banks' || path.startsWith('/banks/')) {
        document.title = pageTitle(t('training.banks'));
        if ((params.has('course') || params.get('bank_review') === '1') &&
            (params.get('review') === '1' || params.get('card') === '1') && extremeFocusSetting()) {
          focusMode.configureExtreme(false);
        }
        usesPortal = !await training.open(path, params, null, continuing);
      } else if (path === '/reviews' || path.startsWith('/reviews/')) {
        document.title = pageTitle(t('paper.title'));
        if (path === '/reviews') await papers.inbox(bridge.getAccess()?.is_admin && params.get('materials') === '1');
        else await papers.open(decodeURIComponent(path.slice('/reviews/'.length)));
      } else if (path === "/guide") {
        document.title = pageTitle(t("nav.guide")); await renderGuide(ticket);
      } else if (path === "/help") {
        document.title = pageTitle(t("nav.help")); renderHelp();
      } else if (path === '/qa') {
        const feedbackKind = ideaFeedbackKind(params);
        if (feedbackKind) return navigate(ideaFeedbackHash(feedbackKind), true);
        document.title = pageTitle(t('help.pageTitle'));
        await renderHelpInbox(ticket);
      } else if (/^\/qa\/[^/]+$/.test(path)) {
        document.title = pageTitle(t('help.openContent'));
        await renderHelpContent(ticket, decodeURIComponent(path.split('/')[2]));
      } else if (path === '/admin/pauses') {
        document.title = pageTitle(t('pause.inbox'));
        await renderPauseInbox(ticket);
      } else if (path === '/admin/students') {
        document.title = pageTitle(t('students.title'));
        await renderStudents(ticket, params.get('learner'));
      } else if (path === '/dashboard') {
        document.title = pageTitle(t('dashboard.title'));
        await renderLearningDashboard(ticket);
      } else if (path === '/progress') {
        document.title = pageTitle(t('students.personalTitle'));
        await renderStudents(ticket, bridge.getAccess()?.learner_id, true);
      } else if (path === '/settings/data') {
        document.title = pageTitle(getLanguage() === 'en' ? 'Data' : '数据');
        const access = bridge.getAccess(), origin = bridge.getApiOrigin();
        const {localDataSettings} = await import('./local-data-settings.js?v=3d9c716ff6acc397');
        if (ticket === sequence) root.replaceChildren(localDataSettings({node, link, access, origin,
          active: () => ticket === sequence && bridge.getAccess()?.learner_id === access?.learner_id && bridge.getApiOrigin() === origin}));
      } else if (path === '/settings/reading-sync') {
        document.title = pageTitle(getLanguage() === 'en' ? 'Obsidian reading sync' : 'Obsidian 阅读同步');
        const access = bridge.getAccess();
        if (access?.role !== 'account') {
          const signIn = node('button', 'primaryButton', getLanguage() === 'en' ? 'Sign in' : '登录');
          signIn.onclick = () => $('identityButton').click();
          root.replaceChildren(node('p', 'notice', getLanguage() === 'en'
            ? 'Sign in to the account for your personal reading documents.' : '请登录用于保存个人阅读文稿的账号。'), signIn);
        } else {
          const {readingSyncSettings} = await import('./reading-sync-settings.js?v=3d9c716ff6acc397');
          if (ticket === sequence) root.replaceChildren(readingSyncSettings({node, link, access,
            challenge:params.get('desktop'), request:call, active:() => ticket === sequence}));
        }
      } else if (path === "/settings/knowledge-clipper" && params.has('desktop') && bridge.getAccess()?.role !== "account") {
        const signIn = node('button', 'primaryButton', getLanguage() === 'en' ? 'Sign in' : '登录');
        signIn.type = 'button';
        signIn.onclick = () => $('identityButton').click();
        root.replaceChildren(node('p', 'notice', getLanguage() === 'en' ?
          'Sign in to choose which account receives your desktop clips.' : '请登录要接收桌面剪藏的账号。'), signIn);
      } else if (path === "/settings/knowledge-clipper" && bridge.getAccess()?.role === "account") {
        const {clipperSettings} = await import('./clipper-settings.js?v=3d9c716ff6acc397');
        document.title = pageTitle(getLanguage() === 'en' ? 'Knowledge Clipper' : '零碎知识简藏');
        const access = bridge.getAccess();
        const page = await clipperSettings({request:call,node,owner:access.learner_id,
          accountName:access.display_name,desktop:params.get('desktop'),desktopScope:params.get('scope'),current:()=>ticket===sequence});
        if (page && ticket===sequence) root.replaceChildren(page);
      } else if (path === "/settings/page-style") {
        document.title = pageTitle(t("pageStyle.title")); renderPageStyle();
      } else if (path === "/settings") {
        document.title = pageTitle(t("nav.settings")); await renderSettings();
      } else if (/^\/courses\/[^/]+\/progress$/.test(path)) {
        const id = decodeURIComponent(path.split("/")[2]);
        const data = await dashboard(id, null, params.get('root'));
        if (ticket !== sequence) return;
        dashboards.set(id, data); renderCourseProgress(data, params);
      } else if (/^\/topic\/[^/]+\/content$/.test(path)) {
        const topicId = decodeURIComponent(path.split('/')[2]);
        await renderAllContent(ticket, topicId, params);
        if (ticket === sequence && root.querySelector('.materialBrowser')) bridge.noteTopic(topicId, subjectId, taskCourse(currentRoute));
      } else if (courseEntry && params.get('study') !== '1' &&
          !['evidence_card', 'node', 'bank', 'question', 'step', 'session'].some(key => params.has(key))) {
        await renderCourseEntry(courseEntry, ticket);
      } else if (/^\/topic\/[^/]+$/.test(path)) {
        const topicId = decodeURIComponent(path.split('/')[2]);
        let state = await openLessonState(topicId);
        if (ticket !== sequence) return;
        let practiceError = '';
        const requestedCard = params.get('evidence_card');
        if (requestedCard) {
          if (state.evidence_practice?.card_id !== requestedCard) {
            try {
              state = await call(`choose?topic_id=${encode(topicId)}`, {method: 'POST', body: {
                request_id: crypto.randomUUID(), expected_revision: state.revision, attempt_id: state.attempt_id,
                step_id: state.active_step_id, choice: 'evidence:' + requestedCard,
              }});
            } catch (error) { practiceError = translateMessage(error.message); }
            if (ticket !== sequence) return;
          }
          // A refresh resumes the server's current step, including a completed or cancelled check.
          const clean = new URLSearchParams(params);
          clean.delete('evidence_card');
          history.replaceState(history.state, '', subjectHref(subjectId, path) + (clean.size ? '?' + clean : ''));
        }
        if (state.training_target) {
          const target = state.training_target;
          const search = query({question: target.question_id, introduction: target.question_id ? null : target.introduction_id,
            root: params.get('bank') === target.bank_id ? params.get('root') : null});
          const destination = focusMode.readerHref(`/banks/${encode(target.bank_id)}/${encode(target.group_id)}?${search}`);
          if (resumeKey && !restorableHash(currentPwa, destination)) return forgetUnavailableLocation();
          if (continuing) {
            history.replaceState(null, '', localHref(destination));
            return route(undefined, null, null, true);
          }
          navigate(destination);
          return;
        }
        if (extremeFocusSetting() && !state.read_only && !requestedCard && !params.has('cloze_page') && !params.has('node')) {
          focusMode.configureExtreme(!state.completed_at && state.status !== 'completed');
        }
        bridge.noteTopic(topicId, subjectId, taskCourse(currentRoute));
        if (state.training_mode === 'atomic_retrieval') await atomic.open(topicId, 'learn', state, params.get('cloze_page'));
        else { usesPortal = false; root.hidden = true; await bridge.openTopic(topicId, subjectId, state, {
          keepView: keepLesson, courseId: taskCourse(currentRoute)}); }
        if (practiceError && ticket === sequence) {
          const notice = node('p', 'fieldError', practiceError);
          notice.setAttribute('role', 'alert');
          (root.hidden ? $('stepCard') : root).prepend(notice);
        }
      } else if (/^\/review\/[^/]+\/[^/]+$/.test(path)) {
        if (extremeFocusSetting() && !params.has('card')) focusMode.configureExtreme(false);
        if (path.split('/')[3] === 'atomic') {
          const topicId = decodeURIComponent(path.split('/')[2]);
          const card = params.get('card');
          if (card) return navigate('/topic/' + encode(topicId) + '/content?block=' + encode('question:' + card), true);
          await atomic.open(topicId, 'review');
        }
        else await review.open(decodeURIComponent(path.split("/")[2]), decodeURIComponent(path.split("/")[3]), params.get("session"), Boolean(resumeKey), continuing);
      } else root.replaceChildren(errorBox(t("portal.this.page.does.not.exist.24"), () => navigate("/"), t("portal.page.not.found.25")));
      if (ticket !== sequence) return;
      readerOpened = focusReaderRoute(currentRoute);
      currentHash = routeKey(); currentRoute = parseRoute();
      news.enter();
      const learningKey = learningLocationKey();
      if (learningKey && restorableHash(currentPwa, currentHash)) {
        renderedLearningLocation = {key: learningKey, path: currentHash.split('?')[0]};
        saveLearningLocation();
      }
      rememberWorkspaceLocation(currentHash);
      updateSubjectContext(subject || null);
      const target = params.get("unitId") || params.get("topicId");
      requestAnimationFrame(() => {
        if (ticket !== sequence) return;
        if (readerOpened && params.get('focus') === '1' && previousHash !== currentHash) {
          focusLearningPage(document, true);
        }
        const feedbackKind = ideaFeedbackKind(params);
        const guideSection = path === '/guide' && subjectId === 'cs' && params.get('section') === ideaSetupSection
          && $(feedbackKind ? ideaFeedbackId(feedbackKind) : ideaSetupSection);
        const destinationBlock = root.querySelector('.materialBlock.targetBlock') || root.querySelector('.helpContentBlock, [data-import-destination]');
        if (guideSection) { guideSection.focus({preventScroll: true}); guideSection.scrollIntoView({block: 'center'}); }
        else if (path === '/dashboard' && params.get('view') === 'map' && root.querySelector('.dashMap')) {
          root.querySelector('.dashMap').scrollIntoView({block: 'start'});
        }
        else if (destinationBlock) { destinationBlock.focus({preventScroll: true}); destinationBlock.scrollIntoView({block: 'start'}); }
        else if (params.has('groupId') && !scrolls.has(currentHash)) {
          const card = root.querySelector(`[data-task-id="${CSS.escape(params.get('groupId'))}"]`);
          for (let parent = card?.parentElement; parent && parent !== root; parent = parent.parentElement) {
            if (parent.tagName === 'DETAILS') parent.open = true;
          }
          card?.scrollIntoView({block: 'center'});
          card?.querySelector('.taskToggle')?.focus({preventScroll: true});
        }
        else if (target) root.querySelector(`[data-progress-id="${CSS.escape(target)}"]`)?.scrollIntoView({ block: "start" });
        else if (!root.querySelector('[data-reader-anchor]')) window.scrollTo(0, scrolls.get(currentHash) || 0);
        const sidebar = $('traininghistoryPanel') || $('historyPanel');
        if (sidebar && !bankReview(currentRoute)) sidebar.scrollTop = workspaceLocations.sidebarScroll(currentHash);
      });
    } catch (error) {
      if (ticket !== sequence) return;
      if (bridge.getIdentityProblem()) { root.hidden = true; root.replaceChildren(); return; }
      if (error.code === 'subject_course_mismatch' && currentRoute.subjectId) {
        const target = new URLSearchParams();
        const course = taskCourse(currentRoute);
        const topic = currentRoute.path.match(/^\/(?:topic|review)\/([^/]+)/);
        if (course) target.set('resolve_course', course);
        if (topic) target.set('resolve_topic', decodeURIComponent(topic[1]));
        if (target.size) {
          const resolved = await bridge.request('subjects?' + target).catch(() => null);
          if (ticket !== sequence) return;
          if (resolved?.subject_id && resolved.subject_id !== currentRoute.subjectId) {
            const query = currentRoute.params.toString();
            return navigate(subjectHref(resolved.subject_id, currentRoute.path) + (query ? '?' + query : ''), true);
          }
        }
      }
      if (resumeKey && ([403, 404, 410].includes(error.status) || error instanceof URIError)) return forgetUnavailableLocation();
      const restricted = subjects?.find(item => item.id === currentRoute.subjectId);
      if (subjectRestricted(restricted)) {
        restrictedNotice(restricted); return;
      }
      const forbidden = error.status === 403 && ["feature_forbidden", "topic_forbidden", "course_forbidden"].includes(error.code);
      usesPortal = true;
      root.hidden = false; root.replaceChildren(errorBox(translateMessage(error.message), forbidden ? () => navigate("/courses") : () => location.reload(), forbidden ? t("portal.content.unavailable.26") : t("portal.service.unavailable.27")));
    } finally {
      if (ticket === sequence) {
        root.inert = false;
        root.removeAttribute('aria-busy');
        if (continuing) {
          root.hidden = !usesPortal || Boolean(bridge.getIdentityProblem());
          bridge.endTopicTransition?.();
          finishQuestionToolTransition();
          retireTrainingFrame?.();
          retireTrainingFrame = null;
          bridge.noteTopic();
        }
        bridge.refreshReadingAppearance();
        const reader = freeReadingFocusRoute(currentRoute) && Boolean(root.querySelector('.readerView'));
        focusMode.show(readerOpened || reader, reader);
      }
    }
  }

  let displayedCourses = null, directoryFlight = null;
  async function refreshCourses(ticket) {
    if (root.inert || busyCourse || directoryFlight === ticket || !currentRoute) return;
    const workspace = freeStudySection(currentRoute) === 'courses';
    if (!workspace && currentRoute.path !== '/courses') return;
    directoryFlight = ticket;
    try {
      const subject = currentRoute.subjectId;
      const fresh = workspace ? await freeStudy.entries('courses') : await scopedRequest('catalog', undefined, subject);
      if (ticket !== sequence || busyCourse || root.inert || document.hidden) return;
      const entries = workspace ? fresh : fresh.courses;
      if (!Array.isArray(entries)) return;
      if (!workspace) {
        catalog = fresh;
        catalogSubject = subject;
      }
      if (JSON.stringify(entries) === JSON.stringify(displayedCourses)) return;
      if (workspace) await renderCourses(entries);
      else await route();
    } catch { /* Keep the visible directory until the next successful read. */ }
    finally { if (directoryFlight === ticket) directoryFlight = null; }
  }

  async function renderCourses(workspaceEntries = null) {
    const ticket = sequence;
    const courses = workspaceEntries || catalog.courses;
    displayedCourses = courses;
    function courseCard(course, rootId = course.root_id || null) {
      const card = catalogCard(course);
      card.dataset.courseId = course.id;
      if (course.available !== false) bindProcessingTarget(card.querySelector('h2'),
        {kind:'course', id:course.id, root:rootId}, course.title);
      const courseHref = (path) => workspaceEntries ? sourceHref(course.subject_id, path, 'courses') : localHref(path);
      const learn = control(t("portal.learn.31"), "primaryButton courseLearn", async () => {
        if (busyCourse) return;
        const ticket = sequence, subjectId = currentRoute.subjectId;
        const target = courseHref(catalogPath('courses', course.id, rootId));
        card.querySelector('.fieldError')?.remove();
        // Reserve the tab within the click gesture, before the selection request.
        const tab = window.open('', '_blank');
        if (!tab) {
          card.append(node('p', 'fieldError', t('portal.courseTabBlocked')));
          return;
        }
        tab.opener = null;
        const destination = new URL(target, location.href);
        if (workspaceEntries) {
          tab.location.replace(destination);
          return;
        }
        const buttons = root.querySelectorAll('.courseLearn');
        for (const item of buttons) item.disabled = true;
        learn.textContent = t('portal.selecting.32');
        try {
          await saveCourseSelection(course.id, subjectId, rootId);
          if (ticket !== sequence) {
            tab.close();
            return;
          }
          selectedCourse = course.id;
          catalog.selected_course_id = course.id;
          scrolls.delete(target);
          if (!tab.closed) tab.location.replace(destination);
        } catch (error) {
          tab.close();
          if (ticket === sequence) card.append(node('p', 'fieldError', translateMessage(error.message)));
        } finally {
          learn.textContent = t('portal.learn.31');
          for (const item of buttons) item.disabled = item.dataset.available === 'false';
        }
      });
      if (course.available !== false) bindProcessingTarget(learn, {kind:'course', id:course.id, root:rootId}, course.title);
      learn.dataset.available = String(course.available !== false); learn.disabled = course.available === false;
      const tools = node('div', 'courseTools');
      const progress = link(t('platform.courseProgress'), courseHref(`/courses/${encode(course.id)}/progress${rootId ? '?root=' + encode(rootId) : ''}`), 'textButton courseProgressLink');
      const graph = control(t('portal.knowledge.map.93'), 'textButton courseGraphButton', async () => {
        if (graph.disabled) return;
        const ticket = sequence, learner = bridge.getAccess()?.learner_id;
        graph.disabled = true; graph.setAttribute('aria-busy', 'true');
        card.querySelector('.courseGraphStatus')?.remove();
        try {
          const data = workspaceEntries
            ? await scopedRequest('dashboard?' + query({course_id: course.id, root_id: rootId, limit: 25}), undefined, course.subject_id)
            : await dashboard(course.id, null, rootId);
          if (ticket !== sequence || learner !== bridge.getAccess()?.learner_id || !graph.isConnected) return;
          openGraph(data, workspaceEntries ? course.subject_id : null);
        } catch (error) {
          if (ticket !== sequence || learner !== bridge.getAccess()?.learner_id || !graph.isConnected) return;
          const failure = node('p', 'courseGraphStatus fieldError', translateMessage(error.message));
          failure.setAttribute('role', 'status'); tools.after(failure);
        } finally { graph.disabled = course.available === false; graph.removeAttribute('aria-busy'); }
      });
      if (course.available === false) {
        progress.removeAttribute('href'); progress.setAttribute('aria-disabled', 'true'); progress.tabIndex = -1;
        progress.title = t('portal.no.learning.content.is.currently.available.33');
        graph.disabled = true; graph.title = progress.title;
      }
      tools.append(progress, graph); card.append(tools);
      card.append(learn); if (!course.available) card.append(node("p", "courseAvailability", t("portal.no.learning.content.is.currently.available.33")));
      return card;
    }
    const {heading, grid} = catalogView({title: t('portal.courses.28'), entries: courses,
      renderEntry: courseCard, expanded: expandedUnits, keyPrefix: `select:course:${currentRoute.subjectId}`,
      empty: () => {
        const box = emptyCatalog(workspaceEntries, 'platform.emptySubject');
        if (!workspaceEntries) box.append(link(t('platform.subjectGuide'), '/guide', 'secondaryButton'));
        return box;
      }});
    root.replaceChildren(heading, grid);
    if (workspaceEntries) return;
    if (courses.length && bridge.getAccess()?.role === 'account' && !courses.some(course => course.available)) root.insertBefore(emptyBox(t('portal.no.courses.are.enabled.for.your.account.please.contact.your.admin.29')), grid);
    // Graph-only courses are supplementary; their request must not keep the
    // already rendered course choices inert or delay navigation into a lesson.
    void renderGraphLibrary(ticket);
    await mountCourseReadings(ticket, currentRoute.subjectId, grid);
  }

  async function mountCourseReadings(ticket, subjectId, before = null) {
    if (!subjectId || bridge.getAccess()?.role !== 'account') return;
    const isCurrent = () => ticket === sequence;
    const {mountLuteBookLibrary} = await import('./lute-book.js?v=3d9c716ff6acc397');
    if (!isCurrent()) return;
    const books = node('section', 'clipperLibrary');
    root.insertBefore(books, before);
    stopLuteBook = mountLuteBookLibrary({root: books, request: bridge.request, node, link, control, isCurrent,
      subjectId, readingPath: subjectHref(subjectId, '/reading')});
  }

  async function renderLuteBook(ticket, id, page, subjectId = null) {
    const isCurrent = () => ticket === sequence;
    const {mountLuteBookReader} = await import('./lute-book.js?v=3d9c716ff6acc397');
    if (!isCurrent()) return;
    const paths = subjectId ? {
      readingPath: subjectHref(subjectId, '/reading'), backPath: subjectHref(subjectId, '/courses'),
    } : {};
    const {stop, ready} = mountLuteBookReader({root, request: bridge.request, node, link, control, loading,
      isCurrent, id, page, subjectId, ...paths, vocabulary: bridge.vocabulary, readerHref: focusMode.readerHref,
      onReady: () => focusMode.readingReady(currentRoute)});
    stopLuteBook = stop;
    await ready;
  }

  async function renderConstruction(ticket, subjectId, id = null, paragraph = null) {
    const isCurrent = () => ticket === sequence;
    const {mountConstructionReading} = await import('./construction-reading.js?v=3d9c716ff6acc397');
    if (!isCurrent()) return;
    const access = bridge.getAccess();
    const {stop, ready} = mountConstructionReading({root, id, paragraph,
      vocabulary: bridge.vocabulary,
      readingPath: subjectHref(subjectId, '/reading'), readerHref: focusMode.readerHref,
      request: (path, options) => scopedRequest(path, options, subjectId),
      isCurrent, learner: access?.learner_id, canPractice: access?.features?.includes('submit_answer'),
      onReady: title => {
        document.title = pageTitle(title);
        focusMode.readingReady(currentRoute);
      },
      progressChanged: () => { dashboards.clear(); answerCache.clear(); focusMode.invalidateNext(); }});
    stopConstruction = stop;
    await ready;
  }

  async function renderGraphLibrary(ticket) {
    try {
      const result = await call('graphs');
      if (ticket !== sequence) return;
      const separate = result.graphs.filter(graph => !catalog.courses.some(course => course.id === graph.course_id && course.available));
      if (!separate.length) return;
      const section = node('section', 'graphLibrary');
      section.append(node('h2', '', t('portal.knowledge.map.93')));
      for (const graph of separate) {
        const card = node('article', 'courseChoice');
        card.append(node('h3', '', graph.title), control(t('portal.view.knowledge.map.91'), 'textButton', () => openGraph({course: {id: graph.course_id, title: graph.title}})));
        section.append(card);
      }
      root.append(section);
    } catch (error) {
      if (ticket === sequence) root.append(errorBox(error.message, () => route()));
    }
  }

  function hidePopovers() { clearTimeout(popoverTimer); for (const item of document.querySelectorAll(".coursePopover")) item.hidden = true; }
  function holdPopover() { clearTimeout(popoverTimer); }
  function delayPopover() { clearTimeout(popoverTimer); popoverTimer = setTimeout(hidePopovers, 100); }
  function showPopover(item) { hidePopovers(); item.hidden = false; }
  function infoRow(label, value) { const row = node("div", "portalInfoRow"); row.append(node("span", "", label), node("span", "", value)); return row; }
  function unitBar(unit, maxTopics, mode) {
    const bar = node("div", "unitProgress");
    const count = Math.max(0, Number(unit.topic_count) || 0);
    bar.style.width = `${maxTopics ? Math.max(0, Math.min(100, count / maxTopics * 100)) : 0}%`;
    bar.setAttribute("aria-label", `${unit.title} · ${percentLabel(unit.progress, mode)}`);
    if (mode === 'mastery') {
      const fill = node('span', 'completed'); fill.style.width = `${percent(unit.progress) ?? 0}%`;
      bar.append(fill); return bar;
    }
    for (const status of ["completed", "in_progress", "paused", "not_started"]) {
      const part = node("span", status); part.style.width = `${count ? Math.max(0, Number(unit.status_counts?.[status]) || 0) / count * 100 : 0}%`;
      bar.append(part);
    }
    return bar;
  }
  function progressHref(course, field, value) {
    const params = new URLSearchParams({[field]: value});
    if (course.root_id) params.set('root', course.root_id);
    return `#/courses/${encode(course.id)}/progress?${params}`;
  }

  function courseSyllabus(data) {
    const {course, units, topics} = data;
    const key = JSON.stringify(['syllabus', currentRoute.subjectId, course.id, course.root_id]);
    const drawer = createOutlineGroup(t('portal.syllabus'), {expanded: expandedUnits, key, className: 'courseSyllabus'});
    const strip = node('div', 'syllabusProgress');
    const groups = new Map();
    const planned = data.planned_outline;
    const nested = planned?.units ||
      (data.course_hierarchy_enabled && allowed('course_hierarchy') ? data.outline_hierarchy || [] : []);
    const byUnit = new Map(units.map(unit => [unit.id, unit]));
    // A selected root can have direct topics even when the hierarchy omits it.
    const order = new Map(nested.map(unit => [unit.id, unit]));
    for (const unit of units) {
      if (!order.has(unit.id)) order.set(unit.id, unit);
      const segment = link('', progressHref(course, 'unitId', unit.id), 'syllabusSegment');
      const label = unit.title + ' · ' + percentLabel(unit.progress, course.progress_mode);
      segment.dataset.hint = label;
      segment.setAttribute('aria-label', label);
      segment.style.setProperty('--completed', (percent(unit.progress) ?? 0) + '%');
      strip.append(segment);
    }
    // Defer the potentially long list of topics until the drawer is first opened.
    function populate() {
      if (!drawer.group.open || drawer.body.childElementCount) return;
      const members = new Map(topics.map(topic => [topic.id, topic]));
      for (const unit of order.values()) {
        const chapter = byUnit.get(unit.id);
        const branch = createOutlineGroup(unit.title, {expanded: expandedUnits, key: key + ':' + unit.id,
          open: order.size === 1 || (!chapter && (!planned || !unit.parent_id)), className: 'syllabusChapter'});
        groups.set(unit.id, branch);
        if (chapter) branch.summary.append(node('span', 'syllabusPercent', percentLabel(chapter.progress, course.progress_mode)));
        for (const id of (planned ? unit.topic_ids : chapter?.topic_ids) || []) {
          const pending = planned?.pending?.[id];
          if (pending) {
            const row = node('div', 'syllabusTopic');
            const indicator = node('span', 'syllabusStatus');
            indicator.setAttribute('aria-hidden', 'true');
            row.append(indicator, node('span', '', pending), node('small', '', t('graph.pending')));
            branch.body.append(row);
            continue;
          }
          const topic = members.get(id);
          if (!topic) continue;
          const row = link('', progressHref(course, 'topicId', id), 'syllabusTopic');
          const status = topic.dependency_ready === false && topic.status !== 'completed'
            ? t('portal.prerequisitesRequired') : statusNames[topic.status];
          const indicator = node('span', 'syllabusStatus');
          indicator.setAttribute('aria-hidden', 'true');
          if (topic.status === 'completed')
            indicator.innerHTML = '<svg width="18" height="18" viewBox="0 0 140 140" fill="currentColor"><path d="M70 0a70 70 0 1070 70A70.08 70.08 0 0070 0zm36 59L66.24 98.74a10 10 0 01-14.15 0L34 80.68a10.013 10.013 0 0114.18-14.14l11 11 32.64-32.67A10.01 10.01 0 01106 59z"/></svg>';
          else if (topic.status === 'in_progress')
            indicator.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="3.375" cy="12.023" r="2.625"/><circle cx="20.625" cy="12.023" r="2.625"/><circle cx="12" cy="12.023" r="2.625"/></svg>';
          row.append(indicator, node('span', '', topic.title), node('small', '',
            [status, percentLabel(topic.progress, course.progress_mode)].filter(Boolean).join(' · ')));
          branch.body.append(row);
        }
      }
      for (const unit of order.values())
        (groups.get(unit.parent_id) || drawer).body.append(groups.get(unit.id).group);
    }
    drawer.group.addEventListener('toggle', populate);
    populate();
    return [strip, drawer.group];
  }

  function unitList(data) {
    const list = node("div", "unitList"), max = Math.max(0, ...(data.units || []).map((unit) => Number(unit.topic_count) || 0));
    (data.units || []).forEach((unit, index) => {
      const row = node("div", "unitRow");
      row.append(link(t("portal.unitList", { index: (index + 1).toLocaleString(locale()), title: unit.title, count: Number(unit.topic_count).toLocaleString(locale()) }), progressHref(data.course, 'unitId', unit.id)), unitBar(unit, max, data.course.progress_mode)); list.append(row);
    });
    if (!list.childElementCount) list.append(node("p", "", t("portal.course.units.are.not.available.yet.34")));
    return list;
  }
  async function renderFreeStudySection(path, ticket) {
    const section = freeStudySection(currentRoute);
    const account = bridge.getAccess()?.role === 'account';
    const archive = path === '/free-study/cards';
    const titles = {courses: 'nav.courses', banks: 'training.banks', reading: 'nav.reading', reviews: 'paper.title',
      guide: 'nav.guide', code: 'code.library'};
    document.title = t(archive ? 'freeStudy.allCards' : titles[section]) + ' · ' + t('freeStudy.title') + ' · GraspMemoEdu';
    const isCurrent = () => ticket === sequence;
    if (section === 'code') {
      root.replaceChildren(node('h1', 'portalPageTitle', t(titles.code)));
      if (!account) {
        root.append(node('p', 'inputHint', t('code.librarySignIn')),
          control(t('account.login'), 'secondaryButton', () => bridge.openIdentity()));
        return;
      }
      const notebook = currentRoute.params.get('notebook');
      const tabs = node('nav', 'codeLibraryTabs');
      tabs.setAttribute('aria-label', t('code.workspaces'));
      const saved = link(t('code.saved'), '#/free-study/code', '');
      const books = link(t('code.notebooks'), '#/free-study/code?notebook=library', '');
      (notebook ? books : saved).setAttribute('aria-current', 'page');
      tabs.append(saved, books);
      const library = node('section', 'codeLibraryPage');
      root.append(tabs, library);
      if (notebook) {
        const {mountNotebooks} = await import('./notebooks.js?v=3d9c716ff6acc397');
        if (isCurrent()) return mountNotebooks({root: notebook === 'library' ? library : root,
          request: bridge.request, isCurrent, id: notebook});
        return;
      }
      return mountCodeLibrary({root: library, request: bridge.request, node, control, link, isCurrent});
    }
    if (section === 'courses' || section === 'banks' || section === 'guide') {
      const entries = await freeStudy.entries(section);
      if (!isCurrent()) return;
      if (section === 'courses') return renderCourses(entries);
      if (section === 'banks') return training.open('/banks', new URLSearchParams(), {
        entries, href: (subject, path) => sourceHref(subject, path, 'banks'),
      });
      const {heading, grid} = catalogView({title: t(titles.guide), entries,
        empty: () => emptyCatalog(true), renderEntry: item => {
          const card = catalogCard(item);
          card.append(link(t('portal.view.guide.107'), sourceHref(item.subject_id, '/guide', 'guide'), 'primaryButton courseLearn'));
          return card;
        }});
      root.replaceChildren(heading, grid);
      return;
    }
    if (section === 'reviews' && !archive && allowed('learn')) {
      if (path === '/free-study/reviews') {
        const deck = currentRoute.params.get('deck');
        if (deck) {
          const {mountStudyDeck} = await import('./clipper-library.js?v=3d9c716ff6acc397');
          if (isCurrent()) stopClipLibrary = mountStudyDeck({root, deck, request: bridge.request, node, link, isCurrent});
          return;
        }
        const practice = currentRoute.params.get('practice') === '1';
        if (practice) document.title = pageTitle(t('freeStudy.practice'));
        const context = practice ? {} : freeStudy.reviewContext(isCurrent);
        await papers.inbox(false, {...context, practice, includePersonal: account});
        return;
      }
      if (account) return papers.open(decodeURIComponent(path.split('/').at(-1)));
    }
    const params = currentRoute.params;
    const libraryEnabled = progressiveReadingEnabled(bridge.getAccess());
    const publicLiterature = params.get('library') === 'literature' &&
      !params.has('cards') && !params.has('queue') && !params.has('workbench');
    if (section === 'reading') {
      if (params.has('cards') && account && (libraryEnabled || !params.has('card'))) {
        const {mountFlashcardQueue} = await import('./flashcard-queue.js?v=3d9c716ff6acc397');
        if (isCurrent()) mountFlashcardQueue({root, params, libraryEnabled, openDialogue:bridge.openDialogue, request: bridge.request, node, link, control,
          isCurrent, registerStop: stop => { stopReadingLibrary = stop; }});
        return;
      }
      if (params.has('cards') || params.has('library') || params.has('article') || params.has('queue') || params.has('workbench')) {
        if (!params.has('cards') && (publicLiterature || libraryEnabled || (account && params.has('workbench')))) {
          const learner = bridge.getAccess().learner_id;
          if (readingQueueExpansion.learner !== learner) readingQueueExpansion = {learner, groups: new Map()};
          return mountReadingLibrary({root, params, request: bridge.request, mathStyle,
            setReadingAppearance: bridge.setReadingAppearance, live: isCurrent, registerStop: stop => { stopReadingLibrary = stop; },
            readerHref: focusMode.readerHref, onReady: () => focusMode.readingReady(currentRoute),
            topicHref: (subject, path) => sourceHref(subject, path, 'reading'), expanded: readingQueueExpansion.groups,
            canImport: libraryEnabled, personalAccess: libraryEnabled});
        }
        root.replaceChildren(node('h1', 'portalPageTitle', t('nav.reading')),
          link(getLanguage() === 'en' ? 'Enable progressive reading in Settings' : '在设置中开启渐进学习',
            '#/settings', 'secondaryButton'));
        return;
      }
      const bookId = params.get('lute_book');
      if (account && bookId) {
        await renderLuteBook(ticket, bookId, params.get('page') || '1');
        return;
      }
      const materials = node('div');
      root.replaceChildren(node('h1', 'lessonTitle', t('nav.reading')));
      const actions = node('div', 'readingQueueActions readingHomeActions');
      actions.append(literatureLibraryEntry());
      if (account) {
        if (libraryEnabled) actions.append(readingQueueEntry(), flashcardQueueEntry(), readingLibraryEntry());
        else actions.append(flashcardQueueEntry());
        actions.append(workbenchEntry(readingHref({workbench:'1'}), libraryEnabled));
      }
      root.append(actions, materials);
      async function loadSection(target, load) {
        target.replaceChildren(loading());
        try { await load(); }
        catch (error) {
          if (isCurrent()) target.replaceChildren(errorBox(translateMessage(error.message), () => loadSection(target, load)));
        }
      }
      void loadSection(materials, async () => {
        const entries = allowed('learn') ? await freeStudy.entries('reading') : [];
        if (isCurrent()) contextLibrary.directory(entries, {target: materials, title: null, empty: t('freeStudy.selectContent'), open: item =>
          navigate(sourceHref(item.subject_id, '/reading?' + query({topic: item.topic_id, material: item.id}), 'reading'))});
      });
      if (!account) {
        root.append(node('p', 'inputHint', t('freeStudy.signInForClips')),
          control(t('account.login'), 'secondaryButton', () => bridge.openIdentity()));
        return;
      }
      const books = node('section', 'clipperLibrary');
      const excerpts = node('section', 'clipperLibrary');
      root.append(books, node('h2', 'trainingSectionTitle', t('freeStudy.excerpts')), excerpts);
      void loadSection(books, async () => {
        const {mountLuteBookLibrary} = await import('./lute-book.js?v=3d9c716ff6acc397');
        if (!isCurrent()) return;
        books.replaceChildren();
        stopLuteBook = mountLuteBookLibrary({root: books, request: bridge.request, node, link, control, isCurrent});
      });
      void loadSection(excerpts, async () => {
        const {mountClipperLibrary} = await import('./clipper-library.js?v=3d9c716ff6acc397');
        if (!isCurrent()) return;
        excerpts.replaceChildren();
        stopClipLibrary = mountClipperLibrary({root: excerpts, kind: 'excerpt', request: bridge.request,
          node, control, link, loading, isCurrent});
      });
      return;
    } else {
      root.replaceChildren(node('h1', 'portalPageTitle', t(archive ? 'freeStudy.allCards' : titles.reviews)));
    }
    if (archive) {
      if (!account) {
        root.append(node('p', 'inputHint', t('freeStudy.signInForClips')),
          control(t('account.login'), 'secondaryButton', () => bridge.openIdentity()));
        return;
      }
      root.append(link(t('paper.back'), freeStudyHref('reviews'), 'textButton'));
      const library = node('section', 'clipperLibrary');
      root.append(library);
      const {mountClipperLibrary} = await import('./clipper-library.js?v=3d9c716ff6acc397');
      if (isCurrent()) stopClipLibrary = mountClipperLibrary({root: library, kind: 'card',
        request: bridge.request, node, control, link, loading, isCurrent});
    } else {
      root.append(node('p', 'inputHint', t('portal.learning.is.not.enabled.for.your.account.please.contact.your.admi.55')));
    }
  }
  function courseSidebar(data, view = {}) {
    const side = node("aside", "courseSidebar"), frame = node("section", "courseOverview"), top = node("div", "courseOverviewTop");
    const fromCollectionId = currentRoute?.params?.get('collection');
    if (fromCollectionId) {
      const matched = (collectionsData || DEFAULT_COLLECTIONS).collections?.find(item => item.id === fromCollectionId);
      const collectionTitle = matched ? localizedTitle(matched) : fromCollectionId;
      const backCollection = node('a', 'collectionReturnLink', t('taxonomy.returnToCollection', {title: collectionTitle}));
      backCollection.href = collectionHref(fromCollectionId);
      side.append(backCollection);
    }
    const name = link(data.course.title, view.href || `#/courses/${encode(data.course.id)}/progress${data.course.root_id ? '?root=' + encode(data.course.root_id) : ''}`, "courseNameLink");
    const completion = percentLabel(data.course.progress, data.course.progress_mode);
    const circle = control(completion, "coursePercent", () => view.onProgress ? view.onProgress() : openGraph(data)); circle.setAttribute("aria-label", t("portal.graphProgress", { progress: completion }));
    const actions = node('div', 'courseOverviewActions'); actions.append(circle);
    if (!view.review) actions.append(link(t('portal.reselectTopic'), catalogPath(view.training ? 'banks' : 'courses'), 'workspaceReselect'));
    top.append(name, actions);
    if (view.training) {
      if (view.review) { circle.textContent = String(view.questionCount); circle.setAttribute('aria-label', t(view.allMaterials ? 'paper.materialCount' : 'paper.due', {count: view.questionCount})); }
      const count = node('div', 'estimatedCompletion');
      count.append(node('span', '', t(view.review ? 'paper.title' : 'training.groups')), node('span', '', t(view.allMaterials ? 'paper.materialCount' : view.review ? 'paper.due' : 'training.count', {count: view.questionCount})));
      frame.append(top, count); side.append(frame); return side;
    }
    const unitsPopup = node("div", "coursePopover sequenceUnits"), detailsPopup = node("div", "coursePopover progressDetails");
    unitsPopup.hidden = true; detailsPopup.hidden = true;
    const tabs = node("div", "sequenceTabs"), unitContent = node("div"); unitsPopup.append(tabs, unitContent);
    let tabSequence = 0;
    const showUnits = async (id) => {
      const tabTicket = ++tabSequence;
      for (const item of tabs.children) item.classList.toggle("selected", item.dataset.courseId === id);
      unitContent.replaceChildren(loading(t("portal.loading.units.35")));
      try {
        const chosen = await dashboard(id, null, null);
        if (tabTicket !== tabSequence) return; dashboards.set(id, chosen); unitContent.replaceChildren(unitList(chosen));
        const selected = tabs.querySelector(`[data-course-id="${CSS.escape(id)}"] .sequencePercent`); if (selected) selected.textContent = percentLabel(chosen.course.progress, chosen.course.progress_mode);
      } catch (error) { if (tabTicket === tabSequence) unitContent.replaceChildren(errorBox(translateMessage(error.message), () => showUnits(id))); }
    };
    for (const course of catalog.courses) {
      const tab = control("", "sequenceTab", () => showUnits(course.id)); tab.dataset.courseId = course.id;
      const overview = dashboards.get(course.id)?.course;
      tab.append(node("span", "", course.title), node("span", "sequencePercent", percentLabel(overview?.progress, overview?.progress_mode)));
      tabs.append(tab);
    }
    unitContent.append(unitList(data)); tabs.querySelector(`[data-course-id="${CSS.escape(data.course.id)}"]`)?.classList.add("selected");
    detailsPopup.append(infoRow(t("portal.progress.36"), completion), infoRow(t("portal.start.date.37"), apiDate(data.course.start_date)), infoRow(t("portal.end.date.38"), apiDate(data.course.end_date)));
    for (const [trigger, popup] of [[name, unitsPopup], [circle, detailsPopup]]) {
      trigger.addEventListener("mouseenter", () => showPopover(popup)); trigger.addEventListener("focus", () => showPopover(popup));
      trigger.addEventListener("mouseleave", delayPopover); trigger.addEventListener("blur", delayPopover);
      popup.addEventListener("mouseenter", holdPopover); popup.addEventListener("mouseleave", delayPopover);
      popup.addEventListener("focusin", holdPopover); popup.addEventListener("focusout", delayPopover);
    }
    const estimate = node("div", "estimatedCompletion"); estimate.append(node("span", "", t("portal.estimated.completion.39")), node("span", "", apiDate(data.course.estimated_completion)));
    frame.append(top);
    if (data.units?.length) frame.append(...courseSyllabus(data));
    frame.append(estimate, unitsPopup, detailsPopup);
    side.append(frame);
    return side;
  }

  function taskIcon(task, history = false) {
    const completed = history || task.preview_completed;
    const locked = !completed && (task.maintenance || task.dependency_ready === false || task.locked || task.status === 'paused');
    if (task.type === "Review" && !completed && !locked) {
      const icon = node("span", "taskIcon reviewMastery masteryBars");
      icon.setAttribute("role", "img"); icon.setAttribute("aria-label", t("review.lowMasteryIcon"));
      for (let i = 1; i <= 4; i++) icon.append(node("i", i === 1 ? "filled" : ""));
      return icon;
    }
    const successful = task.preview_completed || task.type === 'Review' && completed
      || ["correct", "passed", "full", "full_credit"].includes(task.result);
    const icon = node("span", `taskIcon ${completed ? successful ? "passed" : "ended" : locked ? "locked" : "unlocked"}`);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 22 24"); svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", locked ? "M6 10V7a5 5 0 0 1 10 0v3M4 10h14v11H4zM11 14v3" : completed ? history && task.half_checked ? "M3 4h16v16H3zM6 12l3 3 3-3" : "M3 4h16v16H3zM6 12l3 3 7-7" : "M3 4h16v16H3z"); svg.append(path); icon.append(svg);
    icon.setAttribute("role", "img");
    icon.setAttribute("aria-label", completed ? history && task.half_checked ? t('pause.halfChecked') : t("portal.finished.42") : locked ? t("portal.prerequisitesRequired") : t("portal.available.44")); return icon;
  }
  function taskSummary(task, history = false, view = {}) {
    const wrap = node("div", "taskSummaryContent"), heading = node("div", "taskHeading");
    const typeLabel = taskLabelKeys[task.type];
    const label = typeLabel ? view.label || t(typeLabel) : lessonTaskLabel(task, view.label);
    if (task.type === 'Review' && (task.in_queue || !history && !task.preview_completed && !taskBlocked(task))) {
      appendReviewQueueIcon(heading, {inQueue: true, current: !history && Boolean(task.started)});
    } else {
      const icon = taskIcon(task, history);
      if (task.presentation === 'pending-import') icon.setAttribute('aria-hidden', 'true');
      heading.append(icon);
    }
    heading.append(node("strong", "", label));
    if (task.reason === "gravity") {
      const reason = node("span", "taskReason", "●"); reason.title = task.reason_message ? translateMessage(task.reason_message) : t("portal.this.task.was.selected.by.the.course.schedule.45"); reason.setAttribute("aria-label", reason.title); heading.append(reason);
    }
    wrap.append(heading);
    const unitTitle = task.outline_title !== task.title && task.outline_title !== task.course_title ? task.outline_title : null;
    const path = [task.course_title, unitTitle].filter(Boolean).join(' · ');
    if (path) wrap.append(node('div', 'taskCourse', path));
    wrap.append(node("div", "taskTitle", task.type === 'Review' ? learningTitle(task.title) : task.title));
    const p = percent(task.progress);
    const topicCard = task.topic_id && !task.bank_id && (task.type === 'Lesson' || task.presentation === 'draft');
    const showProgress = history ? p !== null && p < 100 : topicCard || (p > 0 && p < 100);
    if (showProgress) {
      const progress = p ?? 0;
      const row = node('div', 'taskProgressRow'), bar = node('div', 'taskProgress'), fill = node('span');
      bar.setAttribute('aria-hidden', 'true');
      fill.style.width = `${progress}%`;
      bar.append(fill); row.append(bar, node('span', '', percentLabel(progress))); wrap.append(row);
    }
    if (task.maintenance) wrap.append(node("p", "maintenanceNote", task.maintenance_message ? translateMessage(task.maintenance_message) : t("portal.this.content.is.under.maintenance.and.cannot.be.started.yet.46")));
    if (task.type === "Review" && !history && task.due_at) wrap.append(node("div", "taskDueAt", t("review.dueAt", { time: apiDate(task.due_at, true) })));
    if (history) wrap.append(node("div", "taskCompletedAt", t("portal.completedAt", { time: clockTime(task.completed_at) })));
    return wrap;
  }
  function collapseTasks() {
    expandedTask = null;
    for (const item of root.querySelectorAll(".taskDetails")) item.hidden = true;
    for (const item of root.querySelectorAll(".taskToggle")) item.setAttribute("aria-expanded", "false");
  }
  function taskToggle(id, summary, details) {
    const toggle = control('', 'taskToggle', () => {
      const opening = details.hidden;
      collapseTasks();
      if (opening) {
        expandedTask = id;
        details.hidden = false;
        toggle.setAttribute('aria-expanded', 'true');
      }
    });
    toggle.append(summary);
    toggle.setAttribute('aria-expanded', 'false');
    return toggle;
  }
  // Only the most recent intent is retained. Never call normal state on hover:
  // that endpoint can initialize progress even when the learner doesn't enter.
  let practiceIntent;
  const practiceKey = (id, course) => JSON.stringify([bridge.getApiOrigin(), bridge.getAccess()?.learner_id,
    bridge.getAccess()?.access_revision, bridge.getAccess()?.features, currentRoute?.subjectId, course, id]);
  function preparePractice(card, task) {
    if (!task.has_practice || taskBlocked(task) || !allowed('learn')) return;
    const prepare = () => {
      const key = practiceKey(task.topic_id, task.course_id);
      if (practiceIntent?.key === key && performance.now() < practiceIntent.expires) return;
      void prepareCodeEditor().catch(() => {});
      const pending = call('state?' + query({topic_id: task.topic_id, course_id: task.course_id,
        practice_preview: 1})).catch(() => null);
      practiceIntent = {key, pending, expires: performance.now() + 10000};
    };
    card.addEventListener('pointerenter', prepare);
    card.addEventListener('focusin', prepare);
    card.addEventListener('pointerdown', prepare);
  }

  async function openLessonState(id) {
    const key = practiceKey(id, taskCourse(currentRoute));
    const intent = practiceIntent;
    practiceIntent = null;
    const warm = intent?.key === key && performance.now() < intent.expires;
    const state = await call('state?' + query({topic_id: id, include_practice: warm ? null : 1}));
    if (warm && state.practice_groups?.length && key === practiceKey(id, taskCourse(currentRoute))) {
      // Don't hold an introductory page behind a speculative request.
      state.practice_pending = intent.pending.then(preview =>
        preview?.learner_id === state.learner_id && preview.topic_id === id &&
        JSON.stringify(state.access?.features) === JSON.stringify(bridge.getAccess()?.features) &&
        key === practiceKey(id, taskCourse(currentRoute)) ? preview.practice_reader : null);
    }
    return state;
  }

  function lessonTarget(task) {
    const path = '/topic/' + encode(task.topic_id);
    const entry = topicCourseEntry({path, params: new URLSearchParams()});
    return entry ? path + '?' + new URLSearchParams({course_scope: entry.course_id, study: '1'}) : path;
  }
  function taskStartTarget(task, view) {
    if (view.target) return view.target(task);
    if ((task.type === 'Lesson' || !task.type) && task.topic_id) return '#' + lessonTarget(task);
    const explicit = task.start_href || task.start_url;
    if (task.type === 'Review' && /^#\/banks\/[^/?]+\/[^/?]+\?/.test(explicit)) return explicit;
    if (task.type === 'Review' && /^#\/reviews(?:\?|$)/.test(explicit)) return explicit;
    return typeof explicit === 'string' && /^#\/(topic|review|learn|courses)\//.test(explicit) ? explicit : null;
  }
  function taskBlocked(task) {
    return task.awaiting_active_review || task.locked || task.status === 'paused' || task.dependency_ready === false;
  }
  function focusPausedTopicsKey() {
    const access = bridge.getAccess();
    return access?.role === 'account' && access.is_advanced_learner && access.learner_id
      ? 'graspmemoedu:focus-paused-topics:' + JSON.stringify([bridge.getApiOrigin(), access.learner_id]) : null;
  }
  function focusPausedTopics(key) {
    try {
      const ids = key && JSON.parse(localStorage.getItem(key));
      return new Set(Array.isArray(ids) ? ids : []);
    } catch { return new Set(); }
  }
  function updateFocusTopicPause(button, paused) {
    const label = t(paused ? 'focus.resumeTopic' : 'focus.pauseTopic');
    button.dataset.paused = String(paused);
    button.title = label;
    button.setAttribute('aria-label', label + ' · ' + button.dataset.topicTitle);
  }
  function syncFocusTopicPauses(paused) {
    for (const button of root.querySelectorAll('.focusTopicPause')) {
      updateFocusTopicPause(button, paused.has(button.dataset.topicId));
    }
  }
  window.addEventListener('storage', event => {
    const key = focusPausedTopicsKey();
    if (!key || (event.key !== key && event.key !== null)) return;
    syncFocusTopicPauses(focusPausedTopics(key));
    if (currentRoute?.params.get('focus') === '1') focusMode.refreshNext();
  });
  function appendFocusTopicPause(card, task) {
    const key = focusPausedTopicsKey();
    if (!key || !task.topic_id || task.preview_completed || !['Lesson', 'Review'].includes(task.type)) return;
    const status = node('p', 'fieldError focusTopicPauseError');
    status.setAttribute('role', 'alert');
    status.hidden = true;
    const button = control('', 'focusTopicPause', () => {
      if (key !== focusPausedTopicsKey() || currentRoute?.params.get('focus') !== '1') return;
      const paused = focusPausedTopics(key);
      if (!paused.delete(task.topic_id)) paused.add(task.topic_id);
      try { localStorage.setItem(key, JSON.stringify([...paused])); }
      catch {
        status.textContent = t('focus.savePauseFailed');
        status.hidden = false;
        return;
      }
      status.hidden = true;
      syncFocusTopicPauses(paused);
      focusMode.refreshNext();
    });
    button.dataset.topicId = task.topic_id;
    button.dataset.topicTitle = task.title;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 22 24');
    svg.setAttribute('aria-hidden', 'true');
    const pause = document.createElementNS(svg.namespaceURI, 'path');
    pause.setAttribute('d', 'M7 5h3v14H7zM13 5h3v14h-3z');
    const resume = document.createElementNS(svg.namespaceURI, 'path');
    resume.setAttribute('d', 'M7 5l11 7-11 7z');
    svg.append(pause, resume);
    button.append(svg);
    updateFocusTopicPause(button, focusPausedTopics(key).has(task.topic_id));
    card.prepend(button);
    card.append(status);
  }
  function incompleteTask(task, data, view = {}) {
    if (task.bank_id && task.type !== 'Review' && !view.review) view = {...view, training: true, label: t('training.groups'),
      startLabel: t('training.start'), target: item => item.href};
    const paused = task.locked || task.status === 'paused';
    const locked = taskBlocked(task);
    const card = node("article", task.preview_completed ? "portalTask taskCompleted" : locked ? "portalTask taskLocked" : "portalTask taskUnlocked"); card.dataset.taskId = task.id;
    card.dataset.dependencyReady = String(task.preview_completed || task.dependency_ready !== false);
    if (task.topic_id) card.dataset.topicId = task.topic_id;
    if (task.type === 'Lesson') {
      card.dataset.canLearn = String(Boolean(task.preview_completed) || (!locked && !task.cooldown_until && !task.maintenance && allowed('learn')));
    }
    const details = node("div", "taskDetails"); details.hidden = true;
    const toggle = taskToggle(task.id, taskSummary(task, false, view), details);
    if (task.status === "paused") details.append(node("p", "taskStatusNote", t("portal.learning.is.paused.you.can.review.previously.studied.content.47")));
    if (task.cooldown_until) details.append(node('p', 'taskStatusNote', t('reader.cooldown', {time: apiDate(task.cooldown_until, true)})));
    if (view.training || view.review) {
      const info = node('div', 'taskPrerequisites');
      if (task.question_count != null && task.topic_kind !== 'introduction') info.append(infoRow(t('portal.questions.49'), Number(task.question_count).toLocaleString(locale())));
      if (task.time_limit_minutes != null) info.append(infoRow(t('portal.time.limit.48'), t('portal.minutes', {count: task.time_limit_minutes})));
      details.append(info);
    } else if (["Quiz", "Exam"].includes(task.type)) {
      const info = node("div", "taskPrerequisites"); info.append(infoRow(t("portal.time.limit.48"), task.time_limit_minutes != null ? t("portal.minutes", { count: Number(task.time_limit_minutes).toLocaleString(locale()) }) : task.time_limit_seconds != null ? t("portal.minutes", { count: Math.round(task.time_limit_seconds / 60).toLocaleString(locale()) }) : "—"), infoRow(t("portal.questions.49"), task.question_count == null ? "—" : Number(task.question_count).toLocaleString(locale()))); details.append(info);
    }
    if ((!view.training && !view.review && !['Quiz', 'Exam'].includes(task.type)) || task.prerequisite_details?.length) {
      const requirements = node("div", "taskPrerequisites"); requirements.append(node("h3", "", t("portal.prerequisites.50")));
      const parents = task.prerequisite_details?.length ? task.prerequisite_details : task.prerequisites || [];
      if (!parents.length) requirements.append(node("p", "", t("portal.no.prerequisites.are.required.51")));
      for (const item of parents) {
        const id = typeof item === "string" ? item : item.id;
        const known = { ...(data.topics || []).find((topic) => topic.id === id), ...(typeof item === "object" ? item : {}) };
        const mastery = typeof known.mastery === "number" && Number.isFinite(known.mastery) ? known.mastery.toLocaleString(locale(), { maximumFractionDigits: 2 }) : "—";
        const gate = known.prerequisite_status;
        const ready = gate ? gate === 'ready' : known.status === 'completed';
        const title = known.title || id || t("portal.prerequisiteUnavailable");
        const target = known.href || (id && known.kind !== 'not_imported' && known.kind !== 'unavailable'
          ? `#/courses/${encode(task.course_id || data.course.id)}/progress?topicId=${encode(id)}` : null);
        const row = node("div", "prerequisiteRow");
        row.append(node("span", ready ? "prerequisiteCheck complete" : "prerequisiteCheck", ready ? "✓" : "·"),
          target ? link(title, target) : node("span", "", title));
        if (gate) row.append(node("span", "prerequisiteMetrics", t(`portal.prerequisiteState.${gate}`)));
        if (known.kind === 'not_imported') row.append(node("span", "prerequisiteMetrics", t("portal.prerequisiteNotImported")));
        if (known.progress != null || known.mastery != null) row.append(node("span", "prerequisiteMetrics", t("portal.prerequisiteMetrics", { progress: percentLabel(known.progress, data.course.progress_mode), mastery })));
        requirements.append(row);
      }
      details.append(requirements);
    }
    if (task.point_prerequisites?.length) {
      const points = node('div', 'taskPrerequisites');
      points.append(node('h3', '', t('training.unlockPoints')));
      for (const point of task.point_prerequisites) {
        const row = node('div', 'prerequisiteRow');
        row.append(node('span', point.ready ? 'prerequisiteCheck complete' : 'prerequisiteCheck', point.ready ? '✓' : '·'));
        if (point.text) row.append(link(point.text, `/topic/${encode(point.topic_id)}`));
        else row.append(node('span', '', t('training.pointUnavailable')));
        row.append(node('span', 'prerequisiteMetrics', t(`training.point.${point.reason || 'ready'}`)));
        points.append(row);
      }
      details.append(points);
    }
    if (!task.maintenance) {
      const actions = node("div", "taskStartRow");
      const target = taskStartTarget(task, view);
      if (task.preview_completed) {
        actions.append(node('span', 'taskStatusNote', t('portal.previewCompleted')));
      } else if (paused) {
        const blocked = roundButton(t('portal.paused.5'), () => {}); blocked.disabled = true; actions.append(blocked);
      } else if (task.dependency_ready === false) {
        const blocked = roundButton(t("portal.prerequisitesRequired"), () => {}); blocked.disabled = true; blocked.classList.add("prerequisiteBlocked"); actions.append(blocked);
      } else if (task.awaiting_active_review) {
        const blocked = roundButton(t('portal.awaitingActiveReview'), () => {}); blocked.disabled = true; actions.append(blocked);
      } else if (view.start && allowed('learn')) {
        const start = roundButton(task.started ? t('paper.active') : view.startLabel || t('paper.start'), async () => {
          if (start.disabled) return; start.disabled = true;
          actions.querySelector('.fieldError')?.remove();
          try { await view.start(task); }
          catch (error) { actions.append(node('p', 'fieldError', translateMessage(error.message))); }
          finally { start.disabled = false; }
        });
        actions.append(start);
      } else if (target && allowed("learn")) {
        const label = view.startLabel || (percent(task.progress) > 0 || task.started ? t("portal.resume.52") : t("portal.start.53"));
        if (!view.training && !view.review) preparePractice(card, task);
        actions.append(/^#?\/topic\//.test(target) ? link(label, target, 'portalStart') : roundButton(label, () => navigate(target)));
      }
      else if (target && task.started && allowed("review_history")) actions.append(roundButton(t("portal.review.54"), () => navigate(target)));
      else if (target) actions.append(node("p", "", t("portal.learning.is.not.enabled.for.your.account.please.contact.your.admi.55")));
      else actions.append(node("p", "", t("portal.this.task.is.not.available.to.start.yet.56")));
      if (task.preview_completion_key && bridge.getAccess()?.is_admin) appendPreviewCompletion(actions, task, data);
      if (!view.training) appendGuestReset(actions, task);
      if (!view.training && task.topic_id && bridge.getAccess()?.is_admin) actions.append(link(t('admin.allBlocks'), `/topic/${encode(task.topic_id)}/content`, 'textButton'));
      details.append(actions);
    }
    card.append(toggle, details);
    if (!view.training) appendFocusTopicPause(card, task);
    addTopicReadingToggle(card, task);
    return card;
  }
  function appendPreviewCompletion(actions, task, data) {
    const caption = t(task.preview_completed ? 'portal.undoPreviewCompletion' : 'portal.markPreviewComplete');
    const button = control('', 'taskPreviewCompletion', async () => {
      if (button.disabled) return;
      let ticket = sequence;
      button.disabled = true;
      actions.querySelector('.fieldError')?.remove();
      try {
        await call('admin/preview-completions', {method: 'POST', body: {
          course_id: task.course_id, root_id: data.course.root_id || null,
          task_key: task.preview_completion_key, completed: !task.preview_completed,
        }});
        if (ticket !== sequence) return;
        ticket = ++sequence;
        clearTimeout(refreshTimer); refreshTimer = null;
        const y = window.scrollY;
        const refreshed = await dashboard(task.course_id, null, data.course.root_id, {fresh: true});
        if (ticket !== sequence) return;
        renderCourseWorkspace(mergeDashboard(task.course_id, refreshed), null, ticket);
        expandedTask = null;
        const card = root.querySelector(`[data-task-id="${CSS.escape(task.id)}"]`);
        card?.querySelector('.taskToggle')?.click();
        card?.querySelector('.taskPreviewCompletion')?.focus({preventScroll: true});
        window.scrollTo(0, y);
      } catch (error) {
        if (ticket === sequence) {
          actions.append(node('p', 'fieldError', translateMessage(error.message)));
          waitForTasks(ticket, 0);
        }
      } finally { button.disabled = false; }
    });
    button.title = caption;
    button.setAttribute('aria-label', caption);
    button.setAttribute('aria-pressed', String(Boolean(task.preview_completed)));
    const box = node('span', 'taskPreviewCompletionBox', task.preview_completed ? '✓' : '');
    box.setAttribute('aria-hidden', 'true');
    button.append(box);
    actions.append(button);
  }
  function addTopicReadingToggle(card, task) {
    if (!task.bank_id && task.topic_id && ['Lesson', 'Review', undefined].includes(task.type)) {
      const suffix = task.type === 'Review' && task.module_title && ' · ' + task.module_title;
      const title = task.topic_title || (suffix && task.title.endsWith(suffix) ? task.title.slice(0, -suffix.length) : task.title);
      const bookmark = progressive.toggle(task.topic_id, '', title);
      if (bookmark) card.append(bookmark);
    }
  }
  function historyCard(task, view = {}, inOutline = false) {
    if (task.bank_id) view = {...view, training: true, label: t('training.groups'),
      startLabel: t('training.start'), target: item => item.href};
    const card = node('article', 'portalTask taskCompleted');
    const key = inOutline ? 'outline:' + task.id : task.id;
    card.dataset.taskId = key;
    if (inOutline) {
      card.dataset.completedTopic = 'true';
      card.dataset.dependencyReady = 'true';
      card.dataset.canLearn = 'true';
    }
    const details = node('div', 'taskDetails');
    details.hidden = true;
    const summary = taskToggle(key, taskSummary(task, true, view), details);
    card.append(summary, details);
    if (task.point_prerequisites?.length && task.dependency_ready === false) {
      card.classList.add('taskLocked');
      summary.append(node('span', 'taskStatusNote', t('training.relocked')));
    }
    const home = courseHomeHref();
    const lesson = task.type === 'Lesson' && !task.bank_id;
    const href = view.target ? view.target(task) : lesson
      ? lessonTarget(task)
      : `${home}${home.includes('?') ? '&' : '?'}taskId=${encode(task.id)}`;
    const actions = node('div', 'taskStartRow completedTaskActions');
    if (lesson) preparePractice(card, task);
    if (allowed('review_history')) actions.append(link(t('portal.revisitHistory'), href, 'portalStart'));
    if (task.can_reopen && allowed('learn')) appendReopenTopic(actions, task);
    details.append(actions);
    if (actions.childElementCount) addTopicReadingToggle(card, task);
    return card;
  }
  function appendReopenTopic(actions, task) {
    const reopen = roundButton(t('reader.markIncomplete'), async () => {
      if (reopen.disabled) return;
      const learner = bridge.getAccess()?.learner_id, ticket = sequence;
      const current = () => learner === bridge.getAccess()?.learner_id && ticket === sequence;
      reopen.disabled = true;
      actions.querySelector('.fieldError')?.remove();
      try {
        const topic = `?topic_id=${encode(task.topic_id)}`;
        const state = await call('state' + topic, {fresh: true});
        if (!current()) return;
        await call('completion' + topic, {method: 'POST', body: {
          request_id: crypto.randomUUID(), expected_revision: state.revision,
          attempt_id: state.attempt_id, step_id: state.active_step_id, completed: false,
        }});
        if (!current()) return;
        dashboards.clear();
        answerCache.clear();
        await route();
      } catch (error) {
        if (current()) {
          const message = node('p', 'fieldError', translateMessage(error.message));
          message.setAttribute('role', 'alert');
          actions.append(message);
        }
      } finally { reopen.disabled = false; }
    });
    actions.append(reopen);
  }
  function appendGuestReset(actions, task) {
    if (task.cooldown_until || task.locked || task.status === 'paused') return;
    if (bridge.getAccess()?.role !== "guest" || !allowed("learn") || !task.topic_id || (task.type && task.type !== "Lesson")) return;
    const reset = control(t("portal.reset.57"), "portalStart guestReset", async () => {
      if (reset.disabled) return;
      const learner = bridge.getAccess()?.learner_id, ticket = sequence;
      reset.disabled = true; reset.textContent = t("portal.resetting.58");
      actions.parentElement?.querySelector(".resetStatus")?.remove();
      try {
        const state = await call(`state?topic_id=${encode(task.topic_id)}`);
        if (bridge.getAccess()?.learner_id !== learner || ticket !== sequence) return;
        await call(`guest/reset?topic_id=${encode(task.topic_id)}`, {method:"POST", body:{
          request_id:crypto.randomUUID(), expected_revision:state.revision,
          attempt_id:state.attempt_id, step_id:state.active_step_id,
        }});
        if (bridge.getAccess()?.learner_id !== learner || ticket !== sequence) return;
        dashboards.clear(); answerCache.clear();
        await route();
        const status = node("p", "resetStatus", t("portal.progress.has.been.reset.you.can.start.again.59")); status.setAttribute("role", "status");
        root.prepend(status);
      } catch (error) {
        if (bridge.getAccess()?.learner_id !== learner || ticket !== sequence) return;
        const status = node("p", "resetStatus fieldError", translateMessage(error.message)); status.setAttribute("role", "alert"); actions.after(status);
      } finally { reset.disabled = false; reset.textContent = t("portal.reset.57"); }
    });
    reset.title = t("portal.reset.this.lesson.s.progress.and.start.again.60");
    actions.append(reset);
  }
  function renderHistory(data, target, view = {}) {
    activeHistory = {data, target, view};
    target.replaceChildren(); let date = null; renderedDay = dayKey(new Date());
    if (!allowed("review_history")) { target.append(emptyBox(t("portal.review.is.not.enabled.for.your.account.please.contact.your.admini.61"))); return; }
    for (const task of data.history) {
      if (view.outlineTaskIds?.has(task.id)) continue;
      const valid = task.completed_at && Number.isFinite(Date.parse(task.completed_at));
      const key = valid ? dayKey(task.completed_at) : "unknown";
      if (key !== date) { target.append(node("h2", "completedTasksDate", valid ? key === dayKey(new Date()) ? t("portal.today.62") : apiDate(task.completed_at) : t("portal.completion.date.unknown.63"))); date = key; }
      target.append(historyCard(task, view));
    }
    if (view.showEmpty && !data.history.length) target.append(node("p", "historyEmpty",
      t("portal.completed.learning.records.will.appear.here.69")));
  }
  function taskTree(pending, data, view = {}) {
    renderTaskTree(pending, {...data,
      tasks: view.entries || (view.review ? data.tasks : data.tasks.filter(task => task.type === 'Lesson')),
      pending_hierarchy: view.hierarchy || data.pending_hierarchy}, {
      renderTask: view.renderTask || (task => courseTaskCard(task, data, view)),
      expanded: view.renderTask ? null : expandedUnits,
      keyPrefix: `${bridge.getAccess()?.learner_id}:${view.review ? 'review' : view.training ? 'training' : ''}`,
      sourceOrder: view.sourceOrder || [],
      defaultOpen: Boolean(view.review),
      sortTopics: !view.review, processingCourse: !view.training && !view.review ? data.course.id : null,
    });
  }
  function courseTaskCard(task, data, view = {}) {
    if (task.presentation === 'pending-import') {
      const card = node('article', 'portalTask taskLocked');
      card.dataset.taskId = task.id;
      card.dataset.topicId = task.topic_id;
      card.append(taskSummary(task, false, {label: t('portal.pendingImport')}));
      return card;
    }
    if (task.presentation === 'draft') return draftTopicCard(task);
    if (view.completedOutline && task.completed_outline) return historyCard(task, {}, true);
    return incompleteTask(task, data, view);
  }
  function draftTopicCard(entry) {
    const card = node('article', 'portalTask taskUnlocked sourceDraft');
    card.dataset.taskId = entry.id; card.dataset.topicId = entry.topic_id;
    card.dataset.dependencyReady = 'true';
    card.dataset.canLearn = 'false';
    const open = link('', `/topic/${encode(entry.topic_id)}`, 'taskToggle');
    open.setAttribute('aria-label', `${t('portal.draft')} · ${entry.title}`);
    open.append(taskSummary(entry, false, {label: t('portal.draft')}));
    card.append(open);
    addTopicReadingToggle(card, entry);
    return card;
  }
  const extremeFocusKey = learner => `graspmemoedu:extreme-focus:${learner}`;
  function extremeFocusSetting() {
    const learner = bridge.getAccess()?.learner_id;
    try { return Boolean(learner && localStorage.getItem(extremeFocusKey(learner)) === '1'); }
    catch { return false; }
  }
  function courseTopicLimitKey(learner = bridge.getAccess()?.learner_id) {
    return `graspmemoedu:course-topic-limit:${learner}`;
  }
  function courseTopicLimitSetting() {
    try {
      const setting = JSON.parse(localStorage.getItem(courseTopicLimitKey()));
      if (Number.isSafeInteger(setting?.count) && setting.count > 0) {
        return {enabled: setting.enabled === true, count: setting.count};
      }
    } catch {}
    return {enabled: false, count: 10};
  }
  function taskVisibilityOptions(container, {
    extra = [], hideUnavailableTopics = false, showCompletedTopics = null, topicLimit = null, showExpansion = true,
  } = {}) {
    const key = `graspmemoedu:hide-locked:${bridge.getAccess()?.learner_id}`;
    let checked = false;
    try { checked = localStorage.getItem(key) === 'true'; } catch {}
    const bar = node('div', 'taskListOptions'), label = node('label', 'hideLockedControl');
    const input = node('input'); input.type = 'checkbox'; input.checked = checked;
    input.className = 'hideLockedInput';
    label.append(input, node('span', '', t(hideUnavailableTopics ? 'portal.hideUnavailableTopics' : 'portal.hideLocked')));
    const controls = node('div', 'taskTreeControls');
    const expansion = showExpansion ? createOutlineExpansion(container) : null;
    const filters = node('div', 'taskVisibilityFilters');
    filters.append(label);
    if (showCompletedTopics) {
      const completedKey = `graspmemoedu:hide-completed:${bridge.getAccess()?.learner_id}`;
      const completedFilter = node('input', 'hideLockedInput');
      completedFilter.type = 'checkbox';
      completedFilter.checked = true;
      try { completedFilter.checked = localStorage.getItem(completedKey) !== 'false'; } catch {}
      const completedLabel = node('label', 'hideLockedControl');
      completedLabel.append(completedFilter, node('span', '', t('portal.hideCompletedTopics')));
      filters.append(completedLabel);
      completedFilter.addEventListener('change', () => {
        try { localStorage.setItem(completedKey, String(completedFilter.checked)); } catch {}
        showCompletedTopics(!completedFilter.checked);
        apply();
      });
      showCompletedTopics(!completedFilter.checked);
    }
    controls.append(filters);
    if (expansion) controls.append(expansion.button);
    bar.append(...extra, controls);
    const limitNotice = topicLimit === null ? null : node('p', 'fieldHint courseTopicLimitNotice',
      t('portal.courseTopicLimitNotice', {count: topicLimit}));
    if (limitNotice) {
      limitNotice.hidden = true;
      limitNotice.setAttribute('role', 'status');
      bar.prepend(limitNotice);
    }
    function apply() {
      const cards = [...container.querySelectorAll('[data-dependency-ready]')];
      const shownTopics = new Set();
      let limited = false;
      for (const item of cards) {
        if (item.dataset.completedTopic === 'true') continue;
        const topicId = item.dataset.topicId;
        item.hidden = input.checked && (item.dataset.dependencyReady === 'false'
          || hideUnavailableTopics && item.dataset.canLearn === 'false');
        if (!item.hidden && topicLimit !== null && topicId) {
          item.hidden = !shownTopics.has(topicId) && shownTopics.size >= topicLimit;
          if (item.hidden) limited = true;
          else shownTopics.add(topicId);
        }
      }
      for (const group of [...container.querySelectorAll('.courseUnitGroup')].reverse()) {
        const visibleItems = group.classList.contains('catalogCategory')
          ? '.courseGrid > .courseChoice[data-bank-id]:not([hidden])'
          : '.portalTask:not([hidden]), .catalogOutlineRow:not([hidden])';
        group.hidden = (input.checked || limited) && !group.querySelector(visibleItems);
      }
      if (limitNotice) limitNotice.hidden = !limited;
      expansion?.sync();
      let message = container.querySelector('.lockedContentEmpty');
      const pending = cards.filter(item => item.dataset.completedTopic !== 'true');
      const allHidden = input.checked && pending.length > 0 && cards.every(item => item.hidden);
      if (allHidden && !message) {
        message = node('p', 'portalEmpty lockedContentEmpty', t(hideUnavailableTopics ? 'portal.unavailableTopicsHidden' : 'portal.lockedHidden'));
        container.append(message);
      }
      if (message) message.hidden = !allHidden;
    }
    input.addEventListener('change', () => {
      try { localStorage.setItem(key, String(input.checked)); } catch {}
      apply();
    });
    queueMicrotask(apply);
    return bar;
  }
  function renderCoursePending(pending, data, customCard, showCompleted = false) {
    const renderTask = customCard || (task => courseTaskCard(task, data, {completedOutline: true}));
    const completed = showCompleted ? (data.completed_lessons || []).map(task => ({...task, completed_outline: true})) : [];
    const rereading = new Set(completed.filter(task => task.reread_pending).map(task => task.topic_id));
    const reviewUpdates = task => task.content_update && rereading.has(task.topic_id);
    const isPlaceholder = task => task.presentation === 'pending-import';
    const inTree = task => !reviewUpdates(task) && (task.type === 'Lesson' || task.presentation === 'draft' || isPlaceholder(task));
    const outline = completed.length ? {...data, tasks: [...data.tasks, ...completed],
      pending_hierarchy: data.outline_hierarchy} : data;
    const display = courseDisplayEntries(outline, catalog?.courses.find(course => course.id === data.course.id)?.outline || []);
    const displayTasks = customCard ? display.entries.filter(task => !isPlaceholder(task)) : display.entries;
    if (data.course_hierarchy_enabled && allowed("course_hierarchy")) {
      for (const task of displayTasks.filter(task => !inTree(task))) pending.append(renderTask(task));
      // Source order only applies to the chapter tree.
      const chapters = document.createDocumentFragment();
      taskTree(chapters, data, {entries: displayTasks.filter(inTree),
        hierarchy: display.hierarchy, sourceOrder: display.sourceOrder, renderTask: customCard,
        completedOutline: !customCard});
      pending.append(chapters);
    } else {
      const parents = new Map((data.planned_outline?.units || data.units || []).flatMap(unit => unit.topic_ids.map(id => [id, unit])));
      const positions = new Map((data.topics || []).map((topic, index) => [topic.id, index]));
      const source = showCompleted && !data.planned_outline ? [...displayTasks].sort((a, b) => {
        const position = item => inTree(item) ? positions.get(item.topic_id) ?? Infinity : -1;
        return position(a) - position(b);
      }) : displayTasks;
      const entries = orderTopicSiblings(source, entry => inTree(entry) && !isPlaceholder(entry) ? entry : null,
        topic => parents.get(topic.topic_id)?.id);
      for (const entry of entries) {
        const unit = inTree(entry) && parents.get(entry.topic_id);
        const row = renderTask(unit?.title && !entry.outline_title ? {...entry, outline_title: unit.title} : entry);
        if (entry.topic_id && !isPlaceholder(entry)) bindProcessingTarget(row, {kind:'topic',id:entry.topic_id},entry.title);
        pending.append(row);
      }
    }
    return display;
  }
  async function nextLearningHref() {
    const reader = parseRoute(), ticket = sequence, learner = bridge.getAccess()?.learner_id;
    if (!allowed('learn')) return null;
    const [, kind, id, leaf] = reader.path.split('/').map(decodeURIComponent);
    const pending = document.createDocumentFragment();
    let target;
    const courseOrigin = reader.params.get('course_scope') || reader.params.get('course');
    if (kind === 'banks' && !courseOrigin) {
      const key = JSON.stringify([learner, reader.subjectId, id]);
      const read = readBankGroups.get(key) || new Set();
      await training.renderPending(pending, id, reader.params.get('root'), (task, view) => {
        if (task.type === 'Review') return continuationEntry(task, view, bankReview(reader) && sameCompletedReview(task, reader));
        // A bank can contain read-only groups with no server completion record.
        if (!bankReview(reader) && task.id === leaf && task.question_count === 0) read.add(leaf);
        return continuationEntry(task, view, (!bankReview(reader) && task.id === leaf) || read.has(task.id));
      }, {includeReviews: reader.params.get('focus') === '1' || bankReview(reader)});
      if (ticket === sequence && learner === bridge.getAccess()?.learner_id) readBankGroups.set(key, read);
      target = pending.querySelector('[data-next-href]')?.dataset.nextHref;
    } else {
      const course = courseOrigin || [catalog?.courses.find(item => item.id === selectedCourse), ...(catalog?.courses || [])]
        .find(item => item?.outline?.some(unit => unit.topic_ids.includes(id)))?.id || selectedCourse;
      if (!course) return null;
      const rootId = courseOrigin ? reader.params.get('root') : course === selectedCourse ? selectedRoot : null;
      const data = await dashboard(course, null, rootId, {fresh: true});
      const paused = focusPausedTopics(reader.params.get('focus') === '1' ? focusPausedTopicsKey() : null);
      renderCoursePending(pending, data, task => continuationEntry(task, {}, paused.has(task.topic_id) ||
        (kind === 'topic' ? task.topic_id === id && task.type === 'Lesson' : sameCompletedReview(task, reader))));
      const href = pending.querySelector('[data-next-href]')?.dataset.nextHref;
      if (href) target = localHref(href, course, rootId);
    }
    if (ticket !== sequence || learner !== bridge.getAccess()?.learner_id || !allowed('learn')) return null;
    return target ? localHref(target) : null;
  }
  function sameCompletedReview(task, reader) {
    const target = taskStartTarget(task, {});
    if (!target) return false;
    const route = parsePlatformRoute(target);
    return route.path === reader.path && ['session', 'question', 'attempt'].every(key =>
      !route.params.has(key) || route.params.get(key) === reader.params.get(key)) &&
      (!route.params.has('card') || bankReview(reader) || route.params.get('card') === reader.params.get('card'));
  }
  function continuationEntry(task, view, excluded) {
    const entry = node('div');
    entry.dataset.taskId = task.id;
    if (!excluded && !task.preview_completed && task.presentation !== 'draft' && !taskBlocked(task) && !task.maintenance && !task.cooldown_until) {
      const href = taskStartTarget(task, view);
      if (href) entry.dataset.nextHref = href;
    }
    return entry;
  }
  const entryText = (zh, en) => getLanguage() === 'en' ? en : zh;
  const entryMode = mode => mode === 'inline' ? entryText('随文卡片', 'Inline cards')
    : mode === 'reading' ? entryText('渐进阅读', 'Progressive reading') : entryText('独立主题', 'Standalone topic');
  const placementName = choice => choice === 'inline' ? entryText('A 内联补充', 'A · Inline supplement')
    : entryText('B 独立主题', 'B · Standalone topic');
  const entryLabel = entry => entry.adaptive && !entry.pending && ['inline', 'lesson'].includes(entry.mode)
    ? entryText('我的选择 · ', 'My choice · ') + placementName(entry.mode) : entryMode(entry.mode);
  const entryHome = id => subjectHref(currentRoute.subjectId, catalogPath('courses', id));
  const entryBack = id => link(entryText('返回课程', 'Back to course'), entryHome(id), 'textButton');

  function topicCourseEntry({path, params}) {
    const match = path.match(/^\/topic\/([^/]+)$/);
    if (!match || params.has('bank')) return null;
    const topic = decodeURIComponent(match[1]);
    const scope = params.get('course_scope') || params.get('course_id');
    const projected = items => items?.find(item => item.id === topic)?.course_entry;
    let entry = projected(bridge.getAccess()?.topics) || projected(catalog?.topics);
    if (!entry) {
      for (const course of catalog?.courses || []) {
        if (scope && course.id !== scope) continue;
        entry = course.course_entry?.topic_id === topic ? course.course_entry : projected(course.topics);
        if (entry) break;
      }
    }
    if (!entry?.course_id || entry.pending || (scope && scope !== entry.course_id)) return null;
    return {...entry, topic_id: topic};
  }

  function entryTopicPath(entry, study = false) {
    const params = new URLSearchParams(isTopicPage(currentRoute.path) ? currentRoute.params : undefined);
    params.set('course_scope', entry.course_id);
    if (study) params.set('study', '1');
    return '/topic/' + encode(entry.topic_id) + '?' + params;
  }

  function entryStudyAction(entry, actions) {
    if (!allowed('learn') || entry.pending) return;
    if (entry.can_learn === true) {
      actions.append(link(entryText('开始学习', 'Start learning'), entryTopicPath(entry, true), 'primaryButton'));
    } else {
      actions.append(node('span', 'courseEntryNote', entryText('请先完成前置学习。', 'Complete the prerequisites first.')));
      if (allowed('free_topic_learning') && !bridge.getAccess().free_topic_learning_enabled) {
        actions.append(link(entryText('自由学习设置', 'Study without prerequisites in Settings'), '/settings', 'textButton'));
      }
    }
  }

  function courseEntryPanel(data, ticket) {
    const entry = data.course_entry;
    const panel = node('section', 'courseEntryPanel');
    const heading = node('div', 'courseEntryHeading');
    heading.append(node('span', 'courseEntryLabel', entryLabel(entry)), node('h2', '', entry.title));
    const actions = node('div', 'courseEntryActions');
    panel.append(heading);
    if (entry.adaptive && entry.pending) {
      const steps = node('ol', 'placementSteps');
      const labels = [entryText('阅读', 'Read'), entryText('AI 建议', 'AI recommendation'), entryText('本人确认', 'You decide')];
      const stage = entry.has_proposal ? 2 : entry.page_count > 0 && entry.read_count === entry.page_count ? 1 : 0;
      labels.forEach((label, index) => {
        const item = node('li', '', label);
        if (index === stage) item.setAttribute('aria-current', 'step');
        steps.append(item);
      });
      panel.append(steps, node('p', 'courseEntryNote', entryText(
        '读完全文后，你可以根据 AI 建议选择学习方式。确认前，训练和知识图谱保持不变。',
        'Read the full text, then review the AI recommendation. Your training and graph stay the same until you confirm.')));
    }
    panel.append(actions);
    if (entry.pending) {
      if (progressive.enabled()) {
        const owner = bridge.getAccess()?.learner_id;
        const current = () => ticket === sequence && !bridge.getIdentityProblem() &&
          owner === bridge.getAccess()?.learner_id && panel.isConnected;
        const label = !entry.adaptive ? entryText('加入队列并阅读', 'Add to queue and read')
          : entry.read_count > 0 ? entryText('继续阅读', 'Continue reading') : entryText('开始阅读', 'Start reading');
        const open = control(label, 'primaryButton', () => read(false));
        const review = entry.adaptive && entry.has_proposal &&
          control(entryText('重看 AI 建议', 'Review AI recommendation'), 'secondaryButton', () => read(true));
        async function read(reopen) {
          if (!current() || open.disabled) return;
          open.disabled = true;
          if (review) review.disabled = true;
          panel.querySelector('.fieldError')?.remove();
          try { await progressive.openCourseReading(entry, current, reopen); }
          catch (error) {
            if (current()) {
              const message = node('p', 'fieldError', translateMessage(error.message));
              message.setAttribute('role', 'alert');
              panel.append(message);
            }
          } finally {
            open.disabled = false;
            if (review) review.disabled = false;
          }
        }
        actions.append(open);
        if (review) actions.append(review);
        if (entry.adaptive && entry.page_count > 0) actions.append(readCount(entry));
      } else {
        actions.append(link(entryText('在设置中开启渐进学习', 'Enable progressive reading in Settings'),
          '/settings', 'primaryButton'));
      }
    } else {
      actions.append(link(entryText('查看正文和卡片', 'Read and browse cards'), entryTopicPath(entry), 'secondaryButton'));
      entryStudyAction(entry, actions);
    }
    if (data.topics?.length) {
      actions.append(control(t('portal.knowledge.map.93'), 'textButton', () => openGraph(data)));
    }
    const others = data.course_alternatives?.filter(course => course.id && course.id !== entry.course_id);
    if (others?.length) {
      const alternatives = node('nav', 'courseEntryAlternatives');
      const label = entryText('切换课程', 'Switch course');
      alternatives.setAttribute('aria-label', label);
      alternatives.append(node('span', '', label));
      for (const course of others) alternatives.append(link(course.title, catalogPath('courses', course.id), 'textButton'));
      panel.append(alternatives);
    }
    return panel;
  }

  function entryCardReader(cards) {
    const deck = node('section', 'courseEntryDeck');
    const header = node('div', 'courseEntryHeading');
    const position = node('span', 'courseEntryNote');
    header.append(node('h2', '', entryText('卡片', 'Cards')), position);
    const body = node('div', 'courseEntryCard');
    body.setAttribute('aria-live', 'polite');
    const nav = node('div', 'courseEntryActions');
    let index = 0, back = false;
    const previous = control(entryText('上一张', 'Previous card'), 'secondaryButton', () => show(index - 1));
    const flip = control('', 'primaryButton', () => show(index, !back));
    const next = control(entryText('下一张', 'Next card'), 'secondaryButton', () => show(index + 1));
    nav.append(previous, flip, next);
    deck.append(header, body, nav);
    function show(number, answer = false) {
      index = number;
      back = answer;
      const card = cards[index];
      const count = new Set(card.point_ids).size;
      const points = count > 1 ? entryText('打包复习卡 · ' + count + ' 个记忆点', 'Review bundle · ' + count + ' points')
        : count === 1 ? entryText('单点卡 · 1 个记忆点', 'Single-point card · 1 point') : entryText('卡片', 'Card');
      position.textContent = (index + 1) + ' / ' + cards.length;
      const label = back ? entryText('解析', 'Explanation') : card.title || entryText('题目', 'Question');
      body.replaceChildren(node('span', 'courseEntryLabel', points), node('h3', '', label),
        back ? (card.explanation_html ? staticReadingContent(card.explanation_html) :
          node('p', '', t('portal.no.explanation.is.available.for.this.question.86')))
          : staticReadingContent(card.html, card.options || []));
      previous.disabled = index === 0;
      next.disabled = index === cards.length - 1;
      flip.textContent = back ? entryText('返回题面', 'Show question') : entryText('翻面看解析', 'Show explanation');
    }
    show(0);
    return deck;
  }

  async function renderCourseEntry(entry, ticket) {
    const owner = bridge.getAccess()?.learner_id;
    const data = await call('course-entry?' + query({topic_id: entry.topic_id, course_id: entry.course_id}), {fresh: true});
    if (ticket !== sequence || owner !== bridge.getAccess()?.learner_id) return;
    if (data.topic_id !== entry.topic_id || data.course_id !== entry.course_id || data.pending) {
      throw new Error(t('portal.content.unavailable.26'));
    }
    document.title = pageTitle(data.title);
    mathStyle(data.math_css);
    const article = node('article', 'courseEntryReader');
    const actions = node('div', 'courseEntryActions');
    actions.append(entryBack(data.course_id));
    entryStudyAction(data, actions);
    article.append(actions, node('h1', '', data.title),
      node('p', 'courseEntryNote', entryLabel(data) + ' · ' +
        entryText('只读浏览，不计入成绩。', 'Read only. Browsing does not affect your score.')));
    for (const block of data.body) {
      const section = node('section', 'courseEntryText');
      if (block.title && block.title !== data.title) section.append(node('h2', '', readingBlockTitle(block)));
      section.append(staticReadingContent(block.html));
      article.append(section);
    }
    if (data.cards.length) article.append(entryCardReader(data.cards));
    root.replaceChildren(article);
    bridge.noteTopic(data.topic_id, currentRoute.subjectId, data.course_id);
  }

  const entryWrites = new Set();
  function courseEntrySession(entry) {
    const {topic_id, course_id, version} = entry;
    const ticket = sequence, owner = bridge.getAccess()?.learner_id, subject = currentRoute?.subjectId;
    const scope = taskCourse(currentRoute);
    if (!topic_id || !course_id || !version || !owner || !subject || !allowed('learn') ||
        (scope && scope !== course_id)) return null;
    const active = () => ticket === sequence && owner === bridge.getAccess()?.learner_id &&
      subject === currentRoute?.subjectId && scope === taskCourse(currentRoute) &&
      !bridge.getIdentityProblem() && allowed('learn');
    const key = action => JSON.stringify([owner, subject, course_id, topic_id, version, action]);
    const post = (action, fields = {}) => scopedRequest('course-entry?' + query({course_id, topic_id}),
      {method: 'POST', body: {action, version, ...fields}}, subject);
    async function returnToCourse(current = active) {
      const access = await bridge.request('access', {fresh: true});
      if (!current() || access?.learner_id !== owner) return;
      bridge.setAccess(access);
      navigate(entryHome(course_id), true);
    }
    return {active, key, post, returnToCourse};
  }

  function clearCourseEntryCaches() {
    catalogPicker.reset();
    catalog = null;
    dashboards.clear();
    answerCache.clear();
    focusMode.invalidateNext();
  }

  function courseEntryFooter(entry, action, onConfirmed) {
    const session = courseEntrySession(entry);
    if (!session) return null;
    const {topic_id, course_id} = entry;
    const promote = action === 'promote';
    const footer = node('div', 'courseEntryActions');
    if (action === 'incomplete') {
      footer.append(node('span', 'courseEntryNote', entryText(
        '请返回课程，重新将全文加入阅读队列。', 'Return to the course to add the full text to your reading queue.')),
        entryBack(course_id));
      return footer;
    }
    const done = () => {
      footer.replaceChildren();
      if (!promote) footer.append(node('span', 'courseEntryNote', entryText('已确认阅读', 'Reading confirmed')));
      footer.append(entryBack(course_id));
    };
    if (promote ? !entry.pending : entry.confirmed) {
      done();
      return footer;
    }
    const key = session.key(action), {active} = session;
    const caption = promote ? entryText('确认纳入知识图谱', 'Add to knowledge graph')
      : entryText('确认已读', 'Mark as read');
    const button = control(caption, 'primaryButton', async () => {
      if (!active() || !footer.isConnected || entryWrites.has(key) || button.disabled) return;
      entryWrites.add(key);
      button.disabled = true;
      button.dataset.navAvailable = 'false';
      footer.querySelector('.fieldError')?.remove();
      try {
        const updated = await session.post(action);
        if (!active()) return;
        if (updated?.course_id !== course_id || updated.topic_id !== topic_id ||
            (promote ? updated.pending !== false : updated.confirmed !== true)) {
          throw new Error(entryText('未能确认，请刷新后重试。', 'Unable to confirm. Refresh and try again.'));
        }
        clearCourseEntryCaches();
        done();
        if (!promote) {
          onConfirmed();
          return;
        }
        await session.returnToCourse();
      } catch (error) {
        if (active() && footer.isConnected) {
          const message = node('span', 'fieldError', translateMessage(error.message));
          message.setAttribute('role', 'alert');
          footer.append(message);
        }
      } finally {
        entryWrites.delete(key);
        button.disabled = false;
        button.dataset.navAvailable = 'true';
      }
    });
    footer.append(button);
    return footer;
  }

  function readCount({read_count: read, page_count: total}) {
    const count = node('span', 'courseEntryNote placementCount',
      entryText(`已读 ${read} / ${total} 页`, `${read} / ${total} pages read`));
    const progress = node('progress');
    progress.max = total;
    progress.value = read;
    progress.setAttribute('aria-hidden', 'true');
    count.prepend(progress);
    return count;
  }

  function placementOptions(entry, proposal, confirm) {
    const {choice, prerequisites, node_count: nodes, edge_count: edges, examples, model,
      inline_cards: inlineCards, lesson_cards: lessonCards, practices} = proposal;
    const host = proposal.host_title || entry.host_title;
    const reasons = getLanguage() === 'en' ? proposal.reasons_en : proposal.reasons;
    if (!proposal.proposal_id || !['inline', 'lesson'].includes(choice) || !host || !Array.isArray(reasons) ||
        !reasons.length || !Array.isArray(prerequisites) || !model ||
        ![nodes, edges, inlineCards, lessonCards, practices, examples].every(n => Number.isInteger(n) && n >= 0)) {
      throw new Error(entryText('建议不完整，请重试。', 'The recommendation is incomplete. Please retry.'));
    }
    const graph = (n, e) => entryText(`${n} 个节点 · ${e} 条边`, `${n} nodes · ${e} edges`);
    const header = node('header', 'placementAdvice');
    const heading = node('h2', '', entryText('AI 建议采用 ', 'AI recommends ') + placementName(choice));
    heading.tabIndex = -1;
    const points = node('ul');
    for (const reason of reasons) points.append(node('li', '', reason));
    const details = node('details', 'courseEntryNote');
    details.append(node('summary', '', entryText('建议是怎么得出的？', 'How was this recommendation made?')),
      node('p', '', entryText(
        `本地模型 ${model} 参考了本课程中 ${examples} 个编排示例，比较正文与可见图谱中的先修关系。模型不读取答案或你的作答记录。`,
        `The local ${model} model compared the text and visible prerequisites with ${examples} examples from this course. It does not use answer keys or your responses.`)));
    header.append(heading, points, details);
    const options = node('fieldset', 'placementOptions');
    const legend = node('legend', '', entryText('选择学习方式', 'Choose how to study'));
    const baseline = node('span', 'courseEntryNote', entryText('当前图谱 · ', 'Current graph · ') + graph(nodes, edges));
    const grid = node('div', 'placementGrid');
    options.append(legend, baseline, grid);
    const submit = control('', 'primaryButton', () => confirm(selected, proposal.proposal_id));
    let selected;
    function select(value) {
      selected = value;
      submit.textContent = entryText('确认采用 ', 'Confirm ') + placementName(value);
    }
    for (const mode of ['inline', 'lesson']) {
      const inline = mode === 'inline';
      const item = node('label', 'placementOption');
      const row = node('span', 'placementHeading');
      const radio = node('input');
      radio.type = 'radio';
      radio.name = 'course-placement';
      radio.value = mode;
      radio.checked = mode === choice;
      radio.addEventListener('change', () => { if (radio.checked) select(mode); });
      row.append(radio, node('strong', '', placementName(mode)));
      if (mode === choice) row.append(node('span', 'courseEntryLabel', entryText('AI 推荐', 'AI pick')));
      item.append(row, node('span', '', inline
        ? entryText(`在「${host}」末尾补充一节正文和 ${inlineCards} 张卡片，保留原有指导和例题。`,
          `Append a section and ${inlineCards} cards to “${host}”. Keep the original guidance and worked examples.`)
        : entryText(`将「${entry.title}」单独成课，包含全文、${lessonCards} 张卡片、例题和 ${practices} 道可判分练习。`,
          `Study “${entry.title}” separately with the full text, ${lessonCards} cards, a worked example and ${practices} graded exercises.`)));
      if (!inline) item.append(node('span', 'courseEntryNote',
        entryText('须先学习 ', 'Prerequisites · ') + prerequisites.join(entryText('、', ', '))));
      const effect = node('span', 'placementEffect');
      effect.append(node('span', '', inline ? entryText('图谱不变', 'Graph unchanged') :
        entryText(`新增 1 个节点和 ${prerequisites.length} 条先修关系`, `Adds 1 node and ${prerequisites.length} prerequisite links`)),
      node('strong', '', inline ? graph(nodes, edges) : graph(nodes + 1, edges + prerequisites.length)));
      item.append(effect);
      grid.append(item);
    }
    select(choice);
    const note = node('p', 'courseEntryNote', entryText(
      '选择只对你生效。确认后仍需完成相应的先修和训练。',
      'This choice only affects you. You will still need to complete the prerequisites and training.'));
    const actions = node('div', 'courseEntryActions');
    const defer = link(entryText('暂不纳入', 'Decide later'), entryHome(entry.course_id), 'textButton');
    actions.append(submit, defer);
    return {parts: [header, options, note, actions], heading, id: proposal.proposal_id, busy(value) {
      options.disabled = submit.disabled = value;
      defer.hidden = value;
    }};
  }

  const pageVisits = new Map();
  function coursePlacement(entry, {pageId, last, firstHref, reopen}) {
    const session = courseEntrySession(entry);
    if (!session || !entry.adaptive || !entry.pending || entry.mode !== 'reading' || !pageId) return null;
    const panel = node('section', 'coursePlacement');
    const active = () => session.active() && panel.isConnected && progressive.enabled();
    const bar = node('div', 'courseEntryActions placementBar');
    const status = node('div', 'courseEntryNote', entryText('正在记录阅读进度…', 'Saving reading progress…'));
    status.setAttribute('role', 'status');
    const offer = entryText('读完，查看 AI 建议', 'Finish reading and see AI recommendation');
    const ask = control(offer, 'primaryButton', () => recommend());
    ask.disabled = true;
    const output = node('div', 'placementResult');
    const issue = node('div', 'courseEntryActions placementError');
    issue.setAttribute('role', 'alert');
    bar.append(status);
    if (last) bar.append(ask);
    bar.append(entryBack(entry.course_id));
    panel.append(bar, output, issue);
    let visited = false, busy = false, options, saved = false;
    function fail(error) {
      if (saved) {
        issue.replaceChildren(node('span', 'fieldError', entryText(
          '选择已保存。请返回课程刷新学习安排。', 'Your choice is saved. Return to the course to refresh your study plan.')));
        return;
      }
      const messages = {
        reading_incomplete: entryText('还有正文页未读，请读完后再查看建议。', 'Read all remaining pages before requesting a recommendation.'),
        reading_required: entryText('请返回课程，重新将全文加入阅读队列。', 'Return to the course to add the full text to your reading queue.'),
        reading_page_unknown: entryText('未找到本页，请返回课程重新打开。', 'This page is unavailable. Reopen the text from the course.'),
        reading_changed: entryText('正文已更新，请返回课程重新阅读。', 'The text has changed. Return to the course to read the new version.'),
        placement_changed: entryText('图谱或内容有变化，请重新获取建议。', 'The graph or text has changed. Please request a new recommendation.'),
        placement_decided: entryText('你已经确认过学习方式，请返回课程查看。', 'Your choice was already saved. Return to the course to see it.'),
        placement_unavailable: entryText('暂时无法生成建议。阅读进度已保存，请稍后重试。',
          'A recommendation is temporarily unavailable. Your reading progress is saved. Please try again later.'),
        inline_progress_conflict: entryText('现有进度无法合并。你可以选择独立主题或暂不纳入。',
          'Your current progress cannot be merged. You can choose a standalone topic or decide later.'),
        inline_progress_busy: entryText('请先完成当前任务或解除暂停，再尝试内联补充。',
          'Finish or resume the current task before adding an inline supplement.'),
      };
      issue.replaceChildren(node('span', 'fieldError', messages[error.code] || translateMessage(error.message)));
      if (error.code === 'reading_incomplete') {
        issue.append(link(entryText('回到第一页', 'Go to the first page'), firstHref, 'textButton'));
      }
      if (error.code === 'placement_decided') clearCourseEntryCaches();
      if (['reading_required', 'reading_page_unknown', 'reading_changed', 'placement_decided'].includes(error.code)) {
        ask.hidden = true;
      }
      if (ask.hidden || error.code === 'placement_changed' || error.code === 'reading_incomplete') {
        output.replaceChildren();
        options = null;
        bar.hidden = false;
      }
    }
    async function visit() {
      if (!active() || busy || visited) return;
      busy = true;
      issue.replaceChildren();
      const key = session.key(['visit', pageId]);
      try {
        // A refresh of the same page can overlap its first save. Share that result.
        if (!pageVisits.has(key)) pageVisits.set(key, session.post('visit', {page_id: pageId})
          .finally(() => pageVisits.delete(key)));
        const progress = await pageVisits.get(key);
        if (!active()) return;
        if (!Number.isInteger(progress?.read_count) || !Number.isInteger(progress.page_count) ||
            progress.read_count < 1 || progress.page_count < progress.read_count) {
          throw new Error(entryText('未能记录本页。', 'Could not save this page.'));
        }
        visited = true;
        status.replaceChildren(readCount(progress));
        ask.disabled = false;
      } catch (error) {
        if (!active()) return;
        status.textContent = entryText('本页进度未确认', 'Progress not confirmed');
        fail(error);
        if (!ask.hidden) issue.append(control(entryText('重新记录本页', 'Retry saving this page'), 'secondaryButton', visit));
      } finally { busy = false; }
      if (visited && last && reopen) await recommend();
    }
    async function recommend() {
      if (!active() || !last || !visited || busy || options || saved || ask.hidden) return;
      busy = ask.disabled = true;
      ask.textContent = entryText('正在比较两种方案…', 'Comparing both options…');
      issue.replaceChildren();
      try {
        const proposal = await session.post('recommend');
        if (!active()) return;
        options = placementOptions(entry, proposal, place);
        bar.hidden = true;
        output.replaceChildren(...options.parts);
        options.heading.focus({preventScroll: true});
        options.heading.scrollIntoView({block: 'start'});
      } catch (error) {
        if (active()) fail(error);
      } finally {
        busy = ask.disabled = false;
        ask.textContent = offer;
      }
    }
    async function place(choice, proposal_id) {
      const key = session.key('place');
      if (!active() || busy || options?.id !== proposal_id || saved || entryWrites.has(key)) return;
      busy = true;
      entryWrites.add(key);
      options.busy(true);
      issue.replaceChildren();
      try {
        const updated = await session.post('place', {choice, proposal_id});
        if (!active()) return;
        if (updated?.course_id !== entry.course_id || updated.topic_id !== entry.topic_id ||
            updated.confirmed !== true || updated.pending !== false || updated.choice !== choice) {
          throw new Error(entryText('未能核实你的选择，请返回课程查看。', 'Could not verify your choice. Check your course.'));
        }
        saved = true;
        clearCourseEntryCaches();
        output.replaceChildren(node('strong', '', entryText('已采用 ', 'Confirmed ') + placementName(choice)),
          entryBack(entry.course_id));
        await session.returnToCourse(active);
      } catch (error) {
        if (active()) fail(error);
      } finally {
        entryWrites.delete(key);
        busy = false;
        if (!saved) options?.busy(false);
      }
    }
    return {panel, visit};
  }

  function renderCourseWorkspace(data, taskId, ticket) {
    historyError = null;
    const {layout, tasks} = workspaceLayout(courseSidebar(data)); tasks.id = 'dashboardTasks';
    const rootTitle = layout.querySelector('h1,h2');
    if (rootTitle) bindProcessingTarget(rootTitle, {kind:'course',id:data.course.id,root:currentRoute.params.get('root')}, data.course.title);
    root.replaceChildren(layout);
    if (taskId) { renderAnswers(tasks, taskId, ticket); return; }
    if (data.course_entry?.course_id === data.course.id && data.course_entry.topic_id) {
      tasks.append(courseEntryPanel(data, ticket));
    }
    mountDlcSlot(tasks, 'workspace-toolbar', activeSubject, dlcMounts, {courseId: data.course.id});
    if (currentRoute.subjectId) void offerProjectReader(tasks, data.course.id, bridge, subjectHref(currentRoute.subjectId, '/project-reader'));
    const {enabled, count} = courseTopicLimitSetting();
    const pending = node("section", "incompleteTasks"); pending.setAttribute("aria-label", t("portal.pending.tasks.64"));
    const learningComplete = Boolean(data.course.end_date);
    const historyList = node("section", "completedTasks");
    historyList.id = "completedTasks";
    historyList.setAttribute("aria-label", t("portal.completed.tasks.68"));
    const showCompletedTopics = show => {
      pending.replaceChildren();
      const display = renderCoursePending(pending, data, null, show);
      if (!data.tasks.length && !display.entries.length && !data.waiting_review_count) {
        const empty = emptyBox(learningComplete ? t("portal.all.current.tasks.in.this.course.are.complete.65") : t("portal.no.tasks.are.available.to.start.we.will.check.again.shortly.66"));
        empty.append(control(t("portal.check.again.67"), "textButton", () => route()));
        pending.append(empty);
      }
      if (data.waiting_review_count) pending.append(node("p", "reviewNextDue",
        t('review.waitingCount', {count: data.waiting_review_count}) + ' · ' + t('review.nextDue', {time: apiDate(data.next_waiting_at, true)})));
      else if (data.next_review_due_at && !data.tasks.some(task => task.type === "Review")) pending.append(node("p", "reviewNextDue", t("review.nextDue", {time: apiDate(data.next_review_due_at, true)})));
      const outlineTaskIds = new Set(display.entries.filter(task => task.completed_outline).map(task => task.id));
      renderHistory(selectedDashboard() || data, historyList, {
        outlineTaskIds, showEmpty: !data.tasks.length && !learningComplete,
      });
    };
    tasks.append(taskVisibilityOptions(tasks, {hideUnavailableTopics: true, showCompletedTopics, topicLimit: enabled ? count : null}));
    const more = node("div", "historyMore"); more.id = "historyMore";
    tasks.append(pending, historyList, more); renderMore();
    waitForTasks(ticket, 0);
  }
  function renderMore(error = null) {
    const target = $("historyMore"), data = selectedDashboard(); if (!target || !data) return;
    target.replaceChildren(); historyError = error;
    if (paging) { target.append(loading(t("portal.loading.earlier.records.70"))); return; }
    if (error) target.append(node("p", "fieldError", error));
    if (data.has_more) target.append(control(error ? t("portal.retry.loading.71") : t("portal.load.earlier.records.72"), "textButton", loadMore));
  }
  async function loadMore() {
    const data = selectedDashboard(), id = selectedCourse, ticket = sequence;
    if (paging || !data?.has_more || !courseWorkspaceId(currentRoute) || currentRoute.params.has("taskId")) return;
    paging = true; renderMore(); let failure = null;
    try {
      const next = await dashboard(id, data.history_cursor);
      if (ticket !== sequence) return;
      if (next.history_revision !== data.history_revision) { dashboards.delete(id); await route(); return; }
      const merged = mergeDashboard(id, next, true);
      renderHistory(merged, $("completedTasks"), activeHistory?.view);
    } catch (error) { failure = translateMessage(error.message); }
    finally { paging = false; if (ticket === sequence) renderMore(failure); }
  }
  window.addEventListener("scroll", () => {
    clearTimeout(pageTimer); pageTimer = setTimeout(() => { if (!historyError && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1000) loadMore(); }, 100);
  }, { passive: true });
  setInterval(() => {
    if (document.hidden || !activeHistory?.target.isConnected) return;
    if (renderedDay !== dayKey(new Date())) renderHistory(activeHistory.data, activeHistory.target, activeHistory.view);
  }, 30000);
  function waitForTasks(ticket, attempt, immediate = false) {
    const delta = Date.parse(selectedDashboard()?.next_review_due_at) - Date.now();
    const delay = Number.isFinite(delta) && delta > 0 ? Math.max(500, Math.min(15000, delta + 150)) : 15000;
    clearTimeout(refreshTimer); refreshTimer = setTimeout(async () => {
      refreshTimer = null;
      if (ticket !== sequence || document.hidden) { if (ticket === sequence) waitForTasks(ticket, attempt); return; }
      try {
        const previous = selectedDashboard();
        const fresh = await dashboard(selectedCourse);
        if (ticket !== sequence) return;
        const data = mergeDashboard(selectedCourse, fresh);
        const displayed = item => [item?.tasks, item?.history, item?.course, item?.units, item?.pending_hierarchy,
          item?.planned_outline, item?.course_hierarchy_enabled, item?.completed_lessons, item?.course_entry, item?.course_alternatives];
        if (root.querySelector(".taskRefreshError") || JSON.stringify(displayed(previous)) !== JSON.stringify(displayed(data))) {
          const y = window.scrollY, expanded = expandedTask;
          renderCourseWorkspace(data, null, ticket);
          if (expanded) root.querySelector(`[data-task-id="${CSS.escape(expanded)}"] .taskToggle`)?.click();
          window.scrollTo(0, y);
        } else waitForTasks(ticket, attempt + 1);
      } catch (error) {
        if (ticket !== sequence) return;
        const target = root.querySelector(".incompleteTasks"); target?.querySelector(".taskRefreshError")?.remove();
        const message = errorBox(translateMessage(error.message), () => route(), t("portal.unable.to.check.for.new.tasks.73"));
        message.classList.add("taskRefreshError"); target?.prepend(message);
        waitForTasks(ticket, attempt + 1);
      }
    }, immediate ? 0 : delay);
  }

  async function renderAnswers(target, taskId, ticket) {
    const back = control(t("portal.back.to.learning.records.74"), "taskBackButton", () => navigate(courseHomeHref()));
    if (!allowed("review_history")) { target.replaceChildren(back, emptyBox(t("portal.review.is.not.enabled.for.your.account.please.contact.your.admini.61"))); return; }
    target.replaceChildren(back, loading(t("portal.loading.answers.75")));
    try {
      const key = answerKey(taskId, taskCourse(currentRoute));
      const result = answerCache.get(key) || await call(`tasks/${encode(taskId)}/answers`);
      if (ticket !== sequence) return;
      answerCache.set(key, result);
      mathStyle(result.math_css);
      const summary = node("article", "portalTask taskCompleted answerTaskSummary"); summary.append(taskSummary(result.task, true));
      target.replaceChildren(back, summary);
      if (!result.groups?.some((group) => group.answers?.length)) target.append(emptyBox(t("portal.no.answer.records.are.available.76")));
      for (const group of result.groups || []) {
        const section = node("section", "answerGroup"); section.append(node("h2", "answerGroupTitle", learningTitle(group.title)));
        for (const [index, answer] of (group.answers || []).entries()) section.append(answerCard(answer, index, result.task, result.content_references));
        target.append(section);
      }
    } catch (error) { if (ticket === sequence) target.replaceChildren(back, errorBox(translateMessage(error.message), () => renderAnswers(target, taskId, ticket), t("portal.unable.to.load.answers.77"))); }
  }
  function answerCard(answer, index, task, references) {
    const wrapper = node("article", "answerRecord"), head = node("div", "answerRecordHeader"), question = node("div", "answerQuestion");
    head.append(node("span", "", t("portal.questionIndex", { index: (index + 1).toLocaleString(locale()) })));
    const stem = trustedContent(answer.html, references);
    const reportContext = {course_id: task.course_id, topic_id: task.topic_id, task_id: task.id, question_id: answer.question_id};
    reportableContent(stem, reportContext, `question:${answer.question_id}`, answer.content_version);
    placeContentActions(stem, head);
    question.append(stem);
    if (answer.interaction && answer.interaction.type !== 'text') question.append(questionInput(answer.interaction,
      {id: `historyInteraction-${index}`, stem, value: answer.answer || '', disabled: true}).element);
    const meta = node("div", "answerMetadata");
    const difficulty = answer.difficulty == null ? "—" : ({ easy: t("portal.easy"), medium: t("portal.medium"), hard: t("portal.hard") }[answer.difficulty] || String(answer.difficulty));
    const elapsed = answer.elapsed_seconds == null ? "—" : t("portal.seconds", { count: Math.round(answer.elapsed_seconds).toLocaleString(locale()) });
    meta.append(node("span", "", t("portal.difficulty", { value: difficulty })), node("span", "", apiDate(answer.answered_at, true)), node("span", "", t("portal.elapsed", { value: elapsed })));
    const outcomes = { correct: t("portal.correct.80"), incorrect: t("portal.incorrect.81"), full: t("portal.full.credit.82"), full_credit: t("portal.full.credit.82"), partial: t("portal.partial.credit.83"), partial_credit: t("portal.partial.credit.83"), none: t("portal.no.credit.84"), no_credit: t("portal.no.credit.84"), unanswered: t("portal.unanswered.85") };
    const result = outcomes[answer.result] || (answer.correct === true ? t("portal.correct.80") : answer.correct === false ? t("portal.incorrect.81") : "—");
    const outcome = node("span", `answerOutcome ${answer.correct === true ? "correct" : answer.correct === false ? "incorrect" : ""}`, result); meta.append(outcome);
    const explanation = node("div", "answerExplanation"); explanation.hidden = true;
    const reference = referenceAnswer(answer); if (reference) explanation.append(reference);
    if (answer.explanation_html) explanation.append(prepareAnswerContent(reportableContent(trustedContent(answer.explanation_html, references), reportContext,
      `explanation:${answer.question_id}`, answer.content_version))); else explanation.append(node("p", "", t("portal.no.explanation.is.available.for.this.question.86")));
    if (answer.reason) explanation.append(node('p', 'feedbackReason', answer.reason));
    if (answer.correct !== true) {
      const submitted = submittedAnswer(answer, answer.answer, answer.answer == null || answer.answer === "" ? t("portal.unanswered.85") : answer.answer_display ?? answer.answer);
      submitted.classList.add('historyYourAnswer'); explanation.append(node("h3", "", t("portal.your.answer.87")), submitted);
    }
    const toggle = control(t("portal.show.explanation.88"), "answerExplanationToggle textButton", () => { explanation.hidden = !explanation.hidden; toggle.textContent = explanation.hidden ? t("portal.show.explanation.88") : t("portal.hide.explanation.89"); toggle.setAttribute("aria-expanded", String(!explanation.hidden)); }); toggle.setAttribute("aria-expanded", "false");
    question.addEventListener("click", (event) => { if (!event.target.closest("a,button")) toggle.click(); });
    wrapper.append(head, question, meta, toggle, explanation); return wrapper;
  }

  function renderCourseProgress(data, params) {
    const mode = data.course.progress_mode;
    document.title = pageTitle(data.course.title);
    const header = node('div', 'progressPageHeading'); header.append(link(t('nav.backHome'), catalogPath('courses', data.course.id, data.course.root_id), 'textButton'), node('h1', 'portalPageTitle', data.course.title));
    const details = node("section", "courseProgressSummary"); details.append(infoRow(t("portal.progress.36"), percentLabel(data.course.progress, mode)), infoRow(t("portal.start.date.37"), apiDate(data.course.start_date)), infoRow(t("portal.end.date.38"), apiDate(data.course.end_date)), infoRow(t("portal.estimated.completion.39"), apiDate(data.course.estimated_completion)), control(t("portal.view.knowledge.map.91"), "textButton", () => openGraph(data)));
    root.replaceChildren(header, details);
    const max = Math.max(0, ...(data.units || []).map((unit) => Number(unit.topic_count) || 0));
    for (const unit of data.units || []) {
      const section = node("section", "progressUnit"); section.dataset.progressId = unit.id;
      section.append(node("h2", "", t("portal.unitCount", { title: unit.title, count: Number(unit.topic_count).toLocaleString(locale()) })), unitBar(unit, max, mode));
      for (const topic of (data.topics || []).filter((topic) => topic.unit_id === unit.id || unit.topic_ids?.includes(topic.id))) {
        const row = node("div", "progressTopic"); row.dataset.progressId = topic.id;
        row.append(topic.status === 'read_only' ? link(topic.title, `/topic/${encode(topic.id)}`) : node("span", "", topic.title),
          node("span", "", topic.status === 'read_only' ? '可阅读 · 暂不可训练' : statusNames[topic.status] || "—"), node("span", "", percentLabel(topic.progress, mode)));
        if (bridge.getAccess()?.is_admin) row.append(link(t('admin.allBlocks'), `/topic/${encode(topic.id)}/content`, 'textButton'));
        if (topic.id === params.get("topicId")) row.classList.add("highlighted"); section.append(row);
      }
      root.append(section);
    }
    if (!data.units?.length) root.append(emptyBox(t("portal.course.units.are.not.available.yet.34")));
  }

  const graphDialog = node("dialog", "graphDialog"); graphDialog.setAttribute("aria-label", t("portal.course.knowledge.map.92"));
  const graphHeading = node("div", "dialogHeading"), graphTitle = node("h2", "", t("portal.knowledge.map.93")), graphContent = node("div", "graphContent");
  const graphClose = control("×", "iconButton", () => graphDialog.close()); graphClose.setAttribute("aria-label", t("portal.close.knowledge.map.94"));
  graphHeading.append(graphTitle, graphClose); graphDialog.append(graphHeading, graphContent); document.body.append(graphDialog);
  let graphRequest = 0, disposeGraph;
  graphDialog.addEventListener("close", () => {
    if (graphDialog.open) return;
    disposeGraph?.(); disposeGraph = null;
    graphContent.replaceChildren();
    document.body.classList.remove("portalModalOpen"); window.scrollTo(0, graphScroll);
  });
  function loadCourseProgress(courseId, subjectId) {
    return scopedRequest('graphs/' + encode(courseId) + '?progress=1', {timeout: 45000, fresh: true}, subjectId);
  }
  async function courseGraphData(data, subjectId) {
    const {id, root_id: rootId} = data.course;
    const path = 'graphs/' + encode(id) + (rootId ? '?root_id=' + encode(rootId) : '');
    // Standalone graphs, banks and previews do not carry the course topic list.
    if (!Array.isArray(data.topics) || !canViewPersonalReport(bridge.getAccess()) || !allowed('learn')) {
      return scopedRequest(path, undefined, subjectId);
    }
    const [{courseGraphWithProgress}, graph, section] = await Promise.all([
      import('./learning-map.js?v=3d9c716ff6acc397'),
      loadCourseProgress(id, subjectId),
      rootId ? scopedRequest(path, {fresh: true, timeout: 45000}, subjectId) : null,
    ]);
    if (graph.course_id !== id || (subjectId && graph.subject_id !== subjectId)) throw Error(t('map.error'));
    return courseGraphWithProgress(graph, section, data.tasks);
  }
  async function openGraph(data, sourceSubject = null) {
    disposeGraph?.(); disposeGraph = null;
    const request = ++graphRequest, ticket = sequence, learner = bridge.getAccess()?.learner_id;
    const current = () => request === graphRequest && ticket === sequence && learner === bridge.getAccess()?.learner_id && graphDialog.open;
    hidePopovers(); graphScroll = window.scrollY; graphTitle.textContent = t("portal.graphTitle", { title: data.course.title });
    graphContent.replaceChildren(loading(t("portal.initializing.95"))); graphDialog.showModal(); document.body.classList.add("portalModalOpen");
    try {
      const graph = await courseGraphData(data, sourceSubject || currentRoute?.subjectId);
      if (!current()) return;
      disposeGraph = renderCourseGraph(graphContent, graph, {language: getLanguage(), units: data.units, bindProcessingTarget, onOpenNode: item => {
        const rootParam = item.member !== false && item.bank_id === data.course.id && data.course.root_id ? '?root=' + encode(data.course.root_id) : '';
        const destination = (item.href || `/topic/${encode(item.topic_id)}`) + rootParam;
        graphDialog.close(); navigate(sourceSubject ? sourceHref(sourceSubject, destination.replace(/^#/, ''), 'courses') : destination);
      }});
    } catch (error) {
      if (current()) graphContent.replaceChildren(errorBox(error.message, () => { graphDialog.close(); openGraph(data, sourceSubject); }));
    }
  }

  function renderHelp() {
    const article = node("article", "guidePage"), body = node("div", "guideBody courseContent");
    const questions = [
      [t("portal.is.my.progress.saved.99"), t("portal.progress.is.saved.automatically.guests.should.continue.in.the.sam.100")],
      [t("portal.how.do.i.use.demo.browsing.101"), t("portal.as.a.guest.select.demo.browsing.beside.your.avatar.to.fill.answer.102")],
      [t("portal.what.does.reset.clear.103"), t("portal.as.a.guest.click.the.yellow.reset.button.beside.a.lesson.to.clear.104")],
      [t("portal.what.if.i.find.a.problem.or.need.help.105"), t("portal.see.guide.for.learning.instructions.to.report.a.question.or.expla.106")],
    ];
    for (const [question, answer] of questions) body.append(node("h2", "", question), node("p", "", answer));
    body.append(link(t("portal.view.guide.107"), "#/guide"));
    article.append(node("h1", "portalPageTitle", t("portal.q.a.108")), body); root.replaceChildren(article);
  }
  async function renderGuide(ticket) {
    guideLoaded = false; guideVersion = null;
    const article = node("article", "guidePage"), heading = node("h1", "portalPageTitle", t("portal.guide.109")), notice = node("div", "guideNotice"), body = node("div", "guideBody courseContent"), updated = node("p", "guideUpdated");
    notice.id = "guideNotice"; body.id = "guideBody"; updated.id = "guideUpdated";
    body.append(loading(t("portal.loading.guide.110")));
    article.append(heading, notice, body, updated);
    const csGuide = currentRoute.subjectId === 'cs';
    const canSendFeedback = csGuide && canSendIdeaFeedback();
    if (csGuide) article.append(renderIdeaSetupSection(canSendFeedback));
    root.replaceChildren(article);
    await Promise.all([updateGuide(ticket), canSendFeedback && installGuideFeedback(ticket)]);
  }
  async function installGuideFeedback(ticket) {
    const owner = bridge.getAccess()?.learner_id;
    const hosts = Object.entries(ideaFeedback).map(([kind, mode]) => [$(ideaFeedbackId(kind) + '-composer'), mode]);
    try {
      await loadChat();
    } catch (error) {
      if (ticket === sequence) hosts[0][0].replaceChildren(errorBox(error.message, () => installGuideFeedback(ticket)));
      return;
    }
    if (ticket !== sequence || owner !== bridge.getAccess()?.learner_id) return;
    const thread = {id: 'main:' + owner, learner_id: owner, is_main: true};
    for (const [host, mode] of hosts) {
      host.replaceChildren();
      installHelpComposer(host, thread, ticket, () => { void refreshHelpSummary(true); }, mode);
    }
  }
  async function guideContent(html, ticket, subjectId) {
    const template = document.createElement('template'); template.innerHTML = html || '';
    const urls = [], assets = new Map();
    try {
      if (subjectId) {
        const origin = new URL(bridge.getApiOrigin()).origin;
        const prefix = `/subject-guide-assets/${encode(subjectId)}/`;
        await Promise.all([...template.content.querySelectorAll('img[src],a[href]')].map(async item => {
          const attribute = item.tagName === 'IMG' ? 'src' : 'href';
          const url = new URL(item.getAttribute(attribute), origin);
          // External images/links retain their normal URL. Credentials are only
          // sent through the exact, subject-scoped trusted asset transport.
          if (url.origin !== origin || !url.pathname.startsWith(prefix)) return;
          if (!assets.has(url.href)) assets.set(url.href, bridge.fetchGuideAsset(url.href, subjectId).then(blob => {
            const local = URL.createObjectURL(blob); urls.push(local); return local;
          }));
          if (attribute === 'src') item.dataset.noteImageSource = url.href;
          item.setAttribute(attribute, await assets.get(url.href));
          if (attribute === 'href') item.setAttribute('download', decodeURIComponent(url.pathname.split('/').at(-1)));
        }));
      }
      if (ticket !== sequence) throw new Error('stale guide');
      releaseGuideAssets(); guideObjectUrls = urls;
      return template.content;
    } catch (error) {
      // Wait for all started downloads before revoking their temporary URLs.
      await Promise.allSettled(assets.values());
      for (const url of urls) URL.revokeObjectURL(url);
      throw error;
    }
  }
  async function updateGuide(ticket) {
    clearTimeout(refreshTimer); refreshTimer = null;
    try {
      const result = await call("guide"); if (ticket !== sequence || currentRoute?.path !== "/guide") return;
      const body = $("guideBody"), notice = $("guideNotice");
      if (result.status === "unavailable") throw new Error(result.message ? translateMessage(result.message) : t("portal.the.guide.is.temporarily.unavailable.111"));
      notice.replaceChildren();
      if (!guideLoaded || guideVersion !== result.version) {
        const y = window.scrollY;
        if (result.status === "empty") {
          releaseGuideAssets();
          body.replaceChildren();
          if (currentRoute.subjectId !== 'cs') body.append(emptyBox(t("portal.the.guide.has.not.been.written.yet.112")));
        }
        else if (result.status === "ready") {
          const fragment = await guideContent(result.html, ticket, currentRoute.subjectId);
          if (ticket !== sequence) return;
          body.replaceChildren(fragment);
          prepareMathContent(body);
          enhanceMarkdownOutline(body, {expanded: guideExpansion,
            keyPrefix: `guide:${bridge.getAccess()?.learner_id}:${currentRoute.subjectId}`});
          mountCodeBlocks(body);
          attachSourceAssist(body);
          mathStyle(result.math_css, "guideMathStyle");
        }
        else throw new Error(t("portal.the.guide.returned.an.unrecognized.status.113"));
        guideVersion = result.version; guideLoaded = true; window.scrollTo(0, y);
      }
      $("guideUpdated").textContent = result.modified_at ? t("portal.updatedAt", { date: apiDate(result.modified_at, true) }) : "";
    } catch (error) {
      if (ticket !== sequence) return;
      if (error.status === 401 || error.status === 403) { releaseGuideAssets(); guideLoaded = false; }
      if (!guideLoaded) $("guideBody")?.replaceChildren();
      $("guideNotice")?.replaceChildren(errorBox(translateMessage(error.message), () => updateGuide(ticket), t("portal.unable.to.update.the.guide.114")));
    } finally { if (ticket === sequence && currentRoute?.path === "/guide") refreshTimer = setTimeout(() => { if (document.hidden) updateGuideLater(ticket); else updateGuide(ticket); }, 5000); }
  }
  function updateGuideLater(ticket) { if (ticket === sequence) refreshTimer = setTimeout(() => updateGuide(ticket), 5000); }

  function renderCorrectionSettings() {
    const settings = contentReporting.settings;
    const group = node('div', 'reportSettings');
    const options = node('fieldset', 'reportSettingOptions');
    const checkbox = (key, label) => {
      const input = node('input');
      input.type = 'checkbox'; input.checked = settings[key];
      const field = node('label', 'courseHierarchySetting');
      field.append(input, document.createTextNode(t(label)));
      input.addEventListener('change', () => {
        contentReporting.updateSettings({[key]: input.checked});
        options.disabled = !contentReporting.settings.enabled;
      });
      return field;
    };
    options.disabled = !settings.enabled;
    options.setAttribute('aria-label', t('portal.selectionReportSettings'));
    const shortcut = node('select');
    shortcut.id = 'selectionReportShortcut';
    for (const [value, label] of correctionShortcuts) {
      const option = node('option', '', label || t('portal.selectionReportShortcutOff'));
      option.value = value; shortcut.append(option);
    }
    shortcut.value = settings.shortcut;
    shortcut.addEventListener('change', () => contentReporting.updateSettings({shortcut: shortcut.value}));
    const shortcutLabel = node('label', '', t('portal.selectionReportShortcut'));
    shortcutLabel.htmlFor = shortcut.id;
    const hint = node('p', 'fieldHint', t('portal.selectionReportShortcutHint'));
    hint.id = 'selectionReportShortcutHint';
    shortcut.setAttribute('aria-describedby', hint.id);
    options.append(checkbox('focus', 'portal.selectionReportFocus'), checkbox('prompt', 'portal.selectionReportPrompt'),
      shortcutLabel, shortcut, hint);
    group.append(checkbox('enabled', 'portal.selectionReportEnabled'), options);
    return group;
  }

  function renderPageStyle() {
    const page = node('section', 'settingsPage pageStyleSettings');
    page.append(link(t('nav.settings'), '#/settings', 'textButton'), node('h1', 'portalPageTitle', t('pageStyle.title')));
    const group = node('fieldset', 'styleGroup');
    group.append(node('legend', '', t('pageStyle.general')), node('p', 'fieldHint', t('pageStyle.hint')));
    const status = node('p', 'fieldHint'); status.setAttribute('role', 'status');
    const settings = window.pageStyle;
    const choices = {
      theme: ['system', 'light', 'dark'].map(value => [value, t('pageStyle.' + value)]),
      font: ['default', 'sans', 'serif'].map(value => [value, t('pageStyle.font.' + value)]),
      size: Array.from({length: 9}, (_, index) => String(85 + index * 5)).map(value => [value, value + '%']),
    };
    function result(saved) { status.textContent = t(saved ? 'pageStyle.saved' : 'pageStyle.saveFailed'); }
    for (const [field, values] of Object.entries(choices)) {
      const label = node('label', 'styleField');
      const select = node('select'); select.id = 'pageStyle-' + field; select.dataset.pageStyle = field;
      for (const [value, text] of values) select.add(new Option(text, value));
      select.value = settings.get()[field];
      select.addEventListener('change', () => result(settings.update({[field]: select.value})));
      label.append(node('span', '', t('pageStyle.' + field)), select); group.append(label);
    }
    group.append(control(t('pageStyle.reset'), 'secondaryButton', () => result(settings.reset())), status);
    page.append(group, readingStyleSettings('default'), readingStyleSettings('literature'));
    root.replaceChildren(page);
  }

  async function renderSettings() {
    const ticket = sequence;
    const trainingPreferences = allowed('training_self_rating') ? await call('training/preferences') : null;
    const paperPreferences = await call('review-papers/preferences');
    if (ticket !== sequence) return;
    const page = node("section", "settingsPage"), form = node("form", "profileForm");
    page.append(node("h1", "portalPageTitle", t("portal.settings.115")),
      link(t("pageStyle.title"), "#/settings/page-style", "secondaryButton pageStyleCategory"));
    page.append(link(getLanguage() === 'en' ? 'Data' : '数据', '#/settings/data', 'secondaryButton'));
    if (bridge.getAccess()?.role === 'account') page.append(link(getLanguage() === 'en' ? 'Knowledge Clipper' : '零碎知识简藏', '#/settings/knowledge-clipper', 'secondaryButton'));
    const displayLabel = node("label", "", t("portal.display.name.116")), display = node("input"); display.id = "profileDisplayName"; displayLabel.htmlFor = display.id; const defaultGuestName = bridge.getAccess()?.role === "guest" && (!profile.display_name || profile.display_name === "游客"); display.value = defaultGuestName ? t("portal.guest.12") : profile.display_name || ""; display.maxLength = 100; display.required = true;
    const zoneLabel = node("label", "", t("portal.time.zone.117")), zone = node("input"); zone.id = "profileTimezone"; zoneLabel.htmlFor = zone.id; zone.value = timezone(); zone.required = true;
    const zones = [...new Set([timezone(), 'UTC', ...(Intl.supportedValuesOf?.('timeZone') || [])])];
    setInputCompletions(zone, () => zones, {whole: true});
    const hint = node("p", "fieldHint", t("portal.history.dates.completion.times.and.answer.times.use.this.time.zon.118")), status = node("p", "profileStatus"); status.setAttribute("role", "status");
    const submit = node("button", "primaryButton", t("portal.save.119")); submit.type = "submit";
    const languageLabel = node("label", "", t("portal.language")), language = node("select");
    language.id = "profileLanguage"; languageLabel.htmlFor = language.id;
    for (const [value, key] of [["zh-CN", "portal.languageZh"], ["en", "portal.languageEn"]]) {
      const option = node("option", "", t(key)); option.value = value; language.append(option);
    }
    language.value = getLanguage();
    language.addEventListener("change", () => { setLanguage(language.value); location.reload(); });
    const languageHint = node("p", "fieldHint", t("portal.languageHint"));
    form.append(languageLabel, language, languageHint, displayLabel, display, zoneLabel, zone, hint, status, submit);

    const freeTopicLearning = node('input'), ignoreExternalPrerequisites = node('input');
    if (allowed('free_topic_learning')) {
      freeTopicLearning.type = 'checkbox';
      freeTopicLearning.checked = profile.free_topic_learning_enabled;
      const label = node('label', 'courseHierarchySetting');
      label.append(freeTopicLearning, document.createTextNode(t('portal.freeTopicLearning')));
      form.insertBefore(label, status);
      form.insertBefore(node('p', 'fieldHint', t('portal.freeTopicLearningHint')), status);
      if ('ignore_external_prerequisites' in profile) {
        ignoreExternalPrerequisites.type = 'checkbox';
        ignoreExternalPrerequisites.checked = profile.ignore_external_prerequisites;
        const externalLabel = node('label', 'courseHierarchySetting');
        externalLabel.append(ignoreExternalPrerequisites, document.createTextNode(t('portal.ignoreExternalPrerequisites')));
        form.insertBefore(externalLabel, status);
        form.insertBefore(node('p', 'fieldHint', t('portal.ignoreExternalPrerequisitesHint')), status);
        freeTopicLearning.addEventListener('change', () => {
          if (freeTopicLearning.checked) ignoreExternalPrerequisites.checked = false;
        });
        ignoreExternalPrerequisites.addEventListener('change', () => {
          if (ignoreExternalPrerequisites.checked) freeTopicLearning.checked = false;
        });
      }
    }

    form.insertBefore(renderCorrectionSettings(), status);

    const progressMode = node('select'); progressMode.id = 'courseProgressMode';
    const progressLabel = node('label', '', t('portal.courseProgressMode')); progressLabel.htmlFor = progressMode.id;
    const progressHint = node('p', 'fieldHint', t('portal.courseProgressModeHint')); progressHint.id = 'courseProgressModeHint';
    progressMode.setAttribute('aria-describedby', progressHint.id);
    for (const [value, key] of [['learning', 'portal.courseProgressLearning'], ['mastery', 'portal.courseProgressMastery']]) {
      const option = node('option', '', t(key)); option.value = value; progressMode.append(option);
    }
    progressMode.value = profile.course_progress_mode ?? 'learning';
    form.insertBefore(progressLabel, status); form.insertBefore(progressMode, status); form.insertBefore(progressHint, status);
    const focus = node('fieldset', 'autocompleteSetting');
    const extreme = node('input'); extreme.id = 'extremeFocus'; extreme.type = 'checkbox';
    extreme.checked = extremeFocusSetting();
    const extremeLabel = node('label', 'courseHierarchySetting');
    extremeLabel.append(extreme, document.createTextNode(t('focus.extreme')));
    const focusHint = node('p', 'fieldHint', t('focus.extremeHint')); focusHint.id = 'extremeFocusHint';
    extreme.setAttribute('aria-describedby', focusHint.id);
    focus.append(node('legend', '', t('focus.enter')), extremeLabel, focusHint);
    status.before(focus);
    const limitEnabled = node('input'); limitEnabled.type = 'checkbox';
    const savedLimit = courseTopicLimitSetting();
    limitEnabled.checked = savedLimit.enabled;
    const limitToggleLabel = node('label', 'courseHierarchySetting');
    limitToggleLabel.append(limitEnabled, document.createTextNode(t('portal.courseTopicLimitEnabled')));
    const limit = node('input'); limit.id = 'courseTopicLimit'; limit.type = 'number';
    limit.min = '1'; limit.max = String(Number.MAX_SAFE_INTEGER); limit.step = '1'; limit.required = true;
    limit.value = String(savedLimit.count);
    limit.disabled = !limitEnabled.checked;
    limitEnabled.addEventListener('change', () => { limit.disabled = !limitEnabled.checked; });
    const limitLabel = node('label', '', t('portal.courseTopicLimit')); limitLabel.htmlFor = limit.id;
    const limitHint = node('p', 'fieldHint', t('portal.courseTopicLimitHint')); limitHint.id = 'courseTopicLimitHint';
    limitEnabled.setAttribute('aria-describedby', limitHint.id);
    status.before(limitToggleLabel, limitLabel, limit, limitHint);

    const completionSetting = node('fieldset', 'autocompleteSetting');
    completionSetting.append(node('legend', '', t('autocomplete.title')));
    for (const group of autocompleteGroups) {
      const checkbox = node('input'); checkbox.type = 'checkbox'; checkbox.checked = autocompleteEnabled(group);
      const label = node('label', 'courseHierarchySetting');
      label.append(checkbox, document.createTextNode(t('autocomplete.' + group)));
      checkbox.addEventListener('change', () => setAutocompleteEnabled(group, checkbox.checked));
      completionSetting.append(label);
    }
    form.insertBefore(completionSetting, status);
    const boardCas = node('input'); boardCas.type = 'checkbox'; boardCas.checked = whiteboardCasEnabled();
    const boardCasLabel = node('label', 'courseHierarchySetting');
    boardCasLabel.append(boardCas, document.createTextNode(t('portal.whiteboardCas')));
    boardCas.addEventListener('change', () => setWhiteboardCasEnabled(boardCas.checked));
    form.insertBefore(boardCasLabel, status);
    const tutorMode = node('select');
    tutorMode.id = 'whiteboardTutorMode';
    const english = getLanguage() === 'en';
    const boardLanguage = node('select');
    boardLanguage.id = 'whiteboardLanguage';
    const boardLanguageLabel = node('label', '', english ? 'Whiteboard language' : '白板语言');
    boardLanguageLabel.htmlFor = boardLanguage.id;
    const firstUse = new Option(english ? 'Choose on first use' : '首次打开时选择', '');
    firstUse.disabled = true;
    boardLanguage.append(firstUse, new Option('简体中文', 'zh-CN'), new Option('English', 'en'));
    boardLanguage.value = whiteboardLanguage();
    boardLanguage.addEventListener('change', () => setWhiteboardLanguage(boardLanguage.value));
    form.insertBefore(boardLanguageLabel, status);
    form.insertBefore(boardLanguage, status);
    const tutorLabel = node('label', '', english ? 'Default whiteboard help mode' : '白板默认解惑模式');
    tutorLabel.htmlFor = tutorMode.id;
    for (const [value, title] of [['direct', english ? 'Direct' : '直接模式'], ['selection', english ? 'Select content' : '选择模式']]) {
      const option = node('option', '', title);
      option.value = value;
      tutorMode.append(option);
    }
    tutorMode.value = whiteboardTutorMode();
    tutorMode.addEventListener('change', () => setWhiteboardTutorMode(tutorMode.value));
    form.insertBefore(tutorLabel, status);
    form.insertBefore(tutorMode, status);
    const commandInput = node('input'); commandInput.type = 'checkbox'; commandInput.id = 'answerCommandInputEnabled';
    commandInput.checked = bridge.getAccess()?.answer_command_input_enabled ?? profile.answer_command_input_enabled ?? false;
    commandInput.setAttribute('aria-describedby', 'answerCommandInputHint');
    const commandLabel = node('label', 'courseHierarchySetting');
    commandLabel.append(commandInput, document.createTextNode(t('portal.answerCommandInput')));
    const commandHint = node('p', 'fieldHint', t('portal.answerCommandInputHint')); commandHint.id = 'answerCommandInputHint';
    form.insertBefore(commandLabel, status); form.insertBefore(commandHint, status);
    const optionCode = node('input');
    optionCode.type = 'checkbox'; optionCode.id = 'optionCodeBlocks';
    optionCode.checked = optionCodeBlocksEnabled();
    const optionCodeLabel = node('label', 'courseHierarchySetting');
    optionCodeLabel.append(optionCode, document.createTextNode(t('portal.optionCodeBlocks')));
    form.insertBefore(optionCodeLabel, status);
    const readingEnabled = node('input');
    readingEnabled.type = 'checkbox'; readingEnabled.id = 'progressiveReadingEnabled';
    readingEnabled.checked = profile.progressive_reading_enabled === true;
    const notesEnabled = node('input');
    notesEnabled.type = 'checkbox'; notesEnabled.id = 'topicNotesEnabled';
    notesEnabled.checked = profile.topic_notes_enabled === true;
    const hasAccount = bridge.getAccess()?.role === 'account';
    if (hasAccount) {
      const group = node('fieldset', 'progressiveToolSettings');
      group.append(node('legend', '', english ? 'Progressive reading' : '渐进学习'));
      const label = node('label', 'courseHierarchySetting');
      label.append(readingEnabled, document.createTextNode(progressiveSettingText()));
      const notes = node('label', 'courseHierarchySetting');
      notes.append(notesEnabled, document.createTextNode(english ? 'Enable Topic notes' : '开启 Topic 笔记'));
      const cutColor = node('input'); cutColor.type = 'checkbox'; cutColor.id = 'topicNotesCutColor';
      cutColor.checked = topicCutColorEnabled();
      cutColor.addEventListener('change', () => setTopicCutColorEnabled(cutColor.checked));
      const cutColorLabel = node('label', 'courseHierarchySetting');
      cutColorLabel.append(cutColor, document.createTextNode(english ? 'Use red text for Topic cuts pasted into notes' : '剪切 Topic 内容粘贴到笔记时使用红字'));
      function updateNotesSetting() {
        notesEnabled.disabled = !readingEnabled.checked;
        cutColor.disabled = !readingEnabled.checked || !notesEnabled.checked;
      }
      readingEnabled.addEventListener('change', updateNotesSetting);
      notesEnabled.addEventListener('change', updateNotesSetting);
      updateNotesSetting();
      group.append(label);
      if ('topic_notes_enabled' in profile) group.append(notes, cutColorLabel);
      group.append(link(english ? 'Obsidian reading sync' : 'Obsidian 阅读同步', '#/settings/reading-sync', 'textButton'));
      form.insertBefore(group, status);
    }
    const beginner = node('input'); beginner.type = 'checkbox'; beginner.id = 'beginnerModeEnabled';
    beginner.checked = bridge.getAccess()?.beginner_mode_enabled ?? profile.beginner_mode_enabled ?? true;
    beginner.setAttribute('aria-describedby', 'beginnerModeHint');
    const beginnerLabel = node('label', 'courseHierarchySetting'); beginnerLabel.htmlFor = beginner.id;
    beginnerLabel.append(beginner, document.createTextNode(t('portal.beginnerMode')));
    const beginnerHint = node('p', 'fieldHint', t('portal.beginnerModeHint')); beginnerHint.id = 'beginnerModeHint';
    form.insertBefore(beginnerLabel, status); form.insertBefore(beginnerHint, status);
    const hierarchy = node("input"); hierarchy.type = "checkbox"; hierarchy.id = "courseHierarchyEnabled";
    hierarchy.checked = profile.course_hierarchy_enabled !== false;
    if (allowed("course_hierarchy")) {
      const label = node("label", "courseHierarchySetting"); label.htmlFor = hierarchy.id;
      label.append(hierarchy, document.createTextNode(t("portal.courseHierarchySetting")));
      form.insertBefore(label, status);
      form.insertBefore(node("p", "fieldHint", t("portal.courseHierarchyHint")), status);
    }
    const selfRating = node('input'); selfRating.type = 'checkbox'; selfRating.id = 'trainingSelfRating';
    if (trainingPreferences?.eligible) {
      selfRating.checked = trainingPreferences.self_rating_enabled;
      const label = node('label', 'courseHierarchySetting'); label.htmlFor = selfRating.id;
      label.append(selfRating, document.createTextNode(t('training.selfSetting')));
      form.insertBefore(label, status); form.insertBefore(node('p', 'fieldHint', t('training.selfHint')), status);
    }
    const carelessActor = carelessLearner(bridge.getAccess());
    const careless = node('input'); careless.type = 'checkbox'; careless.id = 'carelessMarkEnabled';
    if (carelessActor && !bridge.getIdentityProblem()) {
      careless.checked = carelessStored(carelessActor);
      const label = node('label', 'courseHierarchySetting');
      label.dataset.carelessControl = 'setting';
      label.append(careless, document.createTextNode(t('training.carelessSetting')));
      const hint = node('p', 'fieldHint', t('training.carelessHint'));
      hint.dataset.carelessControl = 'hint'; hint.id = 'carelessMarkHint';
      careless.setAttribute('aria-describedby', hint.id);
      form.insertBefore(label, status); form.insertBefore(hint, status);
    }
    const paperMode = node('select'); paperMode.id = 'reviewPaperMode';
    if (paperPreferences.can_choose) {
      const label = node('label', '', t('paper.setting')); label.htmlFor = paperMode.id;
      for (const [value, key] of [['paper', 'paper.paperMode'], ['question', 'paper.questionMode']]) {
        const option = node('option', '', t(key)); option.value = value; paperMode.append(option);
      }
      paperMode.value = paperPreferences.mode;
      form.insertBefore(label, status); form.insertBefore(paperMode, status);
      form.insertBefore(node('p', 'fieldHint', t('paper.settingHint')), status);
    }
    const timeoutMode = node('select'); timeoutMode.id = 'reviewTimeoutAction';
    if (paperPreferences.can_choose_timeout) {
      const label = node('label', '', t('paper.timeoutSetting')); label.htmlFor = timeoutMode.id;
      for (const [value, key] of [['submit', 'paper.timeoutSubmit'], ['mark', 'paper.timeoutMark']]) {
        const option = node('option', '', t(key)); option.value = value; timeoutMode.append(option);
      }
      timeoutMode.value = paperPreferences.timeout_action;
      form.insertBefore(label, status); form.insertBefore(timeoutMode, status);
      form.insertBefore(node('p', 'fieldHint', t('paper.timeoutSettingHint')), status);
    }
    form.addEventListener("submit", async (event) => {
      event.preventDefault(); if (submit.disabled) return; submit.disabled = true; status.textContent = t("portal.saving.120");
      try {
        const actor = bridge.getAccess()?.learner_id;
        const updated = await call("profile", { method: "POST", body: {
          display_name: defaultGuestName && display.value.trim() === t("portal.guest.12") ? profile.display_name || "游客" : display.value.trim(),
          timezone: zone.value.trim(), beginner_mode_enabled: beginner.checked,
          answer_command_input_enabled: commandInput.checked,
          ...(hasAccount ? {progressive_reading_enabled: readingEnabled.checked,
            ...('topic_notes_enabled' in profile ? {topic_notes_enabled: notesEnabled.checked} : {})} : {}),
          course_progress_mode: progressMode.value,
          ...(allowed("course_hierarchy") ? {course_hierarchy_enabled: hierarchy.checked} : {}),
          ...(allowed('free_topic_learning') ? {free_topic_learning_enabled: freeTopicLearning.checked} : {}),
          ...(allowed('free_topic_learning') && 'ignore_external_prerequisites' in profile
            ? {ignore_external_prerequisites: ignoreExternalPrerequisites.checked} : {}),
        } });
        if (actor !== bridge.getAccess()?.learner_id) return;
        if (profile.ignore_external_prerequisites !== updated.ignore_external_prerequisites) catalog = null;
        profile = updated;
        dashboards.clear();
        bridge.setAccess({...bridge.getAccess(), beginner_mode_enabled: profile.beginner_mode_enabled,
          answer_command_input_enabled: profile.answer_command_input_enabled,
          free_topic_learning_enabled: profile.free_topic_learning_enabled,
          ignore_external_prerequisites: profile.ignore_external_prerequisites,
          progressive_reading_enabled: profile.progressive_reading_enabled,
          topic_notes_enabled: profile.topic_notes_enabled});
        if (trainingPreferences?.eligible) await call('training/preferences', {method: 'POST', body: {self_rating_enabled: selfRating.checked}});
        if (paperPreferences.can_choose || paperPreferences.can_choose_timeout) await call('review-papers/preferences', {method: 'POST', body: {
          ...(paperPreferences.can_choose ? {mode: paperMode.value} : {}),
          ...(paperPreferences.can_choose_timeout ? {timeout_action: timeoutMode.value} : {}),
        }});
        if (actor !== bridge.getAccess()?.learner_id) return;
        if (actor && extreme.checked !== extremeFocusSetting()) {
          localStorage.setItem(extremeFocusKey(actor), extreme.checked ? '1' : '0');
        }
        const count = Number.isSafeInteger(limit.valueAsNumber) && limit.valueAsNumber > 0
          ? limit.valueAsNumber : savedLimit.count;
        const enabled = limitEnabled.checked;
        if (enabled !== savedLimit.enabled || count !== savedLimit.count) {
          localStorage.setItem(courseTopicLimitKey(actor), JSON.stringify({enabled, count}));
          Object.assign(savedLimit, {enabled, count});
        }
        setOptionCodeBlocksEnabled(optionCode.checked);
        if (careless.isConnected && carelessActor === actor && careless.checked !== carelessStored(actor)) {
          try {
            if (!await saveCarelessSetting(actor, careless.checked)) {
              careless.checked = carelessStored(actor);
              status.textContent = t('training.carelessUnavailable'); return;
            }
          } catch {
            careless.checked = carelessStored(actor);
            status.textContent = t('training.carelessStorageError'); return;
          }
        }
        if (actor !== bridge.getAccess()?.learner_id) return;
        updateUser(); status.textContent = t("portal.settings.saved.121");
      }
      catch (error) { status.textContent = translateMessage(error.message); }
      finally { submit.disabled = false; }
    });
    page.append(form); root.replaceChildren(page);
  }

  async function renderHelpInbox(ticket) {
    await loadChat();
    if (ticket !== sequence) return;
    const page = node('section', 'helpInbox'); page.append(node('h1', 'portalPageTitle', t('help.pageTitle')));
    const toolbar = node('div', 'helpToolbar');
    const refresh = control(t('help.refresh'), 'textButton', () => load(true)); toolbar.append(refresh); page.append(toolbar);
    const selectorLabel = node('label', 'helpStudentSelector', t('help.chooseStudent'));
    const selector = node('select'); selector.setAttribute('aria-label', t('help.chooseStudent'));
    selectorLabel.append(selector); selectorLabel.hidden = true; toolbar.prepend(selectorLabel);
    const main = node('div', 'helpMainConversationHost'); page.append(main);
    const list = node('div', 'helpRequestList'); page.append(list); root.replaceChildren(page);
    let offset = 0, busy = false, styles = new Set(), ids = new Set();
    let selected = currentRoute.params.get('learner_id') || '';
    selector.addEventListener('change', () => {
      selected = selector.value;
      const params = new URLSearchParams(currentRoute.params);
      if (selected) params.set('learner_id', selected); else params.delete('learner_id');
      history.replaceState(null, '', '#/qa' + (params.size ? '?' + params : ''));
      currentHash = routeKey(); currentRoute = parseRoute(); saveLearningLocation();
      void load(true);
    });
    const hint = node('p', 'inputHint'); toolbar.before(hint);
    const more = control(t('help.more'), 'secondaryButton', () => load(false)); more.hidden = true; page.append(more);
    helpFeedRefresh = () => { void load(true); };
    async function load(reset = false) {
      if ([...chatEditors].some(editor => editor.isUploading())) return;
      if (busy) return; busy = true; more.disabled = refresh.disabled = selector.disabled = true;
      try {
        const result = await bridge.request(`help-center?offset=${reset ? 0 : offset}${selected ? '&learner_id=' + encode(selected) : ''}`);
        if (ticket !== sequence) return;
        if (result.viewer === 'admin') {
          selectorLabel.hidden = false;
          const everyone = node('option', '', t('freeStudy.allStudents'));
          everyone.value = '';
          selector.replaceChildren(everyone, ...result.students.map(student => {
            const option = node('option', '', student.display_name + (student.main_unread ? ' · ' + t('help.newActivity') : ''));
            option.value = student.learner_id; return option;
          }));
          selector.value = selected;
        }
        if (ticket !== sequence) return;
        void refreshHelpSummary(true);
        if (reset) { list.replaceChildren(); offset = 0; styles = new Set(); ids = new Set(); helpReadObserver?.disconnect(); helpReadObserver = null; }
        if (reset || !main.children.length) {
          main.replaceChildren(...(result.main_thread ? [mainConversation(result.main_thread, ticket)] : []));
        }
        hint.textContent = t(result.viewer === 'admin' ? 'help.adminHint' : 'help.studentHint');
        if (!result.items.length && !offset) list.append(emptyBox(t('help.empty')));
        for (const item of result.items) {
          if (ids.has(item.id)) continue;
          ids.add(item.id); styles.add(item.math_css || '');
          list.append(helpConversation(item, result.viewer, ticket));
        }
        mathStyle([...styles].join('\n'));
        pruneChatEditors();
        offset = result.next_offset; more.hidden = offset === null;
      } catch (error) { if (ticket === sequence) list.append(errorBox(translateMessage(error.message), () => load(reset))); }
      finally { busy = false; more.disabled = refresh.disabled = selector.disabled = false; }
    }
    await load();
  }
  function mainConversation(item, ticket) {
    item = {...item, id: 'main:' + item.learner_id};
    const card = node('article', 'courseChoice helpRequest helpConversation helpMainConversation');
    card.dataset.learnerId = item.learner_id;
    const panel = node('div', 'helpReplyPanel');
    card.append(node('h2', '', t('help.mainConversation')), panel);
    installHelpThread(panel, item, ticket, null, async () => {
      const data = await bridge.request('help-center?learner_id=' + encode(item.learner_id));
      if (ticket !== sequence || !card.isConnected) return;
      card.replaceWith(mainConversation(data.main_thread, ticket));
      pruneChatEditors();
      void refreshHelpSummary(true);
    });
    return card;
  }
  function helpConversation(item, viewer, ticket, detail = false) {
    const card = node('article', 'courseChoice helpRequest helpConversation'); card.dataset.reportId = item.id;
    const context = node('div', 'helpOriginalContent'), answer = node('div', 'helpReplyPanel');
    const label = t('help.block.' + (item.content_block_type || item.request.content_block_id.split(':')[0]));
    context.append(node('h2', '', viewer === 'admin' ? item.display_name : item.content_block_title || item.topic_title),
      node('p', 'inputHint', `${item.course_title} · ${item.topic_title} · ${label}`),
      node('p', 'inputHint', item.content_block_title || item.request.content_block_id),
      node('p', 'inputHint', apiDate(item.created_at, true)),
      node('strong', item.request.kind === 'quality' ? 'contentQualityButton' : 'requestHelpButton', t(item.request.kind === 'quality' ? 'help.quality' : 'help.request')),
      feedbackDetails(item.request), node('h3', '', t('help.context')));
    if (item.content_fidelity === 'text_snapshot') context.append(node('p', 'inputHint', t('help.legacySnapshot')));
    const content = item.content_fidelity === 'text_snapshot' ? node('div', 'courseContent helpContentText', item.content_text) : trustedContent(item.highlighted_html || item.content_html);
    content.dataset.contentBlock = item.request.content_block_id; content.dataset.contentVersion = item.request.content_version;
    context.append(content, node('h3', '', t(viewer === 'admin' ? 'help.questionLabel' : 'help.myQuestion')),
      renderChatMarkdown(node('div', 'helpRequestMessage helpReplyText'), item.request.message || t('help.noMessage')));
    if (!detail) context.append(link(t('help.openContent'), '#/qa/' + encode(item.id), 'textButton'));
    else if (viewer === 'admin') context.append(link(t('admin.allBlocks'), subjectHref(item.subject_id,
      `/topic/${encode(item.request.topic_id)}/content?${query({block: item.request.content_block_id,
        version: item.request.content_version, bank_id: item.request.bank_id, group_id: item.request.group_id, report: item.id})}`), 'textButton'));
    if (item.content_updated) {
      const update = node('div', 'helpContentUpdate');
      update.append(node('strong', 'helpUpdateBadge', t('help.contentUpdated')), node('p', 'inputHint', t('help.contentUpdatedHint')));
      const current = node('div', 'helpCurrentContent'); current.hidden = true;
      const open = control(t('help.viewUpdated'), 'textButton', async () => {
        if (open.disabled) return;
        if (!current.hidden) { current.hidden = true; open.textContent = t('help.viewUpdated'); return; }
        open.disabled = true;
        try {
          const data = await call('help-content?report_id=' + encode(item.id));
          if (ticket !== sequence) return;
          const style = node('style'); style.textContent = data.math_css || '';
          current.replaceChildren(style, node('h3', '', t('help.updatedContent')), trustedContent(data.content_html));
          current.dataset.contentVersion = data.content_version; current.hidden = false;
          open.textContent = t('help.hideUpdated');
        } catch (error) { current.replaceChildren(errorBox(translateMessage(error.message))); current.hidden = false; }
        finally { open.disabled = false; }
      });
      update.append(open, current); context.append(update);
    }
    installHelpThread(answer, item, ticket, context.querySelector('.helpUpdateBadge'), async () => {
      const data = await call('help-center?report_id=' + encode(item.id));
      if (ticket !== sequence || !card.isConnected) return;
      card.replaceWith(helpConversation(data.items[0], data.viewer, ticket, detail));
      pruneChatEditors();
      void refreshHelpSummary(true);
    });
    card.append(context, answer);
    return card;
  }
  function installHelpComposer(panel, item, ticket, refresh, ideaMode) {
    const messages = item.messages || [], owner = bridge.getAccess()?.learner_id;
    const inputLabel = t(ideaMode?.title || 'help.replyInput');
    const form = node('form', 'helpReplyForm'), label = node('label', '', inputLabel);
    const draftKey = ideaMode ? item.id + ':' + ideaMode.title : item.id;
    const input = node('textarea'); input.id = 'help-reply-' + draftKey; label.htmlFor = input.id;
    label.id = input.id + '-label'; let editor;
    if (ideaMode) { label.hidden = true; form.setAttribute('aria-label', inputLabel); }
    input.required = true; input.maxLength = 4000; input.rows = 5;
    const target = node('p', 'helpComposerTarget'); target.setAttribute('aria-live', 'polite');
    const feedback = node('p', 'feedbackStatus'); feedback.setAttribute('role', 'status');
    const submit = node('button', 'primaryButton', t('help.sendReply')); submit.type = 'submit';
    let draft = replyDrafts.get(draftKey) || {message: '', message_id: null, reply_to: null, revision: 0, pending: null}, busy = false;
    const cancel = control(t('help.cancelEdit'), 'textButton', () => {
      draft = {message: '', message_id: null, reply_to: null, revision: 0, pending: null};
      replyDrafts.delete(draftKey); syncComposer();
    });
    function syncComposer() {
      input.value = draft.message;
      editor?.setValue(draft.message);
      submit.textContent = t(draft.message_id ? 'help.updateReply' : ideaMode ? 'academy.feedbackSend' : 'help.sendReply');
      target.textContent = ideaMode ? '' : draft.message_id ? t('help.editingReply') : draft.reply_to ? t('help.replyingTo') : t('help.continueReply');
      cancel.hidden = !draft.message_id && !draft.reply_to;
      const original = messages.find(message => message.id === draft.message_id);
      feedback.textContent = original && original.revision !== draft.revision ? t('help.replyChanged') : '';
    }
    function choose(message, edit) {
      if (busy || editor?.isUploading()) return;
      draft = {message: edit ? message.message : '', message_id: edit ? message.id : null,
        reply_to: edit ? null : message.id, revision: edit ? message.revision : 0, pending: null};
      replyDrafts.set(draftKey, draft); syncComposer(); editor.focus();
    }
    input.addEventListener('input', () => { draft = {...draft, message: input.value, pending: null}; replyDrafts.set(draftKey, draft); });
    form.append(label);
    if (!ideaMode) form.append(target);
    form.append(input, submit, cancel, feedback); syncComposer(); panel.append(form);
    editor = attachChatEditor(input, {editor: inputLabel, hint: t('help.editorHint'),
      bold: t('help.editorBold'), italic: t('help.editorItalic'), list: t('help.editorList'),
      math: t('help.editorMath'), preview: t('help.editorPreview'), uploading: t('help.imageUploading'),
      invalidImage: t('help.imageInvalid'), tooMany: t('help.imagesTooMany'), tooLong: t('help.imageTextTooLong')}, {
      dropTarget: panel, attachFormula: attachFormulaEditing,
      upload: data => bridge.request('help-images', {method: 'POST', body: {
        report_id: item.is_main ? item.learner_id : item.id, is_main: !!item.is_main, data}}),
      onUploading: value => {submit.disabled = cancel.disabled = value;
        root.querySelectorAll('.helpStudentSelector select,.helpToolbar button').forEach(button => button.disabled = value);}
    }); chatEditors.add(editor);
    form.addEventListener('submit', async event => {
      event.preventDefault(); if (busy || editor.isUploading() || !input.value.trim() || owner !== bridge.getAccess()?.learner_id) return;
      const message = ideaMode ? ideaMode.prefix + input.value.trim() : input.value;
      if (ideaMode && [...message].length > 4000) { feedback.textContent = t('academy.feedbackTooLong'); return; }
      busy = true; submit.disabled = input.disabled = cancel.disabled = true; feedback.textContent = t('help.sendingReply');
      editor.setDisabled(true);
      draft.pending ||= {report_id: item.is_main ? item.learner_id : item.id, request_id: crypto.randomUUID(), message_id: draft.message_id,
        reply_to: draft.reply_to, expected_revision: draft.revision, message};
      replyDrafts.set(draftKey, draft);
      let saved = false;
      try {
        const result = await bridge.request(item.is_main ? 'help-main/messages' : 'help-messages', {method: 'POST', body: draft.pending});
        if (ticket !== sequence || owner !== bridge.getAccess()?.learner_id) return;
        if (result.status !== 'saved') throw new Error(t('portal.feedback.was.not.confirmed.as.saved.please.try.again.129'));
        saved = true; replyDrafts.delete(draftKey);
        draft = {message: '', message_id: null, reply_to: null, revision: 0, pending: null};
        syncComposer(); feedback.textContent = t(ideaMode ? 'academy.feedbackSent' : 'help.replySent'); await refresh();
      } catch (error) { if (ticket === sequence) feedback.textContent = saved ? t('help.savedRefresh') : translateMessage(error.message); }
      finally { busy = false; submit.disabled = input.disabled = cancel.disabled = false; if (editor.host.isConnected) editor.setDisabled(false); }
    });
    return choose;
  }
  function installHelpThread(panel, item, ticket, updateBadge, refresh) {
    const messages = item.messages || [], owner = bridge.getAccess()?.learner_id;
    panel.append(node('h3', '', t('help.conversation')));
    const status = node('p', 'helpReplyStatus', t(item.unread ? 'help.newActivity' : messages.length ? 'help.replyReceived' : 'help.replyPending'));
    const list = node('div', 'helpMessageList'); panel.append(status, list);
    const choose = installHelpComposer(panel, item, ticket, refresh);
    for (const message of messages) {
      const block = node('article', 'helpMessage ' + (message.author_role === 'admin' ? 'helpAdminMessage' : 'helpStudentMessage'));
      block.dataset.messageId = message.id;
      block.append(node('strong', '', t(message.author_role === 'admin' ? 'help.adminAuthor' : 'help.studentAuthor')),
        node('p', 'inputHint', apiDate(message.created_at, true) + (message.revision > 1 ? ' · ' + t('help.edited') : '')));
      const parent = messages.find(m => m.id === message.reply_to);
      if (parent) block.append(renderChatMarkdown(node('blockquote', 'helpReplyQuote helpReplyText'), parent.message));
      block.append(renderChatMarkdown(node('div', 'helpReplyText'), message.message));
      const actions = node('div', 'helpMessageActions');
      actions.append(control(t('help.replyToMessage'), 'textButton', () => choose(message, false)));
      if (message.editable) actions.append(control(t('help.editMessage'), 'textButton', () => choose(message, true)));
      block.append(actions); list.append(block);
    }
    if (item.unread) {
      const reading = new Set();
      let unreadMessages = item.message_unread, unreadContent = item.content_update_unread;
      const read = control(t('help.markRead'), 'textButton', () => markRead('all')); panel.append(read);
      async function markRead(mode) {
        if (reading.has(mode) || ticket !== sequence || owner !== bridge.getAccess()?.learner_id) return;
        reading.add(mode); read.disabled = true;
        try {
          await bridge.request(item.is_main ? 'help-main/read' : 'help-messages/read', {method: 'POST', body: {report_id: item.is_main ? item.learner_id : item.id,
            sequence: mode === 'content' ? 0 : item.thread_sequence,
            content_version: mode !== 'messages' && unreadContent ? item.current_content_version : null}});
          if (ticket !== sequence || owner !== bridge.getAccess()?.learner_id) return;
          if (mode !== 'content') unreadMessages = false;
          if (mode !== 'messages') unreadContent = false;
          if (!unreadMessages && !unreadContent) {
            status.textContent = t(messages.length ? 'help.replyReceived' : 'help.replyPending'); read.remove();
          }
          void refreshHelpSummary(true);
        } catch { /* Manual confirmation remains available after a failed read. */ }
        finally { reading.delete(mode); read.disabled = reading.size > 0; }
      }
      if (!helpReadObserver) helpReadObserver = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting && !document.hidden) {
          helpReadObserver?.unobserve(entry.target); entry.target.markHelpRead?.();
        }
      }, {threshold: .1});
      const incoming = messages.filter(message => message.author_id !== owner)
        .sort((a, b) => b.event_sequence - a.event_sequence)[0];
      const observed = incoming && list.querySelector(`[data-message-id="${CSS.escape(incoming.id)}"]`);
      if (observed && unreadMessages) observed.markHelpRead = () => markRead('messages');
      if (updateBadge && unreadContent) updateBadge.markHelpRead = () => markRead('content');
      queueMicrotask(() => {
        if (ticket !== sequence) return;
        if (observed?.isConnected && unreadMessages) helpReadObserver?.observe(observed);
        if (updateBadge?.isConnected && unreadContent) helpReadObserver?.observe(updateBadge);
      });
    }
  }
  async function renderHelpContent(ticket, reportId) {
    await loadChat();
    if (ticket !== sequence) return;
    const result = await call(`help-center?report_id=${encode(reportId)}`);
    if (ticket !== sequence) return;
    const item = result.items[0]; showHelpSummary(result);
    mathStyle(item.math_css);
    const page = node('section', 'helpContentPage');
    page.append(link(t('help.pageTitle'), '#/qa', 'textButton'),
      node('h1', 'portalPageTitle', item.content_block_title || t('help.context')));
    const block = helpConversation(item, result.viewer, ticket, true); block.classList.add('helpContentBlock');
    block.dataset.contentBlock = item.request.content_block_id;
    block.dataset.contentVersion = item.request.content_version;
    block.tabIndex = -1;
    page.append(block); root.replaceChildren(page);
    helpFeedRefresh = () => { if (![...chatEditors].some(editor => editor.isUploading())) void renderHelpContent(ticket, reportId); };
    requestAnimationFrame(() => { if (ticket === sequence) block.focus({preventScroll: true}); });
  }
  async function renderAllContent(ticket, topicId, params) {
    const data = await call('materials/content?' + query({topic_id: topicId, block: params.get('block'),
      version: params.get('version'), bank_id: params.get('bank_id'), group_id: params.get('group_id')}));
    if (ticket !== sequence) return;
    document.title = pageTitle(data.title); mathStyle(data.math_css);
    const page = node('section', 'materialBrowser');
    page.dataset.learningPage = '';
    page.append(link(t(params.has('report') ? 'help.pageTitle' : 'nav.backHome'),
      params.has('report') ? '/qa' : courseHomeHref(), 'textButton'), node('p', 'inputHint', data.course_title),
      node('h1', 'portalPageTitle', data.title), node('p', 'inputHint', t('admin.allBlocksHint')));
    if (data.version_changed) page.append(node('p', 'fieldError', t('admin.blockVersionChanged')));
    const directory = node('nav', 'materialDirectory'); directory.setAttribute('aria-label', t('admin.allBlocks'));
    const blocks = node('div', 'materialBlocks');
    for (const item of data.blocks) {
      const block = node('article', 'courseChoice materialBlock'); block.dataset.contentBlock = item.id; block.tabIndex = -1;
      const label = `${item.title || data.title} · ${t('help.block.' + item.kind)}`;
      const stem = trustedContent(item.html), title = node('h2', '', label);
      bindReadingSelectionPage(stem, title);
      block.append(title, stem);
      if (!params.has('bank_id') && !item.bank_reference) bindTopicCode(stem, topicId, item.id, 'body');
      const heading = readingSectionHeading(item.section); if (heading) block.prepend(heading);
      readingFields(block, item, {decorate: (body, part, id) => {
        if (!params.has('bank_id') && !item.bank_reference)
          bindTopicCode(body, topicId, item.id, part === 'footnotes' ? 'footnote:' + id : part);
        return body;
      }});
      const attributions = sourceAttributions(item.source_attributions); if (attributions) block.append(attributions);
      if (item.kind === 'explanation') {
        const reference = referenceAnswer(item); if (reference) stem.before(reference);
        prepareAnswerContent(stem);
      }
      if (item.interaction && item.interaction.type !== 'text') {
        const typeLabel = choiceTypeField(item.interaction); if (typeLabel) stem.before(typeLabel);
        block.append(questionInput(item.interaction, {id: `material-answer-${blocks.childElementCount}`, stem, disabled: true}).element);
      }
      blocks.append(block);
      const jump = control(label, 'textButton', () => {
        blocks.querySelector('.targetBlock')?.classList.remove('targetBlock'); block.classList.add('targetBlock');
        const next = new URLSearchParams(params); next.set('block', item.id);
        history.replaceState(null, '', `${location.hash.split('?')[0]}?${next}`);
        block.focus({preventScroll: true}); block.scrollIntoView({block: 'start'});
      }); directory.append(jump);
      if (item.id === params.get('block')) block.classList.add('targetBlock');
    }
    if (params.has('block') && !data.blocks.some(item => item.id === params.get('block'))) page.append(node('p', 'fieldError', t('admin.blockMissing')));
    page.append(directory, blocks); root.replaceChildren(page);
  }
  async function renderPauseInbox(ticket) {
    const page = node('section', 'helpInbox'); page.append(node('h1', 'portalPageTitle', t('pause.inbox')));
    const list = node('div', 'helpRequestList'), status = node('p', 'feedbackStatus'); status.setAttribute('role', 'status');
    const refresh = control(t('pause.refresh'), 'secondaryButton', () => load(true));
    const more = control(t('help.more'), 'secondaryButton', () => load(false)); more.hidden = true;
    page.append(node('p', 'inputHint', t('pause.hint')), refresh, status, list, more); root.replaceChildren(page);
    let offset = 0, busy = false;
    async function load(reset) {
      if (busy) return; busy = true; refresh.disabled = more.disabled = true;
      if (reset) offset = 0;
      try {
        const result = await bridge.request(`admin/pauses?offset=${offset}`);
        if (ticket !== sequence) return;
        if (reset) list.replaceChildren();
        if (!result.items.length && offset === 0) list.append(emptyBox(t('pause.empty')));
        for (const item of result.items) {
          const card = node('article', 'courseChoice helpRequest');
          const skipped = item.reason === 'module_skipped';
          const reason = skipped ? 'pause.skipped' : ['manual', 'manual_difficulty', 'review_manual_difficulty'].includes(item.reason) ? 'pause.manual' : 'pause.errors';
          card.append(node('h2', '', item.display_name), node('p', '', `${item.course_title} · ${item.topic_title}`),
            node('p', '', `${t(reason)} · ${apiDate(item.paused_at, true)}`),
            node('p', '', item.module_title || t('pause.reviewOnly')));
          if (skipped) {
            const label = node('label', 'checkLabel'), checkbox = node('input'); checkbox.type = 'checkbox';
            checkbox.checked = item.downstream_allowed; checkbox.disabled = !item.version_current;
            label.append(checkbox, node('span', '', t('pause.downstream'))); card.append(label);
            checkbox.addEventListener('change', async () => {
              if (busy) {checkbox.checked = item.downstream_allowed; return;}
              busy = true; checkbox.disabled = true;
              try {
                await bridge.request('admin/pauses/skip-policy', {method: 'POST', body: {
                  learner_id: item.learner_id, topic_id: item.topic_id, allowed: checkbox.checked, expected_events: item.skip_events}});
                dashboards.clear();
              } catch (error) { status.textContent = translateMessage(error.message); }
              finally {busy = false; if (ticket === sequence) await load(true);}
            });
            if (item.released) card.append(node('p', 'inputHint', t('pause.released')));
          }
          const unlock = control(t(skipped ? 'pause.skipUnlock' : 'pause.unlock'), 'primaryButton', async () => {
            if (busy || !window.confirm(t(skipped ? 'pause.skipConfirm' : 'pause.confirm', {name: item.display_name, topic: item.topic_title}))) return;
            busy = true; unlock.disabled = refresh.disabled = more.disabled = true; status.textContent = t('pause.unlocking');
            try {
              await bridge.request('admin/pauses/unlock', {method: 'POST', body: {learner_id: item.learner_id,
                topic_id: item.topic_id, module_id: item.module_id, pause_event_id: item.pause_event_id}});
              if (ticket !== sequence) return;
              status.textContent = t('pause.unlocked'); dashboards.clear(); answerCache.clear();
            } catch (error) { if (ticket === sequence) status.textContent = translateMessage(error.message); }
            finally {
              busy = false; unlock.disabled = refresh.disabled = more.disabled = false;
              if (ticket === sequence) await load(true);
            }
          });
          unlock.disabled = !item.version_current || Boolean(item.released);
          if (!item.version_current) card.append(node('p', 'inputHint', t('pause.oldVersion')));
          card.append(unlock, link(t('help.location'), subjectHref(item.subject_id, '/topic/' + encode(item.topic_id)), 'textButton'));
          list.append(card);
        }
        offset = result.next_offset; more.hidden = offset === null;
      } catch (error) { if (ticket === sequence) status.textContent = translateMessage(error.message); }
      finally { busy = false; refresh.disabled = more.disabled = false; }
    }
    await load(true);
  }
  function canViewPersonalReport(access) {
    return access?.role === 'account';
  }

  let lastMapCourse, stopDashboardMap;
  async function renderLearningDashboard(ticket) {
    const access = bridge.getAccess();
    if (!canViewPersonalReport(access)) {
      const page = node('section', 'learningDashboard dashboardSignIn');
      page.append(node('h1', '', t('dashboard.title')), node('p', '', t('students.accountOnly')),
        control(t('dashboard.signIn'), 'primaryButton', () => $('identityButton').click()));
      root.replaceChildren(page);
      return;
    }
    root.replaceChildren(loading());
    const [{learningDashboard}, data] = await Promise.all([
      import('./learning-dashboard.js?v=3d9c716ff6acc397'),
      bridge.request('student-report/dashboard?timezone=' + encode(timezone()), {timeout: 45000}),
    ]);
    if (ticket !== sequence || access.learner_id !== bridge.getAccess()?.learner_id) return;
    root.replaceChildren(learningDashboard(data, {
      node, link, control, learner: access.learner_id, refresh: () => route(),
      formatDate: value => apiDate(value, true), canLearn: allowed('learn'),
      map: {
        initial: currentRoute.params.get('course_id') ||
          (lastMapCourse?.learner === access.learner_id ? lastMapCourse.id : null),
        remember: id => { lastMapCourse = {learner: access.learner_id, id}; },
        onLeave: stop => { stopDashboardMap = stop; },
        isCurrent: () => ticket === sequence && access.learner_id === bridge.getAccess()?.learner_id,
        subjectName: id => subjectLabel(subjects.find(s => s.id === id) || {title: id}),
        load: course => loadCourseProgress(course.id, course.subject_id),
      },
    }));
  }

  async function renderStudents(ticket, learnerId, own = false) {
    const page = node('section', 'studentOverview');
    page.append(node('h1', 'portalPageTitle', t(own ? 'students.personalTitle' : 'students.title')), node('p', 'inputHint', t(own ? 'students.personalHint' : 'students.hint')));
    root.replaceChildren(page);
    const access = bridge.getAccess();
    if (own ? !canViewPersonalReport(access) : !access?.is_admin) {
      page.append(emptyBox(t(own ? 'students.accountOnly' : 'students.adminOnly'))); return;
    }
    if (own) page.append(link(t('dashboard.title'), '/dashboard', 'textButton'));
    const statusNames = {completed: t('students.completed'), in_progress: t('students.inProgress'),
      paused: t('students.paused'), not_started: t('students.notStarted')};
    const blockedNames = {account_disabled: t('students.accountDisabled'), topic_forbidden: t('students.topicForbidden'),
      feature_forbidden: t('students.featureForbidden'), old_version: t('students.oldVersion'),
      paused: t('students.paused'), prerequisites: t('students.prerequisites'), initial_learning: t('students.initialLearning'),
      another_review_active: t('students.otherActive'), stopped: t('students.stopped')};
    const current = () => ticket === sequence && currentRoute?.path === (own ? '/progress' : '/admin/students');
    const reportEndpoint = own ? 'student-report' : 'admin/students/' + encode(learnerId);
    const reportOptions = {timeout: 45000};
    const date = value => value ? apiDate(value, true) : t('students.unscheduled');
    const stateLabel = value => statusNames[value] || t('students.notStarted');
    if (!learnerId) {
      const form = node('form', 'studentSearch'), search = node('input'), submit = node('button', 'secondaryButton', t('students.search'));
      search.type = 'search'; search.maxLength = 100; search.placeholder = t('students.searchHint');
      search.setAttribute('aria-label', t('students.searchHint')); submit.type = 'submit';
      form.append(search, submit);
      const count = node('p', 'inputHint'), list = node('div', 'studentList');
      const more = control(t('help.more'), 'secondaryButton', () => load(false)); more.hidden = true;
      page.append(form, count, list, more);
      let offset = 0, busy = false, query = '';
      form.addEventListener('submit', event => { event.preventDefault(); if (!busy) {query = search.value.trim(); void load(true);} });
      async function load(reset) {
        if (busy) return; busy = true; submit.disabled = more.disabled = true;
        if (reset) offset = 0;
        try {
          const result = await bridge.request(`admin/students?offset=${offset}&q=${encode(query)}`, reportOptions);
          if (!current()) return;
          if (reset) list.replaceChildren();
          count.textContent = t('students.count', {count: result.total});
          if (!result.items.length && offset === 0) list.append(emptyBox(t('students.empty')));
          for (const item of result.items) {
            const card = node('article', 'courseChoice');
            card.append(node('h2', '', item.display_name), node('p', '', t('students.topicCounts', {started: item.started_topics, completed: item.completed_topics})),
              node('p', 'inputHint', [item.is_advanced_learner ? t('account.advancedLearner') : t('account.standardLearner'),
                t(item.is_student ? 'account.student' : 'account.nonStudent'),
                item.enabled ? '' : t('students.accountDisabled'), item.purpose === 'test' ? t('account.test') : ''].filter(Boolean).join(' · ')),
              link(t('students.view'), `/admin/students?learner=${encode(item.learner_id)}`, 'primaryButton'));
            list.append(card);
          }
          offset = result.next_offset; more.hidden = offset === null;
        } catch (error) { if (current()) list.replaceChildren(errorBox(translateMessage(error.message), () => load(true))); }
        finally { busy = false; submit.disabled = more.disabled = false; }
      }
      await load(true);
      return;
    }
    if (!own) page.append(link(t('students.back'), '/admin/students', 'subjectBack'));
    const detail = node('div'); detail.append(loading()); page.append(detail);
    const refresh = control(t('pause.refresh'), 'secondaryButton', loadDetail); page.append(refresh);
    let busy = false, reportDays = 30;
    function qualifications(student) {
      const form = node('form', 'profileForm studentQualifications');
      form.append(node('h3', '', t('students.qualifications')));
      const inputs = new Map();
      for (const [field, labelKey] of [['is_advanced_learner', 'account.advancedLearner'], ['is_student', 'account.student']]) {
        const label = node('label', 'courseHierarchySetting'), input = node('input');
        input.type = 'checkbox'; input.checked = student[field]; inputs.set(field, input);
        label.append(input, document.createTextNode(t(labelKey))); form.append(label);
      }
      const status = node('p', 'profileStatus'); status.setAttribute('role', 'status');
      const save = node('button', 'primaryButton', t('students.saveQualifications')); save.type = 'submit';
      const changes = () => Object.fromEntries([...inputs].filter(([key, input]) => input.checked !== student[key])
        .map(([key, input]) => [key, input.checked]));
      save.disabled = true; form.append(status, save);
      form.addEventListener('change', () => { save.disabled = !Object.keys(changes()).length; status.textContent = ''; });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (save.disabled || busy) return;
        const body = changes();
        save.disabled = refresh.disabled = busy = true;
        for (const input of inputs.values()) input.disabled = true;
        status.textContent = t('portal.saving.120');
        try {
          const updated = await bridge.request(reportEndpoint + '/qualifications', {method: 'POST', body});
          student = updated;
          for (const [key, input] of inputs) input.checked = student[key];
          status.textContent = t('students.qualificationsSaved');
        } catch (error) { status.textContent = translateMessage(error.message); }
        finally {
          busy = refresh.disabled = false;
          for (const input of inputs.values()) input.disabled = false;
          save.disabled = !Object.keys(changes()).length;
        }
      });
      return form;
    }
    async function loadDetail() {
      if (busy) return; busy = true; refresh.disabled = true;
      try {
        const data = await bridge.request(reportEndpoint + `?days=${reportDays}&timezone=${encode(timezone())}`, reportOptions);
        if (!current()) return;
        detail.replaceChildren(node('h2', '', data.student.display_name),
          node('p', 'inputHint', t('students.updated', {time: date(data.generated_at)})));
        if (!data.student.enabled) detail.append(node('p', 'fieldError', t('students.accountDisabled')));
        if (!own) {
          detail.append(qualifications(data.student));
          const {studentTopicGroups} = await import('./topic-sync-groups.js?v=3d9c716ff6acc397');
          if (!current()) return;
          detail.append(studentTopicGroups({request:bridge.request, learnerId, node, control}));
        }
        const report = createStudentDashboard(data, {
          own,
          request: path => bridge.request(reportEndpoint + '/' + path, reportOptions),
          formatDate: date, timezone: timezone(), days: reportDays,
          onDaysChange: days => { reportDays = days; void loadDetail(); },
          subjectName: id => subjectLabel(subjects?.find(subject => subject.id === id) || {id, title: id, title_en: id}),
          materialHref: item => own ? (item.kind === 'training'
            ? subjectHref(item.subject_id, '/training')
            : subjectHref(item.subject_id || 'math', '/topic/' + encode(item.container))) : item.kind === 'training'
            ? subjectHref(item.subject_id, '/topic/' + encode('training.' + item.container) + '/content') + '?' + new URLSearchParams({bank_id: item.container, group_id: item.group_id, block: 'question:' + item.question, version: item.version})
            : subjectHref(item.subject_id || 'math', '/topic/' + encode(item.container) + '/content') + (item.question ? '?block=' + encode('question:' + item.question) : ''),
        });
        detail.append(report.root);
        const learned = node('section', 'studentSection'); learned.append(node('h2', '', t('students.learned')));
        if (!data.learned.length && !data.training_learned.length) learned.append(emptyBox(t('students.noLearning')));
        for (const topic of data.learned) {
          const card = node('article', 'courseChoice');
          card.append(node('h3', '', topic.topic_title), node('p', '', `${topic.course_title} · ${stateLabel(topic.status)}`));
          if (!topic.version_current) card.append(node('p', 'fieldError', t('students.oldVersion')));
          if (topic.started_at) card.append(node('p', 'inputHint', t('students.startedAt', {time: date(topic.started_at)})));
          if (topic.completed_at) card.append(node('p', 'inputHint', t('students.completedAt', {time: date(topic.completed_at)})));
          if (topic.guidance_read) card.append(node('p', '', t('students.guidanceRead')));
          for (const title of topic.guidance_titles) card.append(node('p', 'inputHint', learningTitle(title)));
          for (const item of topic.modules) card.append(node('p', '', `${learningTitle(item.title)} · ${stateLabel(item.status)}` +
            (item.mastery !== null ? ` · ${t('students.mastery', {rating: item.mastery})}` : '') + (item.completed_at ? ` · ${date(item.completed_at)}` : '')));
          for (const point of topic.points) card.append(node('p', '', `${point.text} · ${point.mastered ? t('atomic.mastered') : t('atomic.unmastered')}`));
          if (topic.subject_id) card.append(link(t('students.openMaterial'), subjectHref(topic.subject_id, '/topic/' + encode(topic.topic_id)), 'textButton'));
          learned.append(card);
        }
        for (const item of data.training_learned) {
          const card = node('article', 'courseChoice');
          card.append(node('h3', '', item.title), node('p', '', item.bank_title),
            node('p', 'inputHint', t('students.trainingAttempts', {count: item.attempts, time: date(item.completed_at)})));
          learned.append(card);
        }
        const prior = node('details', 'studentFold');
        prior.append(node('summary', '', t('students.learned')), learned); report.overview.append(prior);
        const schedule = node('section', 'studentSection');
        schedule.append(node('h2', '', t('students.schedule')), node('p', 'inputHint', t('students.scheduleHint')));
        const filter = node('select'); filter.setAttribute('aria-label', t('students.filter'));
        for (const [value, key] of [['all', 'students.all'], ['due', 'students.overdue'], ['future', 'students.future'], ['blocked', 'students.blocked']]) {
          const option = node('option', '', t(key)); option.value = value; filter.append(option);
        }
        const list = node('div', 'studentSchedule'); schedule.append(filter, list); report.schedule.append(schedule);
        function showSchedule() {
          list.replaceChildren();
          const rows = data.reviews.filter(item => filter.value === 'all' ||
            (filter.value === 'due' && item.overdue) || (filter.value === 'future' && !item.overdue) ||
            (filter.value === 'blocked' && item.blockers.length));
          if (!rows.length) list.append(emptyBox(t('students.noReviews')));
          for (const item of rows) {
            const card = node('article', 'courseChoice');
            const kind = item.kind === 'atomic_point' ? t('students.pointReview') : item.kind === 'training' ? t('students.trainingReview') : t('students.moduleReview');
            card.append(node('h3', '', item.title), node('p', 'inputHint', `${kind} · ${item.course_title} · ${item.topic_title}`),
              node('p', 'studentDue', t('students.dueAt', {time: date(item.due_at)})),
              node('p', '', item.active ? t('students.active') : item.overdue ? t('students.overdue') : t('students.future')));
            if (item.due_at !== item.stored_due_at) card.append(node('p', 'inputHint', t('students.interleaving')));
            if (item.mastered === false) card.append(node('p', 'inputHint', t('students.initialConsolidation')));
            for (const reason of item.blockers) card.append(node('p', 'studentBlocked', blockedNames[reason]));
            list.append(card);
          }
        }
        if (own && currentRoute.params.get('tab') === 'schedule') {
          report.activate('schedule');
          if (currentRoute.params.get('filter') === 'due') filter.value = 'due';
        }
        filter.addEventListener('change', showSchedule); showSchedule();
        const atoms = node('section', 'studentSection');
        atoms.append(node('h2', '', t('students.cards')), node('p', 'inputHint', t('students.cardsHint')));
        if (!data.atomic_cards.length) atoms.append(emptyBox(t('students.noCards')));
        for (const item of data.atomic_cards) {
          const card = node('details', 'courseChoice studentAtomicCard'); card.append(node('summary', '', item.title),
            node('p', 'inputHint', `${item.course_title} · ${item.topic_title}`), node('p', 'studentDue', t('students.earliestDue', {time: date(item.due_at)})));
          if (item.bundle) card.append(node('p', 'inputHint', t('students.bundle')));
          for (const point of item.points) card.append(node('p', '', `${point.id} · ${date(point.due_at)} · ${point.mastered ? t('atomic.mastered') : t('atomic.unmastered')}`));
          for (const reason of item.blockers) card.append(node('p', 'studentBlocked', blockedNames[reason]));
          atoms.append(card);
        }
        report.schedule.append(atoms);
      } catch (error) { if (current()) detail.replaceChildren(errorBox(translateMessage(error.message), loadDetail)); }
      finally { busy = false; refresh.disabled = false; }
    }
    await loadDetail();
  }
  const feedbackDialog = node("dialog", "feedbackDialog"), feedbackForm = node("form"), feedbackHeading = node("div", "dialogHeading"), feedbackTitle = node("h2", "", t("portal.feedback.122"));
  const feedbackClose = control("×", "iconButton", () => feedbackDialog.close()); feedbackClose.setAttribute("aria-label", t("portal.close.feedback.123")); feedbackHeading.append(feedbackTitle, feedbackClose);
  const feedbackLabel = node("label", "", t("portal.describe.the.issue.you.encountered.124")), feedbackInput = node("textarea"); feedbackInput.id = "feedbackMessage"; feedbackLabel.htmlFor = feedbackInput.id; feedbackInput.maxLength = 4000; feedbackInput.required = true; feedbackInput.rows = 7;
  const feedbackStatus = node("p", "feedbackStatus"); feedbackStatus.setAttribute("role", "status");
  const helpFeedback = createHelpFeedback(call);
  const correctionFields = node('div', 'correctionFields'); correctionFields.hidden = true;
  const originalPreview = node('p', 'correctionPreview'), replacementPreview = node('p', 'correctionPreview');
  const replacementLabel = node('label', '', t('correction.replacement')), replacementInput = node('textarea');
  replacementInput.id = 'correctionReplacement'; replacementInput.maxLength = 2000; replacementInput.rows = 2;
  replacementLabel.htmlFor = replacementInput.id;
  correctionFields.append(node('h3', '', t('correction.original')), originalPreview,
    node('h3', '', t('correction.preview')), replacementPreview, replacementLabel, replacementInput);
  function previewCorrection() {
    const quote = feedbackContext.correction?.quote;
    if (!quote) return;
    for (const [preview, value] of [[originalPreview, quote.exact], [replacementPreview, replacementInput.value]]) {
      const highlight = node('strong', '', value);
      preview.replaceChildren(document.createTextNode(quote.prefix), highlight, document.createTextNode(quote.suffix));
      renderPlainMath(highlight, value);
    }
  }
  replacementInput.addEventListener('input', previewCorrection);
  const feedbackActions = node("div", "dialogActions"), feedbackCancel = control(t("portal.cancel.125"), "secondaryButton", () => feedbackDialog.close()), feedbackSubmit = node("button", "primaryButton", t("portal.submit.126")); feedbackSubmit.type = "submit";
  feedbackActions.append(feedbackCancel, feedbackSubmit); feedbackForm.append(feedbackHeading, correctionFields, feedbackLabel, helpFeedback.element, feedbackInput, feedbackStatus, feedbackActions); feedbackDialog.append(feedbackForm); document.body.append(feedbackDialog);
  const feedbackFormula = attachFormulaEditing(feedbackInput), replacementFormula = attachFormulaEditing(replacementInput);
  feedbackForm.noValidate = true;
  function showFeedback(context = {}) {
    if (feedbackBusy || feedbackDialog.open) return;
    const matchesSelected = !context.topic_id || selectedDashboard()?.topics?.some((topic) => topic.id === context.topic_id);
    feedbackContext = { ...(selectedCourse && matchesSelected ? { course_id: selectedCourse } : {}), ...context };
    const correction = Boolean(context.correction);
    helpFeedback.open(context);
    feedbackTitle.textContent = context.help_request ? t(context.kind === 'quality' ? 'help.quality' : 'help.request') : correction ? t('correction.title') : context.question_id ? t("portal.report.a.content.error.127") : t("portal.feedback.122");
    correctionFields.hidden = !correction; replacementInput.value = ''; replacementInput.disabled = false;
    feedbackLabel.textContent = t(context.help_request ? context.kind === 'quality' ? 'help.qualityPrompt' : 'help.prompt' : correction ? 'correction.comment' : 'portal.describe.the.issue.you.encountered.124');
    feedbackInput.required = !correction && !context.help_request; feedbackInput.rows = correction ? 2 : 7; feedbackInput.maxLength = correction ? 2000 : 4000;
    previewCorrection();
    feedbackStatus.textContent = ""; feedbackInput.value = ""; feedbackInput.hidden = false; feedbackLabel.hidden = false; feedbackSubmit.hidden = false; feedbackCancel.textContent = t("portal.cancel.125");
    if (!feedbackDialog.open) feedbackDialog.showModal();
    feedbackFormula.sync(); replacementFormula.sync();
    const formula = correction ? replacementFormula : feedbackFormula;
    if (formula.visible) formula.focusAt(0);
    else (correction ? replacementInput : feedbackInput).focus();
  }
  feedbackForm.addEventListener("submit", async (event) => {
    event.preventDefault(); if (feedbackBusy) return;
    if (!feedbackContext.correction && !feedbackContext.help_request && !feedbackInput.value.trim()) {
      feedbackStatus.textContent = feedbackLabel.textContent;
      if (feedbackFormula.visible) feedbackFormula.focusAt(0);
      else feedbackInput.focus();
      return;
    }
    feedbackBusy = true; feedbackSubmit.disabled = true; feedbackClose.disabled = true; feedbackCancel.disabled = true; feedbackStatus.textContent = t(feedbackContext.help_request ? feedbackContext.kind === 'quality' ? 'help.qualitySaving' : 'help.saving' : "portal.saving.feedback.128");
    try {
      feedbackInput.disabled = true; replacementInput.disabled = true; helpFeedback.disable(true);
      const correction = feedbackContext.correction ? {...feedbackContext.correction,
        operation: replacementInput.value === '' ? 'delete' : 'replace', replacement: replacementInput.value, comment: feedbackInput.value.trim()} : null;
      const {course_id, topic_id, task_id, question_id, content_block_id, content_version, request_id, kind, bank_id, group_id} = feedbackContext;
      const result = await call(feedbackContext.help_request ? 'help-requests' : 'feedback', {method: 'POST', body:
        feedbackContext.help_request ? {topic_id, question_id, content_block_id, content_version, request_id, kind, bank_id, group_id, message: feedbackInput.value.trim(), ...helpFeedback.value()}
          : {message: feedbackInput.value.trim() || t('correction.title'), course_id, topic_id, task_id, question_id,
            ...(correction ? {correction} : {})}});
      if (result.status !== "saved") throw new Error(t("portal.feedback.was.not.confirmed.as.saved.please.try.again.129"));
      helpFeedback.element.hidden = true;
      feedbackStatus.textContent = t(feedbackContext.help_request ? feedbackContext.kind === 'quality' ? 'help.qualitySaved' : 'help.saved' : "portal.feedback.saved.thank.you.130"); correctionFields.hidden = true; feedbackInput.hidden = true; feedbackLabel.hidden = true; feedbackSubmit.hidden = true; feedbackCancel.textContent = t("portal.close.131");
    } catch (error) { feedbackStatus.textContent = translateMessage(error.message); }
    finally { feedbackBusy = false; feedbackSubmit.disabled = false; feedbackClose.disabled = false; feedbackCancel.disabled = false; feedbackInput.disabled = false; replacementInput.disabled = false; helpFeedback.disable(false); }
  });
  feedbackDialog.addEventListener("cancel", (event) => { if (feedbackBusy) event.preventDefault(); });
  feedbackDialog.addEventListener('close', () => { feedbackContext = {}; feedbackInput.value = ''; replacementInput.value = '';
    feedbackFormula.sync(); replacementFormula.sync(); helpFeedback.reset(); });
  const contentReporting = installContentReporting(showFeedback);
  feedbackForm.addEventListener('keydown', event => {
    if (!feedbackContext.correction || feedbackSubmit.hidden || feedbackSubmit.disabled
      || !contentReporting.matchesShortcut(event)) return;
    event.preventDefault(); event.stopPropagation();
    feedbackForm.requestSubmit();
  }, true);
  helpReporting = installHelpRequests(bridge.getAccess, context => showFeedback({...context, help_request: true, request_id: crypto.randomUUID()}));

  function syncSnapshot(snapshot) {
    if (!snapshot || snapshot.access.learner_id !== identity?.learner_id) return;
    const directory = snapshot.directory;
    const changed = subjects && JSON.stringify(subjects) !== JSON.stringify(directory.subjects);
    const preferencesChanged = profile && JSON.stringify(profile) !== JSON.stringify(snapshot.profile);
    if (changed || preferencesChanged) {
      catalogSubject = null;
      catalogPicker.reset();
      answerCache.clear();
    }
    subjects = directory.subjects;
    domains = directory.domains;
    dlcMounts = directory.dlc_mounts;
    profile = snapshot.profile;
    if (changed || preferencesChanged) updateUser(snapshot.avatar);
    else if (snapshot.avatar) avatars.display(identity, '', snapshot.avatar);
    if (changed && currentRoute?.path === '/' && !currentRoute.subjectId && !root.inert) void route();
    return changed || preferencesChanged;
  }

  window.addEventListener("hashchange", route);
  document.querySelector('.mainNavigation [data-navigation="banks"]').addEventListener('click', event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey
        && bankRoute(parseRoute()) && !bankReview(parseRoute())) event.preventDefault();
  });
  setInterval(() => { void refreshHelpSummary(true); }, 30000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) saveLearningLocation();
    // On Android the launcher can bring an existing app window forward without loading its start URL.
    else if (installed && currentRoute && !routeInPwaScope(currentPwa, parseRoute())) void navigate(currentPwa.home, true);
    else void refreshHelpSummary(true);
  });
  window.addEventListener('pagehide', saveLearningLocation);
  history.scrollRestoration = "manual";
  return {
    async start() {
      let startupError = null;
      if (installed && !location.hash) {
        const startup = sequence;
        try { await bridge.ensureIdentity(); }
        catch (error) { startupError = error; }
        if (startup !== sequence) return;
        if (location.hash) return route(undefined, null, startupError);
        const key = startupError ? null : learningLocationKey();
        let hash = null;
        try { if (key) hash = localStorage.getItem(key); } catch { /* Storage may be disabled. */ }
        if (restorableHash(currentPwa, hash)) {
          history.replaceState(history.state, '', hash);
          return route(undefined, key);
        }
      }
      if (!location.hash && currentPwa.home !== '#/') history.replaceState(history.state, '', currentPwa.home);
      return route(undefined, null, startupError);
    },
    async showAtomic(next) {
      bridge.leaveTopic();
      root.hidden = false;
      await atomic.open(next.topic_id, 'learn', next);
    },
    syncSnapshot,
    resume() {
      // Existing course controls still reference catalog until the next route.
      catalogSubject = null;
      collectionsData = null;
      catalogPicker.reset();
      answerCache.clear();
      focusMode.invalidateNext();
      if (displayedCourses) void refreshCourses(sequence);
      if (refreshTimer && currentRoute && courseWorkspaceId(currentRoute)) waitForTasks(sequence, 0, true);
    },
    setIdentity(next, snapshot) {
      news.identify(bridge.getIdentityProblem() ? null : next?.learner_id);
      if (identity?.learner_id !== next?.learner_id) { replyDrafts.clear(); helpSummaryAt = 0; showHelpSummary(null); clearWorkspaceLocations(); scrolls.clear(); }
      if (JSON.stringify(identity) !== JSON.stringify(next)) catalogPicker.reset();
      if (identity?.learner_id !== next?.learner_id || identity?.role !== next?.role) { subjects = null; collectionsData = null; }
      if (identity?.learner_id && next?.learner_id !== identity.learner_id) profile = null;
      if (identity && (JSON.stringify(identity.features) !== JSON.stringify(next?.features) || JSON.stringify(identity.topics) !== JSON.stringify(next?.topics))) {
        if (graphDialog.open) graphDialog.close();
        catalog = null; dashboards.clear(); answerCache.clear();
      }
      identity = next;
      syncSnapshot(snapshot);
      updateUser(snapshot?.avatar);
    },
    suspendIdentity() {
      avatars.display(null, '');
      news.identify(null);
      renderedLearningLocation = null;
      focusMode.start(null);
      finishQuestionToolTransition();
      retireTrainingFrame?.();
      retireTrainingFrame = null;
      clearWorkspaceLocations();
      replyDrafts.clear(); showHelpSummary(null); helpSummaryAt = 0;
      catalogPicker.reset();
      contentReporting.clear();
      sequence += 1; stopPageWork(); showMenu(false); bridge.leaveTopic();
      subjects = null; collectionsData = null; catalog = null; profile = null; selectedCourse = null; dashboards.clear(); answerCache.clear(); scrolls.clear();
      paging = false; busyCourse = false; expandedTask = null; root.replaceChildren(); root.hidden = true;
      if (feedbackDialog.open) feedbackDialog.close();
      feedbackInput.value = "";
    },
    permissionsChanged() { configureCarelessMarks(bridge); practiceIntent = null; catalogPicker.reset(); catalog = null; dashboards.clear(); answerCache.clear(); clearWorkspaceLocations(); },
    async identityChanged() { configureCarelessMarks(bridge); practiceIntent = null; review.reset(); atomic.reset(); subjects = null; collectionsData = null; catalog = null; profile = null; dashboards.clear(); answerCache.clear(); scrolls.clear(); clearWorkspaceLocations(); await route(); },
    progressChanged() { practiceIntent = null; dashboards.clear(); answerCache.clear(); focusMode.invalidateNext(); },
    readingReceipt: (receipt, onConfirmed) => courseEntryFooter(receipt, 'acknowledge', onConfirmed),
    completionAction: focusMode.completion, extremeFocus: focusMode.extreme, advancing: focusMode.advancing,
    showFeedback,
    readerHref: focusMode.readerHref,
  };
}
