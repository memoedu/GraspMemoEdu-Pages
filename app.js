import {mountCourseVisual} from './interactive-demo.js?v=3d9c716ff6acc397';
import { t, getLanguage, translateMessage, applyStaticTranslations, learningTitle } from "./i18n.js?v=3d9c716ff6acc397";
import {answerDraft, refreshSubmission, answerReady} from './question-input.js?v=3d9c716ff6acc397';
import {reportableContent, visibleContentTopics} from './content-report.js?v=3d9c716ff6acc397';
import {startPresence} from './presence.js?v=3d9c716ff6acc397';
import {createLearningCache} from './learning-cache.js?v=3d9c716ff6acc397';
import {createReadCache, createContentCache, createValidationCache, readLifetime, contentPath, contentKey} from './response-cache.js?v=3d9c716ff6acc397';

import {installContentProcessing} from './reading-workbench.js?v=3d9c716ff6acc397';
import {answerEditor, readerContent, readerStepTitle as sharedReaderStepTitle, readingBlockTitle, readingSectionTitle, historyContentKey, appendHistoryPageIcons, markHistoryLocked, readerHistorySteps, renderReaderStep, readerHistoryGroup, readerProgress, readerNavigation, readerDrawerState, topicProgress, topicHistory, readingSectionHistory} from './learning-ui.js?v=3d9c716ff6acc397';
import {canCheckAnswer, isCourseSelfRating, selfAssessment, showAnswerButton} from './self-assessment.js?v=3d9c716ff6acc397';
import {mountTopicBacklinks, focusContentNode} from './topic-content.js?v=3d9c716ff6acc397';
import {configureCodeAnalysis, prepareCodeEditor} from './code-workspace.js?v=3d9c716ff6acc397';
import {copyIntoCodeWorkbench, installCodeWorkbench} from './code-workbench.js?v=3d9c716ff6acc397';
import {installGitTool} from './git-tool.js?v=3d9c716ff6acc397';
import {configureJavaExamples, configurePersonalCode, configureTikzPreview} from './code-blocks.js?v=3d9c716ff6acc397';
import {configureCodeAssistant} from './code-assistant.js?v=3d9c716ff6acc397';
import {pageTurn, renderSourceReader} from './learning-ui.js?v=3d9c716ff6acc397';
import {lessonTaskLabel, readingSectionHeading} from './learning-ui.js?v=3d9c716ff6acc397';
import {createTrainingView} from './training.js?v=3d9c716ff6acc397';
import {installButtonHints, clearLearningHint, learningHint, practiceHint} from './beginner-hints.js?v=3d9c716ff6acc397';
import {focusLearningPage, pendingFocusNext} from './focus-mode.js?v=3d9c716ff6acc397';
import {installStudyTools} from './study-tools.js?v=3d9c716ff6acc397';
import {installToolbars, setQuestionTools, toolbarAction, toolbarExtension, withQuestionToolTransition} from './question-tools.js?v=3d9c716ff6acc397';
import {installClipper} from './clipper.js?v=3d9c716ff6acc397';
import {installReadingSelection} from './clipper-lines.js?v=3d9c716ff6acc397';
import {configureWhiteboardTutor} from './whiteboard-tutor.js?v=3d9c716ff6acc397';
import {installTopicNavigation} from './topic-sync-navigation.js?v=3d9c716ff6acc397';
import {installSelectableMath} from './math-presentation.js?v=3d9c716ff6acc397';
import {installAutocomplete} from './autocomplete.js?v=3d9c716ff6acc397';
import {expressionCompletions} from './calculator-policy.js?v=3d9c716ff6acc397';
import {installVoiceInput, refreshVoiceInput, voiceAnswerPending} from './voice-input.js?v=3d9c716ff6acc397';
import {installAnswerConversion, setAnswerCommandInputEnabled} from './answer-conversion.js?v=3d9c716ff6acc397';
import {questionWhiteboard} from './whiteboard-answer.js?v=3d9c716ff6acc397';
import {parsePlatformRoute} from './subjects.js?v=3d9c716ff6acc397';
import {progressiveReadingEnabled} from './progressive-reading.js?v=3d9c716ff6acc397';

let topicTraining = null, topicTrainingKey = null;
let topicPracticePage = null;
function stopTopicTraining() { topicTraining?.stop(); topicTraining = null; topicTrainingKey = null; }

applyStaticTranslations();
const executeJava = (body, signal) => requestNetwork('code/java', {method:'POST', body, signal, timeout:55_000});
configureJavaExamples(executeJava);
configureTikzPreview(body => requestNetwork('code/tikz', {method: 'POST', body, timeout: 50_000}));
configureCodeAnalysis((body, signal) => requestNetwork('code/java',
  {method: 'POST', body, signal, timeout: 10_000}));
function codeTopic() {
  const {path, params} = parsePlatformRoute(location.hash);
  const encoded = /^\/(?:topic|review)\/([^/]+)/.exec(path)?.[1];
  const id = encoded ? safeDecode(encoded) : path === '/reading' && params.get('progressive') === '1' && params.get('topic');
  return id && (access?.topics?.some(topic => topic.id === id) ||
    (notesContext?.id === id && notesContext.learner === access?.learner_id)) ? id : null;
}
function codeHistoryKey() {
  if (!codeServices.account()) return null;
  const topic = codeTopic();
  const {subjectId, path} = parsePlatformRoute(location.hash);
  const group = /^\/banks\/[^/]+\/[^/]+$/.test(path) &&
    document.querySelector('#trainingstepCard')?.dataset.codeGroup;
  if (!topic && !group) return null;
  return JSON.stringify([scope(), access.learner_id, subjectId, topic ? 'topic' : 'group', topic || group]);
}
function safeDecode(value) {
  try { return decodeURIComponent(value); } catch { return null; }
}
const codeServices = {request: requestNetwork, historyKey: codeHistoryKey, identity: () => `${identityGeneration}:${connectionGeneration}`,
  account: () => !identityProblem && access?.role === 'account', login: openIdentity,
  sourceRoute: () => clipper.sourceRoute(),
  openCode: (source, language) => copyIntoCodeWorkbench(null, source, language)};
configurePersonalCode(codeServices);
configureCodeAssistant(codeServices);
installAutocomplete(expressionCompletions());

const $ = (id) => document.getElementById(id);
const STORAGE_PREFIX = "graspmemoedu:";
const REQUEST_TIMEOUT = 18000;
const STATE_TIMEOUT = 9000;
// Source reading responses contain the Topic's original SVGs and all sections.
const CONTENT_TIMEOUT = 60000;
const DEPLOYMENT_REFRESH_INTERVAL = 30000;
const ACCESS_CHECK_INTERVAL = 5000;
const PORTAL_PATH = "access?portal=1";
const FOREGROUND_CHECK_GAP = 1000;

function storageRead(storage, key, fallback = null) {
  return learningCache.read(storage, STORAGE_PREFIX + key, fallback);
}
function storageWrite(storage, key, value) {
  learningCache.write(storage, STORAGE_PREFIX + key, value);
}
function readJSON(key) {
  try { return JSON.parse(storageRead(sessionStorage, key)); } catch { return null; }
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const value = [...bytes].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}
function button(text, className, action, disabled = false) {
  const node = el("button", className, text);
  node.type = "button";
  node.disabled = disabled;
  node.addEventListener("click", action);
  return node;
}
function content(html) {
  return readerContent(html, state?.content_references);
}

let apiBase = "";
let publicMode = false;
let deploymentReady = false;
let deploymentPromise = null;
let deploymentRefreshAt = 0;
let deploymentIdentityMigration = null;
let legacyScopes = [];
let legacyCurrentIdentities = [];
let legacyGuestIdentities = [];
let sessionToken = null;
let sessionPromise = null;
let identityToken = "";
let access = null;
import {setBoardIdentity} from './whiteboard-account.js?v=3d9c716ff6acc397';
function setLearnerAccess(next) {
  const beginner = next?.beginner_mode_enabled === true;
  if (!beginner || next.learner_id !== access?.learner_id) clearLearningHint();
  access = next;
  setBoardIdentity(next, request);
  accessCheckedAt = next ? performance.now() : -Infinity;
  document.documentElement.toggleAttribute('data-beginner-mode', beginner);
}
const learningCache = createLearningCache();
const responseCache = createReadCache(), contentCache = createContentCache();
const validationCache = createValidationCache();
const cacheScope = () => JSON.stringify([apiBase, access?.learner_id, access?.role,
  access?.purpose, access?.is_admin, access?.is_student, access?.is_advanced_learner,
  access?.access_revision || [access?.features, access?.topics]]);
let identityPromise = null;
let identityBusy = false;
let identityLoginMode = "password";
let passwordOnboarding = false;
let identityRecoveryAllowed = true;
let identityRecoveryPromise = null;
let identityGeneration = 0;
let identityProblem = null;
let identitySyncTimer = null;
let identitySyncPromise = null;
let state = null;
let actionBusy = false;
let pauseBusy = false;
let stateBusy = false;
let stateCheckedAt = -Infinity;
let visibleRefreshBusy = false;
let connectionGeneration = 0;
let pollTimer = null;
let pollBusy = false;
let pollTarget = null;
let connectionIssue = null;
let submissionError = null;
let retryAction = null;
let pageMessage = null;
let renderedKey = null;
let mathStyleVersion = null;
let channel = null;
let portal = null;
let clipper = null;
let readingSelection;
let marking, markingLoad, markingToggle, markingExtension;
let readingAppearance = null;
let codeWorkbench;
let gitTool;
let topicNavigation = null, topicNotes = null, notesContext = null, notesLauncher = null, notesLauncherReady = false;
let topicId = null;
let topicSubjectId = null;
let topicCourseId = null;
let pageActive = document.hasFocus();
let answerClock = { key: null, total: 0, started: null };
let historyOpen = true;
let localStep = null;
let accessRefresh = null, accessCheckedAt = -Infinity, portalCheckedAt = -Infinity;
let profileGeneration = 0;
const narrowLayout = window.matchMedia("(max-width: 1000px)");
const drafts = new Map();

const scope = () => apiBase || window.location.origin;
const identityKey = () => `identity:${scope()}`;
const guestIdentityKey = () => `guest-identity:${scope()}`;
const identityRoleKey = () => `identity-role:${scope()}`;
const identityProblemKey = () => `identity-problem:${scope()}`;
const learnerScope = () => access?.learner_id || state?.learner_id || "pending";
const recordKey = () => `submission:${scope()}:${learnerScope()}:${topicId}`;
const draftKey = (step) => `draft:${scope()}:${learnerScope()}:${topicId}:${state.course_version}:${step.attempt_id || state.attempt_id}:${step.id}`;
const can = (feature) => Boolean(access?.features?.includes(feature));
const identityFailure = (error) => error.status === 401 && ["identity_required", "invalid_identity", "identity_expired"].includes(error.code);
const permissionFailure = (error) => error.status === 403 && ["feature_forbidden", "topic_forbidden", "course_forbidden"].includes(error.code);
const stepById = (snapshot, id) => snapshot?.steps?.find(step => step.id === id)
  || snapshot?.guidance_history?.find(step => step.id === id);
const selectedStep = () => stepById(state, state?.current_step_id)
  || state?.steps?.find((step) => step.current)
  || state?.steps?.find((step) => step.id === state.active_step_id);
const activeStep = () => state?.steps?.find((step) => step.id === state.active_step_id);
const readingStatus = () => state?.topic_kind === 'introduction' ? state.reading_status : state?.status;
function readerStepTitle(step) {
  return sharedReaderStepTitle(step, {formatVersion: state?.topic_format_version,
    readingOnly: state?.topic_kind === 'introduction' && !state.has_practice});
}
const mutationPayload = (extra = {}) => ({
  request_id: uuid(),
  expected_revision: state.revision,
  attempt_id: state.attempt_id,
  step_id: state.active_step_id,
  ...extra,
});

class ApiError extends Error {
  constructor(message, status = 0, code = "network_error") {
    super(translateMessage(message));
    this.status = status;
    this.code = code;
  }
}

let deploymentAttempted = false;
async function ensureDeployment({ refresh = false } = {}) {
  if (deploymentReady && !refresh) return;
  if (!deploymentPromise) {
    const pending = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), STATE_TIMEOUT);
      try {
        const early = !deploymentAttempted && typeof startupDeployment !== "undefined" && startupDeployment;
        deploymentAttempted = true;
        const response = (early && await early) || await fetch(new URL("./deployment.json", import.meta.url), { cache: "no-store", credentials: "same-origin", redirect: "error", signal: controller.signal });
        if (!response.ok) throw new Error("deployment_unavailable");
        const deployment = await response.json();
        if (typeof deployment?.api_origin !== "string") throw new Error("deployment_invalid");
        const configured = deployment.api_origin.trim();
        let origin = "";
        if (configured) {
          const url = new URL(configured);
          if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw new Error("deployment_invalid");
          origin = url.origin;
        }
        // Rechecking an unchanged deployment must not disturb identity or pending work.
        if (deploymentReady && origin === apiBase) return;
        const previousOrigin = deploymentReady ? scope() : null;
        // Previous connection values are migration sources only, never API routing.
        const oldAddress = storageRead(localStorage, "api-base", "");
        const lastOrigin = storageRead(localStorage, "last-api-origin", "");
        const candidates = [window.location.origin];
        if (previousOrigin) candidates.unshift(previousOrigin);
        for (const source of [oldAddress, lastOrigin].filter(Boolean)) {
          try {
            const old = new URL(source);
            if (["http:", "https:"].includes(old.protocol) && !old.username && !old.password) candidates.unshift(old.origin);
          } catch { /* Invalid old configuration is never used for a request. */ }
        }
        legacyScopes = [...new Set(candidates)];
        legacyCurrentIdentities = [...new Set(legacyScopes.map((source) => storageRead(localStorage, `identity:${source}`, "")).filter(Boolean))];
        legacyGuestIdentities = [...new Set(legacyScopes.map((source) => storageRead(localStorage, `guest-identity:${source}`, "")).filter(Boolean))];
        if (previousOrigin) {
          // Existing identity migration verifies the old token with /access before
          // writing it into the new scope. Never turn a failed account into a guest.
          deploymentIdentityMigration = access && identityToken
            ? { origin: previousOrigin, token: identityToken, learner: access.learner_id, role: access.role } : deploymentIdentityMigration;
          sessionToken = null;
          setLearnerAccess(null);
        }
        apiBase = origin;
        publicMode = Boolean(configured);
        identityToken = storageRead(localStorage, identityKey(), "");
        const savedProblem = storageRead(localStorage, identityProblemKey());
        identityProblem = ["invalid_identity", "identity_expired"].includes(savedProblem) ? savedProblem : null;
        deploymentReady = true;
        renderIdentity();
      } catch (error) {
        throw new ApiError(t("服务暂不可用，请稍后重试。"), 0, error.message === "deployment_invalid" ? "deployment_invalid" : "deployment_unavailable");
      } finally { clearTimeout(timer); }
    })();
    deploymentPromise = pending;
    pending.finally(() => { if (deploymentPromise === pending) deploymentPromise = null; }).catch(() => {});
  }
  await deploymentPromise;
}

async function refreshFailedDeployment(error, failedBase) {
  if (!publicMode || !(["network_error", "timeout"].includes(error.code)
      || [502, 503, 504, 530].includes(error.status))) return false;
  if (apiBase !== failedBase) return "changed";
  if (deploymentPromise) {
    try { await deploymentPromise; } catch { return false; }
    return apiBase !== failedBase ? "changed" : "same";
  }
  if (Date.now() < deploymentRefreshAt) return false;
  deploymentRefreshAt = Date.now() + DEPLOYMENT_REFRESH_INTERVAL;
  try { await ensureDeployment({ refresh: true }); }
  catch { return false; } // Preserve the original failure; a broken config cannot reroute us.
  return apiBase !== failedBase ? "changed" : "same";
}

function retireLegacyConnection() {
  // Remember the scope only after this service has verified the learning identity.
  storageWrite(localStorage, "last-api-origin", scope());
  storageWrite(localStorage, "api-base", null);
  for (const source of legacyScopes) storageWrite(sessionStorage, `pairing:${source}`, null);
  legacyCurrentIdentities = [];
  legacyGuestIdentities = [];
}

async function request(path, options = {}) {
  const method = options.method || 'GET';
    const endpoint = path.split('?')[0];
    const mutation = method !== 'GET' && !endpoint.startsWith('clipper/') &&
      !endpoint.startsWith('progressive-reading/topic-notes') &&
      !['presence', 'announcements', 'subject-search', 'answer-conversion', 'voice-input/transcribe', 'voice-input/stream',
      'whiteboard/recognize','whiteboard/account','whiteboard/feedback'].includes(endpoint);
    // Selecting a course only updates preferences. Keep the other workspace's
    // cached reads; learning writes and identity changes still invalidate all.
    const invalidateReads = () => endpoint === 'catalog/select'
      ? responseCache.clear('catalog', 'profile', 'dashboard') : responseCache.clear();
    if (mutation) invalidateReads();
    const editsProfile = mutation && ['profile', 'profile/avatar', 'catalog/select'].includes(endpoint);
    if (editsProfile) profileGeneration++;
  try {
    const ttl = readLifetime(path);
    if (method === 'GET' && ttl && access && !options.fresh && !options.bootstrap
        && !options.identityOverride && !options.suppressIdentity && !options.identityOperation) {
      const generation = identityGeneration, connection = connectionGeneration;
      const result = await responseCache.get(JSON.stringify([cacheScope(), generation, path]), ttl,
          () => requestNetwork(path, options), connection, endpoint);
      if (generation !== identityGeneration || connection !== connectionGeneration)
        throw new ApiError(t("身份或学习页面已更新，请重试。"), 0, "connection_changed");
      return result;
    }
    return await requestNetwork(path, options);
    } finally {
      if (mutation) invalidateReads();
      if (editsProfile) profileGeneration++;
    }
}

async function requestNetwork(path, options = {}) {
  const { method = "GET", body, bootstrap = false, timeout = REQUEST_TIMEOUT, signal, reauthenticated = false, skipIdentity = false, suppressIdentity = false, identityOverride, identityOperation = false, deploymentRetried = false, keepalive = false, contentRetried = false, stateRetried = false, responseFormat = "json" } = options;
  signal?.throwIfAborted();
  const identityEpoch = identityGeneration;
  if (!deploymentReady) await ensureDeployment();
  if (!bootstrap && !skipIdentity) await ensureIdentity();
  const generation = connectionGeneration;
  const storedIdentity = storageRead(localStorage, identityKey(), "");
  const base = apiBase;
  const local = !publicMode;
  if (!bootstrap && local && !sessionToken) await ensureSession();
  const changed = () => base !== apiBase || identityEpoch !== identityGeneration || (!identityOperation && generation !== connectionGeneration)
    || (!bootstrap && storedIdentity !== storageRead(localStorage, identityKey(), ""));
  if (changed()) throw new ApiError(t("身份或学习页面已更新，请重试。"), 0, "connection_changed");
  const headers = { Accept: responseFormat === "blob" ? "application/octet-stream, image/*" : "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (!bootstrap) {
    if (local) headers["X-Learning-Session"] = sessionToken;
    const currentIdentity = identityOverride ?? identityToken;
    if (!suppressIdentity && currentIdentity) headers["X-Learning-Identity"] = currentIdentity;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const accessSnapshot = access;
    // The first portal read establishes the learner. Reuse its fingerprint
    // in this identity epoch only. The server hashes the authenticated access
    // as part of the snapshot, even when only sending an access reference.
    const validationScope = path === PORTAL_PATH ? base : cacheScope();
    const validationTicket = validationCache.prepare(JSON.stringify([validationScope, identityEpoch, path]));
    const contentTicket = contentPath(path, method) && access && !bootstrap
      ? await contentCache.prepare(cacheScope(), contentKey(path),
          !access.is_admin && !path.startsWith('reading-library?')) : null;
    if (changed()) throw new ApiError(t("身份或学习页面已更新，请重试。"), 0, "connection_changed");
    const contentQuery = contentTicket ? `${path.includes('?') ? '&' : '?'}content_revision=${contentRetried ? '1' : contentTicket.record?.revision || '1'}` : '';
    const query = new URLSearchParams({access_revision: accessSnapshot?.access_revision || '1'});
    if (method === 'GET') query.set('state_revision', stateRetried ? '1' : validationTicket.record?.revision || '1');
    const response = await fetch(`${base}/api/${path}${contentQuery}${(path + contentQuery).includes('?') ? '&' : '?'}${query}`, {
      method,
      keepalive,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
      credentials: local ? "same-origin" : "omit",
      cache: "no-store",
      redirect: "error",
    });
    if (responseFormat === "blob" && response.ok) {
      const blob = await response.blob();
      if (changed()) throw new ApiError(t("身份或学习页面已更新。"), 0, "connection_changed");
      return blob;
    }
    let result;
    try { result = await response.json(); } catch {
      throw new ApiError(t("服务暂时无法返回学习内容，请稍后重试。"), response.status, "invalid_response");
    }
    if (changed()) throw new ApiError(t("身份或学习页面已更新。"), 0, "connection_changed");
    if (!response.ok) {
      const detail = result?.detail;
      if (local && !bootstrap && !reauthenticated && response.status === 401 && ["authentication_required", "invalid_session"].includes(detail?.code)) {
        sessionToken = null;
        await ensureSession();
        return request(path, { method, body, timeout, signal, skipIdentity, suppressIdentity, identityOverride, identityOperation, responseFormat, reauthenticated: true });
      }
      const message = ["authentication_required", "invalid_session"].includes(detail?.code) ? t("服务暂不可用，请稍后重试。") : typeof detail === "string" ? detail : detail?.message || t("操作未完成，请刷新学习进度后重试。");
      throw new ApiError(message, response.status, detail?.code || "request_error");
    }
    try {
      result = validationCache.decode(result, validationTicket,
        value => contentTicket ? contentCache.decode(value, contentTicket) : value, accessSnapshot);
    } catch (error) {
      if (!['content_cache_miss', 'state_cache_miss', 'access_cache_miss'].includes(error.message)
          || stateRetried || method !== 'GET') throw error;
      return requestNetwork(path, {method, body, timeout, signal, skipIdentity, suppressIdentity, identityOverride,
        identityOperation, contentRetried: true, stateRetried: true});
    }
    if (!bootstrap && !skipIdentity) identityRecoveryAllowed = true;
    return result;
  } catch (error) {
    signal?.throwIfAborted();
    const failure = error instanceof ApiError ? error : error.name === "AbortError"
      ? new ApiError(t("等待服务响应超时。已保存的进度不会丢失，请重试。"), 0, "timeout")
      : new ApiError(t("服务暂不可用，请稍后重试。"), 0, "network_error");
    clearTimeout(timer);
    const refresh = !deploymentRetried && await refreshFailedDeployment(failure, base);
    if (refresh === "changed") {
      // A failed write may already have reached the backend. Only reads can be
      // replayed here; existing submission reconciliation handles uncertain writes.
      if (method === "GET" && identityEpoch === identityGeneration) {
        return request(path, { method, body, bootstrap, timeout, signal, reauthenticated, skipIdentity, suppressIdentity, identityOverride, identityOperation, responseFormat, deploymentRetried: true });
      }
    }
    // A short gateway outage can leave deployment.json unchanged.
    if (refresh === "same" && method === "GET" && !bootstrap && !identityOperation &&
        !changed() && (failure.status === 502 || failure.code === "network_error")) {
      await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 500));
      signal?.throwIfAborted();
      if (!changed()) return requestNetwork(path, {...options, deploymentRetried: true});
    }
    if (publicMode && !bootstrap && !identityOperation && !changed() &&
        ([502, 503, 504].includes(failure.status) || ["network_error", "timeout"].includes(failure.code))) {
      if (method === "GET") failure.message = t("暂时无法连接学习服务。请保留当前页面，稍后重试。");
      if (method === "POST" && ["submit", "training/submit", "training/local-submit"].includes(path.split("?")[0]))
        failure.message = t("暂时无法确认答案是否提交成功。请等连接恢复后先核对答题记录，避免重复提交。");
    }
    throw failure;
  } finally { clearTimeout(timer); }
}

async function fetchGuideAsset(value, subjectId, retried = false) {
  await ensureDeployment();
  await ensureIdentity();
  if (!publicMode) await ensureSession();
  const base = new URL(apiBase || window.location.origin);
  const url = new URL(value, base);
  const prefix = `/subject-guide-assets/${encodeURIComponent(subjectId)}/`;
  if (!/^[a-z][a-z0-9-]*$/.test(subjectId) || url.origin !== base.origin
      || url.username || url.password || !url.pathname.startsWith(prefix)
      || url.pathname.slice(prefix.length).split('/').some(part => {
        try { const decoded = decodeURIComponent(part); return !decoded || ['.', '..'].includes(decoded) || /[\\/\u0000]/.test(decoded); }
        catch { return true; }
      })) throw new ApiError(t('portal.content.unavailable.26'), 403, 'invalid_guide_asset');
  const epoch = identityGeneration, generation = connectionGeneration, token = identityToken;
  const headers = {'X-Learning-Identity': token};
  if (!publicMode) headers['X-Learning-Session'] = sessionToken;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  const changed = () => epoch !== identityGeneration || generation !== connectionGeneration || token !== identityToken;
  try {
    const response = await fetch(url, {headers, signal:controller.signal, credentials:publicMode ? 'omit' : 'same-origin', redirect:'error', cache:'no-store'});
    if (changed()) throw new ApiError(t('身份或学习页面已更新。'), 0, 'connection_changed');
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      const detail = data?.detail;
      if (!publicMode && !retried && response.status === 401 && ['authentication_required','invalid_session'].includes(detail?.code)) {
        sessionToken = null; await ensureSession();
        if (changed()) throw new ApiError(t('身份或学习页面已更新。'), 0, 'connection_changed');
        return fetchGuideAsset(value, subjectId, true);
      }
      throw new ApiError(detail?.message || t('portal.content.unavailable.26'), response.status, detail?.code || 'guide_asset_unavailable');
    }
    const blob = await response.blob();
    if (changed()) throw new ApiError(t('身份或学习页面已更新。'), 0, 'connection_changed');
    if (blob.size > 20 * 1024 * 1024) throw new ApiError(t('portal.content.unavailable.26'), 413, 'guide_asset_too_large');
    return blob;
  } finally { clearTimeout(timer); }
}

async function ensureSession() {
  if (sessionToken) return;
  if (!sessionPromise) {
    sessionPromise = request("session", { bootstrap: true, timeout: STATE_TIMEOUT })
      .then((result) => {
        if (!result.session_token) throw new ApiError(t("服务未提供有效的会话信息。"), 0, "invalid_session");
        sessionToken = result.session_token;
      })
      .finally(() => { sessionPromise = null; });
  }
  await sessionPromise;
}

function rememberIdentity(result, snapshot) {
  if (!result?.identity_token || !["guest", "account"].includes(result.access?.role) || !Array.isArray(result.access.features) || !Array.isArray(result.access.topics)) throw new ApiError(t("服务暂不可用，请稍后重试。"), 0, "invalid_access");
  const migration = deploymentIdentityMigration;
  if (migration && migration.token === result.identity_token && migration.learner === result.access.learner_id && migration.role === result.access.role) {
    // Only the verified same learner may carry tab-local drafts/timers/uncertain
    // submission IDs across an endpoint change. Keep any newer destination value.
    for (const kind of ["draft", "elapsed", "submission"]) {
      const oldPrefix = `${kind}:${migration.origin}:${migration.learner}:`;
      const newPrefix = `${kind}:${scope()}:${migration.learner}:`;
      try {
        for (const key of Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index))) {
          if (!key?.startsWith(STORAGE_PREFIX + oldPrefix)) continue;
          const target = newPrefix + key.slice(STORAGE_PREFIX.length + oldPrefix.length);
          if (storageRead(sessionStorage, target) === null) storageWrite(sessionStorage, target, sessionStorage.getItem(key));
        }
      } catch { /* Disabled browser storage does not affect server progress. */ }
      for (const [key, value] of [...drafts]) {
        if (key.startsWith(oldPrefix) && !drafts.has(newPrefix + key.slice(oldPrefix.length))) drafts.set(newPrefix + key.slice(oldPrefix.length), value);
      }
    }
  }
  deploymentIdentityMigration = null;
  identityToken = result.identity_token;
  setLearnerAccess(result.access);
  identityProblem = null;
  storageWrite(localStorage, identityProblemKey(), null);
  storageWrite(localStorage, identityRoleKey(), access.role);
  if (access.role === "guest") storageWrite(localStorage, guestIdentityKey(), identityToken);
  storageWrite(localStorage, identityKey(), identityToken);
  portalCheckedAt = performance.now();
  renderIdentity(snapshot);
}

async function obtainGuestIdentity({ createIfMissing = true } = {}) {
  if (!deploymentReady) await ensureDeployment();
  const savedGuest = storageRead(localStorage, guestIdentityKey(), "");
  const candidates = [...new Set([savedGuest, ...legacyGuestIdentities].filter(Boolean))];
  for (const token of candidates) {
    try {
      const guestAccess = await request("access", { skipIdentity: true, identityOverride: token, timeout: STATE_TIMEOUT, identityOperation: true });
      if (guestAccess.role === "guest") return { identity_token: token, access: guestAccess };
    } catch (error) {
      if (!identityFailure(error)) throw error;
    }
    if (storageRead(localStorage, guestIdentityKey()) === token) storageWrite(localStorage, guestIdentityKey(), null);
    legacyGuestIdentities = legacyGuestIdentities.filter((candidate) => candidate !== token);
  }
  if (!createIfMissing) return null;
  return request("access/guest", { method: "POST", body: {}, skipIdentity: true, suppressIdentity: true, identityOperation: true });
}

async function ensureIdentity() {
  if (!deploymentReady) await ensureDeployment();
  if (identityProblem) throw new ApiError(identityProblemMessage(), 401, identityProblem);
  if (identityToken && access) return;
  if (!identityPromise) {
    const pending = (async () => {
      const candidates = [...new Set([identityToken, ...legacyCurrentIdentities].filter(Boolean))];
      for (const token of candidates) {
        try {
          const result = await request(portal ? PORTAL_PATH : "access", { skipIdentity: true, identityOverride: token, timeout: STATE_TIMEOUT, identityOperation: true });
          const currentAccess = result.access || result; // Older servers return plain access.
          // An already saved guest is validated when the account switches
          // back. Only discover and migrate a guest when this scope lacks one.
          if (currentAccess.role === "account" && !storageRead(localStorage, guestIdentityKey(), "")) {
            const guest = await obtainGuestIdentity({ createIfMissing: false });
            if (guest) storageWrite(localStorage, guestIdentityKey(), guest.identity_token);
          }
          rememberIdentity({ identity_token: token, access: currentAccess }, result.directory ? result : null);
          retireLegacyConnection();
          return;
        } catch (error) {
          if (!identityFailure(error)) throw error;
          if (accountIdentity(token) || error.code === "identity_expired") {
            blockAccountIdentity(error);
            throw error;
          }
          if (identityToken === token) forgetInvalidIdentity();
          legacyCurrentIdentities = legacyCurrentIdentities.filter((candidate) => candidate !== token);
          legacyGuestIdentities = legacyGuestIdentities.filter((candidate) => candidate !== token);
        }
      }
      rememberIdentity(await obtainGuestIdentity());
      retireLegacyConnection();
    })();
    identityPromise = pending;
    pending.finally(() => { if (identityPromise === pending) identityPromise = null; }).catch(() => {});
  }
  await identityPromise;
}

function forgetInvalidIdentity() {
  if (storageRead(localStorage, identityKey()) === identityToken) storageWrite(localStorage, identityKey(), null);
  if (storageRead(localStorage, guestIdentityKey()) === identityToken) storageWrite(localStorage, guestIdentityKey(), null);
  legacyCurrentIdentities = legacyCurrentIdentities.filter((candidate) => candidate !== identityToken);
  legacyGuestIdentities = legacyGuestIdentities.filter((candidate) => candidate !== identityToken);
  identityToken = "";
  setLearnerAccess(null);
}

function accountIdentity(token = identityToken) {
  if (!token) return false;
  if (token === identityToken && access?.role === "account") return true;
  for (const source of new Set([scope(), ...legacyScopes])) {
    if (storageRead(localStorage, `identity:${source}`) === token && storageRead(localStorage, `identity-role:${source}`) === "account") return true;
  }
  const guests = [storageRead(localStorage, guestIdentityKey()), ...legacyGuestIdentities].filter(Boolean);
  return guests.length > 0 && !guests.includes(token);
}

function identityProblemMessage() {
  return identityProblem === "identity_expired" ? t("账号登录已到期，请重新登录。原游客记录仍可使用。") : t("账号登录已失效，请重新登录。原游客记录仍可使用。");
}

function renderIdentityNotice() {
  const notice = $("identityNotice");
  notice.hidden = !identityProblem;
  if (!identityProblem) { notice.replaceChildren(); return; }
  const actions = el("div", "noticeActions");
  actions.append(button(t("重新登录"), "primaryButton", openIdentity, identityBusy), button(t("使用原游客身份"), "secondaryButton", returnToGuest, identityBusy));
  notice.replaceChildren(el("h2", "", t("账号需要重新登录")), el("p", "", identityProblemMessage()), actions);
}

function invalidateIdentityView() {
  $("passwordSetupDialog").close();
  clearLearningHint();
  syncAnswerClock(true);
  identityGeneration += 1;
  connectionGeneration += 1;
  demoFillGeneration += 1;
  identityPromise = null;
  clearLearningView();
  drafts.clear();
  responseCache.clear();
  contentCache.clear();
  validationCache.clear();
  portal?.suspendIdentity();
}

function blockAccountIdentity(error) {
  if (!identityProblem) {
    identityProblem = error.code === "identity_expired" ? "identity_expired" : "invalid_identity";
    storageWrite(localStorage, identityProblemKey(), identityProblem);
    forgetInvalidIdentity();
    storageWrite(localStorage, identityRoleKey(), null);
    invalidateIdentityView();
    channel?.postMessage({ type: "identity-changed", scope: scope() });
  }
  renderIdentity();
}

function scheduleIdentitySync() {
  clearTimeout(identitySyncTimer);
  identitySyncTimer = setTimeout(() => { void syncExternalIdentity(); }, 0);
}

async function syncExternalIdentity() {
  if (!deploymentReady || identitySyncPromise) return;
  const savedToken = storageRead(localStorage, identityKey(), "");
  const savedProblem = storageRead(localStorage, identityProblemKey());
  const nextProblem = ["invalid_identity", "identity_expired"].includes(savedProblem) ? savedProblem : null;
  if (savedToken === identityToken && nextProblem === identityProblem) return;
  invalidateIdentityView();
  identityToken = savedToken;
  setLearnerAccess(null);
  identityProblem = nextProblem;
  identityBusy = false;
  identityRecoveryAllowed = true;
  $("identityDialog").close();
  renderIdentity();
  if (identityProblem) return;
  const pending = (async () => { if (portal) await portal.identityChanged(); else if (topicId) await start(); })();
  identitySyncPromise = pending;
  try { await pending; }
  finally {
    if (identitySyncPromise === pending) identitySyncPromise = null;
    if (storageRead(localStorage, identityKey(), "") !== identityToken) scheduleIdentitySync();
  }
}

function clearLearningView(keepView = false) {
  stopTopicTraining();
  topicPracticePage = null;
  topicReaders = null;
  localStep = null;
  stopPolling();
  state = null;
  renderedKey = null;
  submissionError = null;
  retryAction = null;
  connectionIssue = null;
  pageMessage = null;
  actionBusy = false;
  pauseBusy = false;
  stateBusy = false;
  stateCheckedAt = -Infinity;
  pollBusy = false;
  if (keepView) return;
  $("courseShell").hidden = true;
  setQuestionTools($("stepCard"));
  $("stepCard").replaceChildren();
  $("moduleResult").replaceChildren();
  $("lessonTitle").textContent = t("site.title");
  $("lessonProgress").hidden = true;
  $("progressCaption").hidden = true;
  $("historyPanel").replaceChildren(el("p", "historyHint", t("正在读取学习记录…")));
  $("loadingState").replaceChildren(el("span", "spinner"), el("h2", "", t("正在读取学习进度")), el("p", "", t("稍等片刻，课程将在这里打开。")));
  $("loadingState").hidden = false;
  renderConnectionNotice();
  renderPageNotice();
}

async function switchIdentity(result) {
  invalidateIdentityView();
  rememberIdentity(result);
  retireLegacyConnection();
  channel?.postMessage({ type: "identity-changed", scope: scope() });
  $("identityDialog").close();
  if (result.offer_password_setup === true) openPasswordSetup(true);
  if (portal) await portal.identityChanged();
  else if (topicId) await start();
}

async function recoverIdentity(error) {
  if (!identityFailure(error)) return false;
  if (identityProblem) return true;
  if (accountIdentity() || error.code === "identity_expired") { blockAccountIdentity(error); return true; }
  if (identityRecoveryPromise) return false;
  if (!identityRecoveryAllowed) return false;
  identityRecoveryAllowed = false;
  forgetInvalidIdentity();
  invalidateIdentityView();
  const pending = (async () => {
    const guest = await obtainGuestIdentity();
    await switchIdentity(guest);
  })();
  identityRecoveryPromise = pending;
  try { await pending; return true; }
  catch (recoveryError) {
    connectionIssue = recoveryError;
    renderConnectionNotice();
    if (!state) renderUnavailable();
    return true;
  }
  finally { if (identityRecoveryPromise === pending) identityRecoveryPromise = null; }
}

function refreshMarking() {
  if (marking) { marking.refresh(); return; }
  if (!markingToggle || markingLoad || !markingIdentity()) return;
  markingLoad = import('./content-marking.js?v=3d9c716ff6acc397').then(({installContentMarking}) => {
    marking = installContentMarking({request, toggle: markingToggle, extension: markingExtension,
      identity: markingIdentity, scope: () => `${apiBase}:${identityGeneration}`, origin: () => apiBase || location.origin,
      appearance: () => readingAppearance, readingSelection,
      topicCut: () => Boolean(noteTopic() && document.querySelector('#topicNotesPanel:not([hidden])')),
    });
  }).catch(() => { readingAppearance?.root.removeAttribute('data-reading-pending'); })
    .finally(() => { markingLoad = null; });
}

function renderIdentity(snapshot) {
  readingSelection?.refresh();
  clipper?.refresh();
  refreshMarking();
  void topicNavigation?.refresh();
  if (notesLauncherReady) refreshNotes();
  codeWorkbench?.refresh();
  gitTool?.refresh();
  setAnswerCommandInputEnabled(!identityProblem && access?.answer_command_input_enabled === true);
  const guest = access?.role === "guest";
  const name = identityProblem ? t("未登录") : !access || guest ? t("游客") : access.display_name || t("学习账号");
  $("identityName").textContent = name;
  const action = identityProblem ? t("重新登录") : !access || guest ? t("account.login") : t("切换账号");
  $("identityAction").textContent = action;
  $("identityButton").setAttribute("aria-label", t("reader.identityAria", { action, name }));
  $("identityButton").disabled = identityBusy;
  $("logoutButton").disabled = identityBusy;
  $("passwordSetupButton").hidden = access?.role !== "account" || access.has_password !== false;
  $("passwordSetupButton").disabled = identityBusy;
  $("identityDialogStatus").textContent = identityProblem ? identityProblemMessage() : guest || !access ? t("当前使用游客身份。") : t("reader.currentAccount", { name, purpose: access.purpose === "test" ? t("（测试账号）") : "" });
  $("guestIdentityButton").hidden = guest || (!access && !identityProblem);
  $("guestIdentityButton").textContent = identityProblem ? t("使用原游客身份") : t("退出并切回游客");
  $("identitySubmitButton").disabled = identityBusy;
  $("guestIdentityButton").disabled = identityBusy;
  $("passwordLoginMethod").disabled = identityBusy;
  $("invitationLoginMethod").disabled = identityBusy;
  $("passwordLoginFields").disabled = identityBusy || identityLoginMode !== "password";
  $("invitationLoginFields").disabled = identityBusy || identityLoginMode !== "invitation";
  $("passwordSetupFields").disabled = identityBusy;
  $("dismissPasswordSetupButton").textContent = t(passwordOnboarding ? "account.skipSetup" : "action.cancel");
  $("dismissPasswordSetupButton").disabled = identityBusy;
  $("savePasswordSetupButton").disabled = identityBusy;
  $("closeIdentityButton").disabled = identityBusy;
  $("cancelIdentityButton").disabled = identityBusy;
  $("guestDemoOption").hidden = !canUseDemo();
  $("guestDemoCheckbox").checked = canUseDemo() && storageRead(localStorage, demoPreferenceKey(), "false") === "true";
  renderIdentityNotice();
  portal?.setIdentity(access, snapshot);
  refreshVoiceInput();
}

function featureMessage(feature) {
  if (feature === "pause_topic" && access?.role === "guest") return t("该功能需注册账号才能使用");
  const names = { learn: t("继续学习"), submit_answer: t("作答"), review_history: t("回看"), skip_module: t('lesson.pause') };
  return t("reader.featureUnavailable", { feature: names[feature] || t("此") });
}
function allowFeature(feature) {
  if (can(feature)) return true;
  pageMessage = featureMessage(feature);
  retryAction = null;
  renderPageNotice();
  announce(pageMessage);
  return false;
}

function renderAccessUnavailable() {
  clearLearningView();
  const target = $("loadingState");
  const empty = !access?.topics?.length;
  target.replaceChildren(el("h2", "", empty ? t("暂时没有可学习的课程") : t("当前课程尚未开放")), el("p", "", access?.role === "account" ? t("请联系管理员，为你的账号开放课程。") : t("当前没有可进入的课程，请稍后再试。")));
  target.append(button(t("account.login"), "primaryButton", openIdentity));
  $("historyPanel").replaceChildren(el("p", "historyHint", t("暂无学习记录。")));
  renderIdentity();
}

async function refreshAccess(fresh = false) {
  if (accessRefresh) return accessRefresh;
  if (!fresh && access && performance.now() - accessCheckedAt < ACCESS_CHECK_INTERVAL) return;
  accessRefresh = (async () => {
    const previous = access;
    const generation = profileGeneration;
    const result = await request(PORTAL_PATH, { skipIdentity: true, timeout: STATE_TIMEOUT, fresh: true });
    if (generation !== profileGeneration || access !== previous) return;
    const next = result.access || result;
    portalCheckedAt = performance.now();
    if (next.learner_id !== access?.learner_id && access) throw new ApiError(t("当前身份已更新，请重新读取。"), 0, "connection_changed");
    if (next.access_revision && next.access_revision === access?.access_revision) {
      accessCheckedAt = performance.now();
      if (result.directory && portal?.syncSnapshot(result)) responseCache.clear();
      return;
    }
    setLearnerAccess(next);
    renderIdentity(result.directory ? result : null);
    if (previous?.access_revision && next.access_revision !== previous.access_revision) {
      responseCache.clear(); validationCache.clear();
      // A name change must not tear down a lesson or an open editor.
      if (JSON.stringify({...previous, display_name: next.display_name, access_revision: next.access_revision})
          === JSON.stringify(next)) return;
      // Route authorization errors can themselves refresh access. Do not await
      // that route from the access flight, or both promises would wait forever.
      void portal?.identityChanged();
    }
  })();
  try { await accessRefresh; } finally { accessRefresh = null; }
}

function persistSubmission(record) {
  storageWrite(sessionStorage, recordKey(), record ? JSON.stringify(record) : null);
}
function draftValue(step) {
  const key = draftKey(step);
  return drafts.get(key) ?? storageRead(sessionStorage, key, "");
}
function saveDraft(step, answer) {
  const key = draftKey(step);
  drafts.set(key, answer);
  storageWrite(sessionStorage, key, answer);
}
function demoPreferenceKey() { return `guest-demo:${scope()}:${learnerScope()}`; }
function canUseDemo() { return access?.role === "guest" || Boolean(access?.is_admin); }
let demoFillGeneration = 0;
async function prefillDemoAnswer(step) {
  const input = $("answerInput");
  if (!canUseDemo() || !$("guestDemoCheckbox").checked || !input || !step?.actions?.includes("submit")) return;
  const key = draftKey(step);
  if (input.value || drafts.has(key) || storageRead(sessionStorage, key) !== null) return;
  const generation = ++demoFillGeneration, token = identityToken, topic = topicId;
  try {
    const result = await topicRequest("demo-answer", { timeout: STATE_TIMEOUT });
    if (generation !== demoFillGeneration || !input.isConnected || identityToken !== token || topicId !== topic
        || !canUseDemo() || !$("guestDemoCheckbox").checked || result.step_id !== step.id
        || result.question_id !== step.question_id || input.value || drafts.has(key)
        || storageRead(sessionStorage, key) !== null || typeof result.answer !== "string") return;
    input.value = result.answer;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  } catch { if (input.isConnected && generation === demoFillGeneration && $("guestDemoCheckbox").checked) announce(t("标准答案暂时无法填入，可重新勾选或自行作答。")); }
}
function announce(message) { $("announcer").textContent = message; }
function notifyOtherTabs() {
  responseCache.clear();
  channel?.postMessage({ type: "state-changed", scope: scope(), learner_id: learnerScope(), topic_id: topicId, revision: state?.revision });
  portal?.progressChanged();
}

function topicRequest(path, options) {
  if (!topicId) throw new ApiError(t("请先选择学习内容。"), 0, "topic_required");
  const subject = topicSubjectId ? `&subject_id=${encodeURIComponent(topicSubjectId)}` : "";
  const course = topicCourseId ? `&course_id=${encodeURIComponent(topicCourseId)}` : "";
  return request(`${path}${path.includes("?") ? "&" : "?"}topic_id=${encodeURIComponent(topicId)}${subject}${course}`, options);
}

function syncAnswerClock(forcePause = false) {
  const now = performance.now();
  if (answerClock.started !== null) answerClock.total += Math.max(0, now - answerClock.started);
  if (answerClock.key) storageWrite(sessionStorage, answerClock.key, String(Math.round(answerClock.total)));
  const step = selectedStep();
  const key = topicId && step && ["example", "practice"].includes(step.kind)
    ? `elapsed:${scope()}:${learnerScope()}:${topicId}:${step.attempt_id || state.attempt_id}:${step.id}` : null;
  if (key !== answerClock.key) {
    const saved = Number(key && storageRead(sessionStorage, key, "0"));
    answerClock = { key, total: Number.isFinite(saved) ? Math.max(0, saved) : 0, started: null };
  }
  const running = !forcePause && key && pageActive && !document.hidden && !$("appLayout").hidden
    && state.status === "in_progress" && step.id === state.active_step_id && ["choice", "answer"].includes(step.phase)
    && !state.pending_submission_id && !actionBusy && !pauseBusy;
  answerClock.started = running ? now : null;
  return Math.min(86400000, Math.round(answerClock.total));
}

// A reader belongs to one open Topic. Share the full group between its
// checkpoints, including pending reads, but never across access/version changes.
let topicReaders;
function prepareReaders(next) {
  const key = JSON.stringify([cacheScope(), identityGeneration, topicSubjectId, topicCourseId,
    next.topic_id, next.course_version, next.publication_version, next.dependency_ready, next.topic_locked]);
  if (topicReaders?.key !== key) {
    const groups = new Map();
    const id = ref => JSON.stringify([ref.bank_id, ref.group_id ?? ref.id, ref.version]);
    const remember = reader => groups.set(id(reader), reader);
    function load(ref) {
      if (groups.has(id(ref))) return groups.get(id(ref));
      const query = new URLSearchParams({bank_id: ref.bank_id, group_id: ref.group_id, reader: 1, embedded: 1});
      const pending = topicRequest('training/group?' + query, {fresh: true}).then(reader => {
        if (reader.version !== ref.version) throw new Error(t('review.invalidState'));
        remember(reader);
        return reader;
      }).catch(error => { groups.delete(id(ref)); throw error; });
      groups.set(id(ref), pending);
      return pending;
    }
    function seed(ref, pending) {
      const task = pending.then(reader => {
        if (topicReaders?.key !== key) return null;
        if (reader && id(reader) === id(ref)) {
          remember(reader);
          return reader;
        }
        groups.delete(id(ref));
        return load(ref);
      });
      groups.set(id(ref), task);
    }
    topicReaders = {key, load, remember, seed};
  }
  const bindings = next.practice_groups;
  if (!bindings?.length) return;
  void prepareCodeEditor().catch(() => {});
  if (next.practice_pending) topicReaders.seed(bindings[0], next.practice_pending);
  const reader = next.practice_reader;
  if (reader && bindings.some(ref => ref.bank_id === reader.bank_id && ref.group_id === reader.id &&
      ref.version === reader.version)) topicReaders.remember(reader);
  // Look ahead to the next two distinct groups even while reading an introduction.
  const step = next.steps.find(item => item.id === next.current_step_id);
  const ref = step?.bank_reference || step?.practice;
  const start = Math.max(0, bindings.findIndex(item => item.bank_id === ref?.bank_id && item.group_id === ref?.group_id));
  for (const item of bindings.slice(start, start + 3)) {
    void Promise.resolve(topicReaders.load(item)).catch(() => {});
  }
}

function bankProgress(snapshot) {
  return snapshot.steps.map(step => [step.bank_completed, step.practice?.ready, step.practice?.completed_ids]);
}

function applyState(next, { force = false, followProgress = false, announceChange = false, deferRender = false } = {}) {
  if (state && next?.course_version === state.course_version && next.revision < state.revision) return;
  if (next?.unified_topic && next.training_mode === 'atomic_retrieval') {
    if (access?.learner_id && next.learner_id !== access.learner_id) throw new ApiError(t("此学习记录不属于当前身份，请刷新。"), 0, "identity_mismatch");
    void portal.showAtomic(next);
    return;
  }
  if (!next || !Array.isArray(next.steps) || !Array.isArray(next.modules)) throw new ApiError(t("课程数据不完整，请重新连接。"), 0, "invalid_state");
  if (access?.learner_id && next.learner_id !== access.learner_id) throw new ApiError(t("此学习记录不属于当前身份，请刷新。"), 0, "identity_mismatch");
  if (state && next.course_version === state.course_version && next.revision < state.revision) return;
  stateCheckedAt = performance.now();
  const accessChanged = next.access && JSON.stringify(next.access) !== JSON.stringify(access);
  if (next.access) setLearnerAccess(next.access);
  if (localStep) {
    const page = stepById(next, localStep);
    if (followProgress || next.course_version !== state?.course_version || !can('review_history')
        || !page?.unlocked || page.id === next.active_step_id) localStep = null;
    else {
      localStep = page.id;
      next = {...next, current_step_id: localStep};
    }
  }
  const receiptChanged = next.reading_receipt?.confirmed !== state?.reading_receipt?.confirmed ||
    next.reading_receipt?.version !== state?.reading_receipt?.version;
  const changed = receiptChanged || accessChanged || !state || next.course_version !== state.course_version || next.publication_version !== state.publication_version || next.revision !== state.revision || next.current_step_id !== state.current_step_id || next.dependency_ready !== state.dependency_ready || next.guidance_history?.length !== state.guidance_history?.length || JSON.stringify(next.content_references) !== JSON.stringify(state.content_references) || JSON.stringify(bankProgress(next)) !== JSON.stringify(bankProgress(state));
  const previousStep = state?.current_step_id;
  const submission = readJSON(recordKey());
  const feedbackStep = stepById(next, next.active_step_id);
  const feedback = feedbackStep?.feedback;
  if (feedback?.submission_id && feedback.submission_id === (submission?.payload?.request_id || state?.pending_submission_id)) {
    const completed = next.modules.some(module => module.attempt_id === feedbackStep.attempt_id && module.status === 'completed');
    practiceHint(access, feedback, completed ? 'beginner.moduleCompleted' : null);
    persistSubmission(null);
  }
  if (!next.practice_groups && state && state.topic_id === next.topic_id && state.course_version === next.course_version &&
      !accessChanged && next.dependency_ready && !next.topic_locked) next.practice_groups = state.practice_groups;
  prepareReaders(next);
  delete next.practice_pending;
  delete next.practice_reader;
  state = next;
  connectionIssue = null;
  identityRecoveryAllowed = true;
  if (state.status === "paused" || state.status === "completed") {
    submissionError = null;
    stopPolling();
    persistSubmission(null);
  }
  if (submissionError && (submissionError.step_id !== state.active_step_id || submissionError.attempt_id !== state.attempt_id)) submissionError = null;
  if (state.pending_submission_id) schedulePoll(state.pending_submission_id);
  else if (!pollBusy) stopPolling();
  if (!deferRender) {
    if (changed || force) render();
    else renderConnectionNotice();
  }
  if (announceChange && changed && previousStep !== state.current_step_id) announce(readerStepTitle(selectedStep()) || t("学习进度已更新"));
}

async function refreshState({ quiet = true, force = false, background = false } = {}) {
  if (!topicId || stateBusy || identityProblem) return;
  if (background && performance.now() - stateCheckedAt < FOREGROUND_CHECK_GAP) return;
  const generation = connectionGeneration;
  stateBusy = true;
  stateCheckedAt = performance.now();
  try {
    const next = await topicRequest(state ? "state" : "state?include_practice=1", { timeout: CONTENT_TIMEOUT });
    if (generation !== connectionGeneration) return;
    if (!quiet) pageMessage = null;
    applyState(next, { force });
  } catch (error) {
    if (generation !== connectionGeneration) return;
    if (await recoverIdentity(error)) return;
    if (error.code === "topic_forbidden") {
      try { await refreshAccess(true); } catch { /* Preserve the last verified identity. */ }
      renderAccessUnavailable();
      return;
    }
    if (error.code !== "connection_changed") {
      connectionIssue = error;
      renderConnectionNotice();
      if (!state) renderUnavailable();
    }
  } finally { if (generation === connectionGeneration) stateBusy = false; }
}

async function refreshVisibleLearning(resumed = false) {
  if (document.hidden || visibleRefreshBusy) return;
  visibleRefreshBusy = true;
  try {
    if (!actionBusy && !pauseBusy && !state?.pending_submission_id) {
      await refreshState({background: true});
    }
    // Topic state verifies permissions but cannot tell us about avatar or profile edits.
    if (!document.hidden && access && !identityProblem) {
      const interval = topicId ? 3 * ACCESS_CHECK_INTERVAL : FOREGROUND_CHECK_GAP;
      await refreshAccess(resumed || performance.now() - portalCheckedAt >= interval);
    }
  } catch (error) {
    if (identityFailure(error)) void recoverIdentity(error);
  } finally { visibleRefreshBusy = false; }
}

function renderConnectionNotice() {
  const notice = $("connectionNotice");
  notice.replaceChildren();
  notice.hidden = !connectionIssue || !state;
  if (state && !connectionIssue) $("saveStatus").textContent = state.read_only ? '阅读原材料' : state.pending_submission_id ? t("答案已提交，正在判题") : t("学习进度已保存");
  if (!connectionIssue || !state) return;
  const p = el("p");
  p.append(el("strong", "", t("服务暂不可用")));
  notice.append(p, el("p", "", connectionIssue.message));
  if (state) notice.append(el("p", "", t("已显示的内容仍可阅读，恢复后会同步已保存的进度。")));
  const actions = el("div", "noticeActions");
  actions.append(button(t("重试"), "textButton", () => refreshState({force: true})));
  notice.append(actions);
  if (state) $("saveStatus").textContent = t("等待服务恢复");
}

function renderUnavailable() {
  const target = $("loadingState");
  target.replaceChildren(el("h2", "", t("服务暂不可用")), el("p", "", t("请稍后重试，已保存的学习进度会为你保留。")));
  target.append(button(t("重试"), "primaryButton", () => window.location.reload()));
  $("historyPanel").replaceChildren(el("p", "historyHint", t("学习记录将在服务恢复后显示。")));
  target.hidden = false;
}

async function mutate(path, payload, { pause = false } = {}) {
  if ((pause ? pauseBusy : actionBusy) || !state) return;
  if (pause && !access?.is_student) { pageMessage = t('reader.studentOnly'); render(); return; }
  if (!allowFeature(pause ? "skip_module" : path === "select" ? "review_history" : path === 'reveal' ? 'submit_answer' : "learn")) return;
  const generation = connectionGeneration;
  const origin = location.href;
  const completionFocused = path === 'completion' && document.activeElement?.id === 'topicCompletionButton';
  if (pause) pauseBusy = true;
  else actionBusy = true;
  retryAction = null;
  pageMessage = null;
  renderBusy();
  let rendered = false;
  try {
    const previousStatus = state.status;
    const next = await topicRequest(path, { method: "POST", body: payload });
    if (generation !== connectionGeneration) return;
    // Only a successful forward step may confirm learning. Opening history,
    // background refresh and undo must never write a completion.
    const confirm = path === 'continue' && origin === location.href && portal?.extremeFocus() && next.status === 'in_progress'
      && next.completion_available && next.current_step_id === next.active_step_id
      && !next.pending_submission_id && !next.pause && !next.topic_locked && next.dependency_ready !== false
      && !next.skipped_modules?.length && !next.read_only && next.steps?.some(step =>
        step.id === next.active_step_id && step.kind === 'completion');
    applyState(next, { force: true, followProgress: true, announceChange: !confirm, deferRender: confirm });
    if (confirm && state === next && can('learn')) {
      actionBusy = false;
      await mutate('completion', mutationPayload({completed: true}));
      return;
    }
    if (confirm) render();
    rendered = true;
    notifyOtherTabs();
    if (path === "skip") {
      announce(t('reader.skipDone'));
      learningHint(access, t('beginner.skipped'), payload.request_id, 'warning');
    } else if (['continue', 'completion'].includes(path) && !next.pause && previousStatus !== 'completed' && next.status === 'completed') {
      learningHint(access, t('beginner.topicCompleted'), payload.request_id, 'success');
    }
    if (["continue", "select", "skip"].includes(path)) focusStep();
  } catch (error) {
    if (generation !== connectionGeneration) return;
    if (await recoverIdentity(error)) return;
    if (error.status === 409) {
      pageMessage = t("学习进度已在另一个窗口更新，已同步到最新步骤。");
      await refreshState({ force: true });
    } else if (error.code === "feature_forbidden" || error.code === "topic_forbidden") {
      pageMessage = error.message;
      retryAction = null;
      await refreshState({ force: true });
    } else {
      pageMessage = error.message;
      retryAction = { path, payload, pause };
      if (!error.status || [401, 403].includes(error.status)) connectionIssue = error;
    }
  } finally {
    if (generation === connectionGeneration) {
      if (pause) pauseBusy = false;
      else actionBusy = false;
      if (rendered) renderBusy();
      else render();
      if (completionFocused) $('topicCompletionButton')?.focus({preventScroll: true});
    }
  }
}

async function submitAnswer(event, unknown = false) {
  event?.preventDefault();
  const step = selectedStep();
  if (actionBusy || !step?.actions?.includes("submit") || state.status !== "in_progress") return;
  if (!allowFeature("submit_answer")) return;
  const input = $("answerInput");
  const answer = unknown ? false : input.value.trim();
  if (!unknown && $("submitButton")?.type === "button") return;
  if (!unknown && !answerReady(input)) {
    $("answerError").hidden = false;
    input.setAttribute("aria-invalid", "true");
    if (input.questionControl) input.questionControl.focus();
    else input.focus();
    return;
  }
  saveDraft(step, input.value);
  const existing = readJSON(recordKey());
  const payload = existing?.payload?.step_id === step.id && existing.payload.attempt_id === state.attempt_id && existing.payload.answer === answer
    ? existing.payload : mutationPayload({ answer, elapsed_ms: syncAnswerClock() });
  await sendSubmission(payload);
}

async function sendSubmission(payload) {
  if (actionBusy || !state || state.status !== "in_progress") return;
  if (!allowFeature("submit_answer")) return;
  const generation = connectionGeneration;
  actionBusy = true;
  syncAnswerClock();
  submissionError = null;
  pageMessage = null;
  retryAction = null;
  const record = { payload, submission_id: null, status: "sending" };
  persistSubmission(record);
  renderBusy();
  let rendered = false;
  try {
    const result = await topicRequest("submit", { method: "POST", body: payload });
    if (generation !== connectionGeneration) return;
    handleSubmission(result, record);
    rendered = true;
    notifyOtherTabs();
  } catch (error) {
    if (generation !== connectionGeneration) return;
    if (await recoverIdentity(error)) return;
    if (error.status === 409) {
      persistSubmission(null);
      pageMessage = t("作答状态已更新，请以当前页面为准。");
      await refreshState({ force: true });
    } else if (error.code === "feature_forbidden" || error.code === "topic_forbidden") {
      persistSubmission(null);
      pageMessage = error.message;
      await refreshState({ force: true });
    } else {
      submissionError = { ...payload, reason: error.message, uncertain: true };
      persistSubmission({ ...record, status: "error", reason: error.message });
      if (!error.status || [401, 403].includes(error.status)) connectionIssue = error;
      await refreshState();
    }
  } finally {
    if (generation === connectionGeneration) {
      actionBusy = false;
      if (rendered) renderBusy();
      else render();
    }
  }
}

function topicBodyTools() {
  const topic = state.topic_id, learner = learnerScope(), generation = connectionGeneration;
  return {key: JSON.stringify(['topic-body', scope(), learner, topic]), request: topicRequest,
    current: () => connectionGeneration === generation && state?.topic_id === topic && learnerScope() === learner};
}

function lessonWhiteboard(step, actions) {
  if (!step.question_id || !['example', 'practice'].includes(step.kind)) return;
  const topic = state.topic_id, attempt = state.attempt_id, revision = state.revision;
  const learner = learnerScope();
  const viewing = () => state?.topic_id === topic && state?.attempt_id === attempt && state?.revision === revision &&
    selectedStep()?.id === step.id && learnerScope() === learner;
  const canSubmit = step.phase === 'answer' && !step.revealed && actions.includes('submit') &&
    step.id === state.active_step_id && !state.pending_submission_id && can('submit_answer');
  return questionWhiteboard({
    key: JSON.stringify([apiBase, learner, topic, step.question_id]), question: step,
    round: [step.attempt_id || attempt, step.id],
    historical: step.id !== state.active_step_id,
    editable: true, canSubmit,
    current: canSubmit ? () => viewing() && state.active_step_id === step.id && !state.pending_submission_id &&
      !actionBusy && can('submit_answer') : viewing,
    request: topicRequest, language: getLanguage(),
  });
}

function handleSubmission(result, record = readJSON(recordKey())) {
  if (result.state) applyState(result.state, {deferRender: true});
  if (state?.status === "paused" || state?.status === "completed") { render(); return; }
  // A late response from an older attempt must not replace polling for a newer one.
  if (state?.pending_submission_id && state.pending_submission_id !== result.submission_id) {
    schedulePoll(state.pending_submission_id);
    render();
    return;
  }
  if (result.state && state && result.state.revision < state.revision) return;
  const latestRecord = readJSON(recordKey());
  if (record?.payload && latestRecord?.payload && record.payload.request_id !== latestRecord.payload.request_id) {
    render();
    return;
  }
  if (result.status === "pending") {
    if (record) persistSubmission({ ...record, status: "pending", submission_id: result.submission_id });
    submissionError = null;
    schedulePoll(result.submission_id);
  } else if (result.status === "error") {
    stopPolling();
    if (record?.payload && record.payload.step_id === state?.active_step_id && record.payload.attempt_id === state?.attempt_id) {
      submissionError = { ...record.payload, reason: result.reason ? translateMessage(result.reason) : t("判题暂时没有完成，请重试。") };
      persistSubmission({ ...record, status: "error", submission_id: result.submission_id, reason: submissionError.reason });
    } else {
      pageMessage = t("判题服务暂时没有完成，当前作答未计错，可以重新提交。");
    }
    announce(t("判题服务暂时不可用，本次未计错。可以重试。"));
  } else {
    stopPolling();
    persistSubmission(null);
    submissionError = null;
    if (result.status === "judged") announce(result.correct ? t("回答正确，请阅读反馈后继续。") : t("本题回答有误，请阅读反馈后继续。"));
  }
  render();
}

function schedulePoll(id, delay = 1000) {
  if (!id || state?.status !== "in_progress") return;
  if (pollTarget === id && (pollTimer || pollBusy)) return;
  if (pollTimer) clearTimeout(pollTimer);
  pollTarget = id;
  pollTimer = setTimeout(() => pollSubmission(id), delay);
}
function stopPolling() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
  pollTarget = null;
}
async function pollSubmission(id) {
  if (pollBusy || pollTarget !== id) return;
  pollTimer = null;
  pollBusy = true;
  const generation = connectionGeneration;
  let delay = 1000;
  try {
    const result = await topicRequest(`submissions/${encodeURIComponent(id)}`, { timeout: STATE_TIMEOUT });
    if (generation !== connectionGeneration) return;
    handleSubmission(result);
  } catch (error) {
    if (generation !== connectionGeneration) return;
    if (await recoverIdentity(error)) return;
    if (error.status === 404) {
      stopPolling();
      persistSubmission(null);
      pageMessage = t("未找到刚才的判题记录，已重新读取学习进度。");
      await refreshState({ force: true });
    } else {
      connectionIssue = error;
      renderConnectionNotice();
      delay = 4000;
    }
  } finally {
    if (generation === connectionGeneration) {
      pollBusy = false;
      if (pollTarget === id && state?.status === "in_progress") schedulePoll(id, delay);
    }
  }
}

function render() {
  renderIdentity();
  renderConnectionNotice();
  renderPageNotice();
  if (!state) return;
  if (mathStyleVersion !== state.math_css) {
    let style = $("courseMathStyle");
    if (!style) {
      style = document.createElement("style");
      style.id = "courseMathStyle";
      document.head.append(style);
    }
    style.textContent = state.math_css || "";
    mathStyleVersion = state.math_css;
  }
  $("loadingState").hidden = true;
  $("courseShell").hidden = false;
  $("topicTaskLabel").textContent = state.read_only ? t('lesson.topic')
    : lessonTaskLabel({...state, content_update: state.reread_pending});
  $("lessonTitle").textContent = state.title;
  document.title = t("reader.pageTitle", { title: state.title });
  renderProgress();
  renderPause();
  if (!state.read_only) renderHistory();
  renderSelectedStep();
  $("saveStatus").textContent = state.read_only ? '阅读原材料' : connectionIssue ? t("等待重新连接") : state.pending_submission_id ? t("答案已提交，正在判题") : t("学习进度已保存");
}

function renderSelectedStep({history = true} = {}) {
  const step = selectedStep();
  renderReview(step);
  const previousPage = renderedKey;
  renderStep(step);
  renderResult(step);
  renderBusy({history});
  if (previousPage !== renderedKey && document.body.classList.contains("learningFocus")) {
    requestAnimationFrame(() => focusLearningPage($("stepCard"), true));
  }
  const module = state.modules.find((item) => item.id === step?.module_id);
  const moduleIndex = state.modules.indexOf(module);
  $("footerPosition").textContent = moduleIndex >= 0 ? t("reader.modulePosition", { current: moduleIndex + 1, total: state.modules.length }) : "";
}

function renderPageNotice() {
  const target = $("pageNotice");
  target.replaceChildren();
  target.hidden = !pageMessage;
  if (!pageMessage) return;
  target.append(el("p", "", pageMessage));
  const actions = el("div", "noticeActions");
  if (retryAction) {
    const saved = retryAction;
    actions.append(button(t("重试刚才的操作"), "textButton", () => mutate(saved.path, saved.payload, { pause: saved.pause })));
  }
  actions.append(button(t("关闭提示"), "textButton", () => { pageMessage = null; retryAction = null; renderPageNotice(); }));
  target.append(actions);
}

function renderProgress() {
  const refs = {progressCaption: $('progressCaption'), lessonProgress: $('lessonProgress')};
  let atoms = $('topicAtomicProgress');
  if (state.topic_progress) {
    const progress = topicProgress(state.topic_progress); progress.id = 'topicAtomicProgress';
    if (atoms) atoms.replaceWith(progress); else refs.progressCaption.before(progress);
  } else atoms?.remove();
  if (state.read_only) { readerProgress(refs, {label: '可阅读', status: '暂不可训练', percent: 0, hidden: true}); return; }
  const waitingForConfirmation = state.completion_available && state.status === 'in_progress';
  if (state.topic_kind === 'introduction') {
    const progress = Math.round(state.reading_progress || 0), status = readingStatus();
    const label = t(state.has_practice ? 'reader.readingPracticeProgress' : 'reader.readingProgress', {progress});
    readerProgress(refs, {label, percent: progress, reading: true,
      status: waitingForConfirmation ? t('reader.completionConfirmation')
        : status === 'paused' ? t('已暂停') : status === 'completed' ? t('学习完成') : t(state.has_practice ? '学习中' : '阅读中')});
    return;
  }
  if (!state.modules.length && state.unified_topic) {
    readerProgress(refs, {hidden: true, label: '', percent: 0}); return;
  }
  const active = stepById(state, state.active_step_id);
  const settledModules = state.modules.filter(module => module.status === 'completed');
  let pendingModule = null;
  if (state.status !== 'completed' && !waitingForConfirmation) {
    if (active?.phase === 'feedback') {
      pendingModule = settledModules.find(module => active.module_id === module.id && active.attempt_id === module.attempt_id);
    }
    // Scoring can finish before the last reading or learning page has been passed.
    if (!pendingModule && settledModules.length === state.modules.length) {
      pendingModule = settledModules.reduce((last, module) =>
        !last || (module.completed_at || '') >= (last.completed_at || '') ? module : last, null);
    }
  }
  const segments = state.modules.map(module => ({
    status: module === pendingModule ? 'in_progress' : module.status,
    title: learningTitle(module.title),
  }));
  const completed = segments.filter(segment => segment.status === 'completed').length;
  readerProgress(refs, {label: t('reader.modulesCompleted', {completed, total: state.modules.length}),
    status: waitingForConfirmation ? t('reader.completionConfirmation') : state.status === 'paused' ? t('已暂停')
      : state.status === 'completed' ? state.skipped_modules?.length ? t('reader.roundEnded') : t('学习完成') : t('学习中'),
    percent: Math.round(100 * completed / (state.modules.length || 1)),
    segments});
}

function renderPause() {
  const target = $("pauseNotice");
  target.hidden = readingStatus() !== "paused" && !state.topic_locked;
  if (target.hidden) return;
  const automatic = ['practice_error_limit', 'review_practice_error_limit'].includes((state.pause || state.topic_pause)?.reason);
  target.replaceChildren(
    el("h2", "", automatic ? t("检测到状态不佳，已暂停作答") : t("已暂时终止学习")),
    el("p", "", state.cooldown_until ? t('reader.cooldown', {time: new Date(state.cooldown_until).toLocaleString()}) : t("请等待管理者解锁。已完成模块的评分和学习记录已保留，仍可回看已学内容。")),
  );
}

// Keep the current lesson's outline in the existing collapsible reader drawer.
function historyOutline(target, nodes) {
  const closed = new Set();
  if (target.dataset.topic === topicId) {
    for (const item of target.querySelectorAll('details.historyBranch:not([open])')) closed.add(item.dataset.branch);
  }
  target.dataset.topic = topicId;
  target.replaceChildren(...nodes);
  for (const [index, group] of target.querySelectorAll('.historyGroup:not(.singleHistoryItem)').entries()) {
    const heading = group.querySelector(':scope > .historyGroupHeader');
    if (!heading || !heading.querySelector('.moduleName')?.textContent || !heading.nextElementSibling) continue;
    const branch = el('details', 'historyBranch');
    branch.dataset.branch = group.dataset.sectionId || group.dataset.contentId || index + ':' + heading.textContent;
    branch.open = !closed.has(branch.dataset.branch);
    const summary = el('summary');
    summary.append(heading);
    branch.append(summary, ...group.children);
    group.append(branch);
  }
  const progress = $('lessonProgress');
  const overview = el('div', 'historyOverview');
  overview.append(el('strong', '', state.title));
  if (!progress.hidden) {
    overview.append(el('small', '', $('progressCaption').firstElementChild?.textContent));
    const rail = el('div', 'historyRail');
    for (const segment of progress.children) {
      const part = segment.cloneNode(false);
      if (part.title) {
        part.dataset.hint = part.title;
        part.removeAttribute('title');
      }
      rail.append(part);
    }
    overview.append(rail);
  }
  target.prepend(overview);
}

function renderHistory() {
  const target = $("historyPanel");
  $('appLayout').classList.toggle('unifiedTopicLayout', Boolean(state.learning_sections));
  if (!can("review_history")) {
    target.replaceChildren(el("p", "historyHint", featureMessage("review_history")));
    return;
  }
  if (state.read_only) {
    const pages = state.blocks || [];
    const index = sourceReadingIndex();
    const group = readerHistoryGroup({items: pages.map((page, i) => ({
      label: sharedReaderStepTitle(page), selected: i === index, pageIcons: {}, onSelect: () => {
        if (narrowLayout.matches) setHistoryOpen(false);
        showSourcePage(i);
        if (!document.body.classList.contains('learningFocus')) $('sourceReadingTitle')?.focus();
      },
    }))});
    target.replaceChildren(group.items);
    return;
  }
  const available = readerHistorySteps(state);
  const byContent = new Map();
  for (const step of available) {
    const key = historyContentKey(step);
    if (!byContent.has(key)) byContent.set(key, []);
    byContent.get(key).push(step);
  }
  const getPages = item => byContent.get(`${item.kind}:${item.id || ''}`) || [
    {...item, module_id: item.id, id: null, unlocked: false},
  ];
  const modulePages = (module, pages) => [...pages, ...Array.from({length: module.pending_practice || 0},
    () => ({kind: 'practice', module_id: module.id, id: null, unlocked: false}))];
  const modules = new Map(state.modules.map(module => [module.id, module]));
  const moduleStatus = module => module.status === 'completed' ? t('reader.completedMastery', {score: module.mastery})
    : module.status === 'skipped' ? t('reader.skipped') : module.status === 'paused' ? t('已暂停')
    : module.status === 'locked' ? t('尚未学习') : t('学习中');
  const moduleGroup = (module, pages) => historyGroup(learningTitle(module.title), moduleStatus(module),
    modulePages(module, pages), module.status, module.attempt_id);
  const pageGroup = (item, pages) => {
    if (item.kind === 'example') return moduleGroup(modules.get(item.id), pages);
    const page = pages[0];
    if (page.kind === 'bank_practice' && (page.practice?.pages?.length || item.pages?.length)) {
      return practiceHistoryGroup(page, page.practice?.pages || item.pages);
    }
    const status = !page.unlocked || page.kind === 'introduction' ? ''
      : t(page.bank_completed || page.phase === 'completed' ? '已完成' : '学习中');
    return historyGroup(readerStepTitle(page), status, pages);
  };
  const plan = (state.history_plan || state.content_order || []).filter(item => item.kind !== 'example' || modules.has(item.id));
  const introductions = new Map(plan.filter(item => item.kind === 'introduction').map(item => [item.id, item]));
  const nodes = [];
  if (state.learning_sections) {
    const availableById = new Map(available.map(step => [step.id, step]));
    nodes.push(...topicHistory(state.learning_sections, {
      showPlan: true, markActive: false, records: state.atomic_history, currentIntroduction: state.introduction_id,
      card: record => {
        const step = availableById.get(record.id);
        const row = historyButton(record.title || t('atomic.cardNumber', {number: state.atomic_history.indexOf(record) + 1}), step);
        row.dataset.historyId = record.id;
        return row;
      },
      introduction: section => {
        const page = getPages(introductions.get(section.id) || {...section, kind: 'introduction'})[0];
        return historyButton(readerStepTitle(page), page, 'topicHistoryIntroduction', section.read);
      },
      modules: section => plan.filter(item => section.module_ids.includes(item.id)
        || section.bank_question_ids?.includes(item.id)).map(item => pageGroup(item, getPages(item))),
    }));
  } else if (state.sections) {
    const bySection = new Map();
    for (const item of plan) {
      const pages = getPages(item);
      const section = pages[0].section || item.section;
      if (!section) {
        nodes.push(pageGroup(item, pages));
        continue;
      }
      if (!bySection.has(section.id)) bySection.set(section.id, []);
      bySection.get(section.id).push(...(item.kind === 'example' ? modulePages(modules.get(item.id), pages) : pages));
    }
    nodes.unshift(...readingSectionHistory(state.sections, bySection,
      (section, pages) => historyGroup(readingSectionTitle(section) || t('Introduction'), '', pages)));
  } else if (state.topic_format_version === 2) {
    nodes.push(...plan.map(item => pageGroup(item, getPages(item))));
  } else {
    const guidance = byContent.get('introduction:') || (plan.length ? getPages(plan[0]) : []);
    if (guidance.length) nodes.push(historyGroup(t('Introduction'), '', guidance));
    for (const module of modules.values()) nodes.push(moduleGroup(module, getPages({kind: 'example', id: module.id})));
  }
  const completion = available.filter(step => step.kind === 'completion');
  if (completion.length) nodes.push(completionHistoryGroup(completion));
  historyOutline(target, nodes);
  syncHistorySelection();
}

function historyButton(label, page, className = '', read = false) {
  const unlocked = Boolean(page?.unlocked);
  const row = button(label, `historyItem ${className}`, () => selectStep(page?.id), !unlocked || actionBusy);
  row.dataset.historyAvailable = String(unlocked);
  if (page?.id) row.dataset.historyId = page.id;
  if (unlocked) appendHistoryPageIcons(row, {read, latest: page.id === state.active_step_id});
  else markHistoryLocked(row);
  return row;
}

function practiceHistoryGroup(step, pages) {
  const completed = new Set(step.practice?.completed_ids);
  const group = readerHistoryGroup({title: readerStepTitle(step), latest: step.unlocked && step.id === state.active_step_id,
    status: step.phase === 'completed' ? t('已完成') : step.active ? t('学习中') : '',
    items: pages.map(page => {
      const key = page.kind + ':' + page.id;
      return {label: page.kind === 'introduction' ? readingBlockTitle(page) : learningTitle(page.title),
        onSelect: () => selectStep(step.id, key), disabled: actionBusy || !step.unlocked, locked: !step.unlocked,
        pageIcons: {},
        dataset: {historyAvailable: String(step.unlocked), ...(step.id ? {historyId: step.id} : {}), practicePage: key},
        marks: completed.has(page.id) ? [t('已完成')] : []};
    })});
  return group.group;
}

function completionHistoryGroup(steps) {
  const completed = state.status === 'completed';
  return historyGroup(t('Topic 完成'), t(completed ? '已完成' : 'reader.completionConfirmation'),
    steps, completed ? 'completed' : '');
}
function historyGroup(title, status, steps, className = "", currentAttempt = null) {
    const attempts = [...new Set(steps.map(step => step.attempt_id).filter(Boolean))];
    const examples = new Map(), practiceCounts = new Map();
    for (const step of steps) {
      if (step.kind !== 'example') continue;
      if (!examples.has(step.module_id)) examples.set(step.module_id, []);
      examples.get(step.module_id).push(step);
    }
    const ordered = steps.flatMap(step => {
      if (step.kind !== 'example' && step.kind !== 'practice') return [step];
      const first = examples.get(step.module_id) || [];
      examples.delete(step.module_id);
      return step.kind === 'example' ? first : [...first, step];
    });
    return readerHistoryGroup({title, status, className, items: ordered.map(step => {
      let label = step.kind === "introduction" ? readerStepTitle(step) : step.kind === "completion" ? t("学习结果") : step.kind === "example" ? t("Example") : learningTitle(step.title);
      if (step.kind === "example" && step.phase === "reading") label += t(" · 讲解");
      if (step.kind === 'practice') {
        const practiceNumber = (practiceCounts.get(step.module_id) || 0) + 1;
        practiceCounts.set(step.module_id, practiceNumber);
        const digits = '一二三四五六七八九';
        const tens = Math.floor(practiceNumber / 10);
        const units = practiceNumber % 10;
        const ordinal = tens >= 10 ? practiceNumber
          : (tens > 1 ? digits[tens - 1] : '') + (tens ? '十' : '') + (units ? digits[units - 1] : '');
        label = t('reader.practiceNumber', {number: getLanguage() === 'en' ? practiceNumber : ordinal});
      }
      const marks = [];
      const latest = step.id === state.active_step_id;
      if (step.unlocked && !latest && currentAttempt && step.attempt_id !== currentAttempt && step.kind !== 'introduction') marks.push(t('reader.historyAttempt', {attempt: attempts.indexOf(step.attempt_id) + 1}));
      return {label, onSelect: () => selectStep(step.id), disabled: actionBusy || !step.unlocked,
        locked: !step.unlocked,
        pageIcons: {latest, read: step.kind === 'introduction' && step.phase === 'completed'},
        dataset: {historyAvailable: String(step.unlocked), ...(step.id ? {historyId: step.id} : {})}, marks};
    })}).group;
}
function selectStep(id, practicePage = null) {
  if (actionBusy || pauseBusy) return;
  const page = id && stepById(state, id);
  if (!page?.unlocked || !page.visited) return;
  if (!allowFeature("review_history")) return;
  if (narrowLayout.matches) setHistoryOpen(false);
  if (practicePage) topicPracticePage = practicePage;
  if (id === state.current_step_id) {
    if (practicePage) void topicTraining?.selectPractice(practicePage);
    return;
  }
  // Older sessions saved history selection on the server, which withholds
  // the active step's learning actions until that step is selected again.
  if (id === state.active_step_id && page.current === false) {
    void mutate('select', mutationPayload({step_id: id}));
    return;
  }
  syncAnswerClock(true);
  localStep = id === state.active_step_id ? null : id;
  state = {...state, current_step_id: id};
  syncHistorySelection();
  renderSelectedStep({history: false});
  focusStep();
}

function syncHistorySelection() {
  for (const row of $('historyPanel').querySelectorAll('[data-history-id]')) {
    if (row.dataset.historyAvailable !== 'false' && row.dataset.historyId === state.current_step_id &&
        (!row.dataset.practicePage || row.dataset.practicePage === topicPracticePage)) {
      row.setAttribute('aria-current', 'step');
      for (let parent = row.closest('.historyBranch'); parent; parent = parent.parentElement.closest('.historyBranch'))
        parent.open = true;
    } else {
      row.removeAttribute('aria-current');
    }
  }
}

function setHistoryOpen(open, { focus = false } = {}) {
  historyOpen = open;
  readerDrawerState($('appLayout'), {historyButton: $('historyButton'), historyDrawerToggle: $('historyDrawerToggle'),
    historyPanel: $('historyPanel'), historyScrim: $('historyScrim')}, open, {narrow: narrowLayout.matches, focus});
}

function renderReview(step) {
  const target = $("reviewNotice");
  target.hidden = !step || step.id === state.active_step_id;
  target.replaceChildren();
  if (!target.hidden) target.append(el("span", "", t('正在回看已学内容')),
    button(t("返回当前步骤"), "textButton", () => selectStep(state.active_step_id), actionBusy));
}

function sourceReadingKey() {
  return `source-reader:${state.topic_id}:${state.course_version}`;
}

function sourceReadingIndex(index = Number(storageRead(sessionStorage, sourceReadingKey(), '0')) || 0) {
  return Math.max(0, Math.min((state.blocks?.length || 1) - 1, index));
}

function showSourcePage(index) {
  index = sourceReadingIndex(index);
  const key = sourceReadingKey();
  storageWrite(sessionStorage, key, String(index));
  const draftKey = `${key}:answer:${state.learner_id}:${state.blocks?.[index]?.id || ''}`;
  renderSourceReader($('stepCard'), state, index, showSourcePage, {
    value: storageRead(sessionStorage, draftKey, ''),
    save: value => storageWrite(sessionStorage, draftKey, value),
    topicBody: topicBodyTools(),
    decorate: (body, block, kind, id) => {
      const page = (kind === 'explanation' ? 'explanation' : block.kind) + ':' + block.id;
      return reportableContent(body, {topic_id: state.topic_id, reading_page: page,
        reading_part: kind === 'footnotes' ? 'footnote:' + id : kind === 'example' ? 'example' : 'body'},
      page, state.course_version);
    },
  });
  const receipt = state.reading_receipt;
  if (receipt && receipt.topic_id === state.topic_id && state.availability.readable && index === state.blocks.length - 1) {
    const action = portal.readingReceipt(receipt, () => {
      if (state?.reading_receipt?.version !== receipt.version || state.topic_id !== receipt.topic_id) return;
      state.reading_receipt = {...receipt, confirmed: true};
      notifyOtherTabs();
    });
    if (action) $('stepCard').querySelector(':scope > .stepNavigation button:last-child')?.replaceWith(action);
  }
  renderHistory();
}

function renderStep(step) {
  if (state.read_only) {
    showSourcePage(sourceReadingIndex());
    return;
  }
  const key = JSON.stringify([state.publication_version, state.course_version, state.revision, state.current_step_id, state.pending_submission_id, state.dependency_ready, state.content_references, step?.bank_completed, step?.practice, submissionError?.request_id, submissionError?.reason, access?.features]);
  if (key === renderedKey) return;
  renderedKey = key;
  const target = $("stepCard");
  withQuestionToolTransition(target.parentElement, () => renderStepContent(step, target));
}

function renderStepContent(step, target) {
  if (step?.kind === 'bank_question' || step?.kind === 'bank_practice') {
    const practice = step.practice;
    const reference = practice || step.bank_reference;
    const bankKey = JSON.stringify([topicReaders.key, reference.version, step.id]);
    if (topicTrainingKey !== bankKey) {
      stopTopicTraining(); target.replaceChildren(); target.dataset.stepId = step.id;
      setQuestionTools(target, undefined, undefined, topicBodyTools());
      const heading = readingSectionHeading(step.section); if (heading) target.append(heading);
      const host = el('div', 'topicBankQuestion'); target.append(host);
      topicTrainingKey = bankKey;
      topicTraining = createTrainingView({root: host, request: topicRequest, topicReaders,
        getAccess: () => access, getApiOrigin: scope, topicBody: topicBodyTools(), href: path => '#/subjects/' + topicSubjectId + path,
        formatDate: value => new Date(value).toLocaleString(), progressChanged: () => portal?.progressChanged()});
      void topicTraining.mount(reference, host, () => refreshState({force: true}), target, state.topic_id, practice && {
        initialPage: topicPracticePage,
        onSelect: key => { topicPracticePage = key; syncHistorySelection(); },
      });
    }
    for (const nav of [...target.children].filter(n => n.classList.contains('stepNavigation'))) nav.remove();
    target.querySelector(':scope > .bankRequiredNotice')?.remove();
    if (practice) topicTraining.updatePractice(practice);
    else if (!step.bank_completed) target.append(el('p', 'inputHint bankRequiredNotice', '完成这道例题后可继续学习。'));
    renderStepNavigation(target, step, step.actions || []);
    return;
  }
  stopTopicTraining();
  const oldInput = $("answerInput");
  const focus = oldInput && document.activeElement === oldInput ? { start: oldInput.selectionStart, end: oldInput.selectionEnd, scroll: oldInput.scrollTop } : null;
  const previousId = target.dataset.stepId;
  target.dataset.stepId = step?.id || "";
  target.replaceChildren();
  if (!step) {
    setQuestionTools(target);
    const title = el("h2", "stepTitle", t("正在同步学习内容"));
    title.id = "stepTitle";
    target.append(title);
    return;
  }
  if (step.kind === "completion") {
    setQuestionTools(target, step, undefined, topicBodyTools());
    if (portal?.advancing() && state.status === 'completed' && !state.skipped_modules?.length) {
      target.append(portal.completionAction());
      return;
    }
    renderCompletion(target);
    renderStepNavigation(target, step, []);
    mountTopicBacklinks(target, state.content_references);
    return;
  }
  const module = state.modules.find(item => item.id === step.module_id);
  const actions = Array.isArray(step.actions) ? step.actions : [];
  const reportContext = {topic_id: state.topic_id, ...(step.question_id ? {question_id: step.question_id} : {})};
  let counter = null;
  if (step.kind === 'practice' && module) {
    const total = module.practice_target_count;
    const current = Math.min(total, module.practice_answered_count + (step.phase === 'answer' ? 1 : 0));
    counter = step.id === state.active_step_id ? t('reader.practicePosition', {current, total}) : t('历史作答');
  } else if (step.kind === 'introduction' && step.phase !== 'available') {
    counter = t(state.introduction_read ? '已读' : '阅读');
  }
  const selfRated = ['example', 'practice'].includes(step.kind) && isCourseSelfRating(step.feedback?.reason);
  // Only an active single-choice example can move from preview to the answer editor.
  // Keep the normal choose transition and never submit the first selection.
  const choice = actions.includes('mastered') ? 'mastered' : actions.includes('attempt_example') ? 'attempt_example' : null;
  const startExample = choice && !(state.mastery_choice && choice === 'mastered') &&
    step.kind === 'example' && step.id === state.active_step_id &&
    step.interaction?.type === 'choice' && !step.interaction.multiple && can('learn') && can('submit_answer');
  const {stem, checkAnswer} = renderReaderStep(target, step, {title: readerStepTitle(step), counter, references: state.content_references,
    editInteraction: startExample ? {value: draftValue(step), hint: 'reader.startExample', save(value) {
      if (actionBusy || pauseBusy || !value) return;
      saveDraft(step, value);
      void mutate('choose', mutationPayload({choice}));
    }} : null,
    whiteboard: lessonWhiteboard(step, actions), topicBody: topicBodyTools(),
    showSubmittedInteraction: !actions.includes('submit'),
    submittedValue: step.answer || (step.id === state.active_step_id ? draftValue(step) : ''),
    showAnswer: selfRated ? false : undefined,
    feedback: selfRated ? {...step.feedback, reason: null} : step.feedback,
    markContext: !selfRated && ['example', 'practice'].includes(step.kind) ? reportContext : null,
    showExplanation: Boolean(step.explanation_html) && !(step.revealed && actions.includes('submit')),
    collapseAnswer: Boolean(step.feedback) && !step.revealed && !selfRated && canCheckAnswer(step.interaction),
    notice: state.reread_pending ? t('reader.updatedNotice') : null,
    decorate: (body, kind, id) => {
      const page = kind === 'explanation' ? `explanation:${step.question_id}` : step.question_id ? `question:${step.question_id}`
        : step.introduction_id ? `introduction:${step.introduction_id}` : 'introduction';
      const part = kind === 'footnotes' ? 'footnote:' + id : kind === 'example' ? 'example' : kind.startsWith('step:') ? kind : 'body';
      return reportableContent(body, {...reportContext, reading_part: part}, page, step.content_version || state.course_version);
    }});
  if (step.kind === 'introduction' && step.unlocked !== false) {
    void mountCourseVisual(target, topicId, {...step, id: step.introduction_id || ''});
  }
  if (state.dependency_ready === false && !actions.length) target.append(el("p", "featureNotice", translateMessage("请先完成前置知识的学习和待复习内容，并解除前置知识的暂停状态。")));
  if (state.status === "in_progress" && step.id === state.active_step_id) {
    if (!can("learn")) target.append(el("p", "featureNotice", featureMessage("learn")));
    else if (step.phase === "answer" && !can("submit_answer")) target.append(el("p", "featureNotice", featureMessage("submit_answer")));
  }
  if (actions.includes("mastered") || actions.includes("unmastered")) {
    const area = el("div", "learningActions");
    area.append(el("p", "choicePrompt", t("这道题，你已经掌握了吗？")));
    const choices = el("div", "choiceActions");
    if (actions.includes("mastered")) choices.append(button(t("已掌握，试着作答"), "primaryButton", () => mutate("choose", mutationPayload({ choice: "mastered" }))));
    if (actions.includes("unmastered")) choices.append(button(t("未掌握，先学习"), "secondaryButton", () => mutate("choose", mutationPayload({ choice: "unmastered" }))));
    area.append(choices);
    target.append(area);
  }
  if (step.phase === "unmastered") {
    const area = el("div", "learningActions");
    area.append(el("p", "choiceNotice beginnerOnly", t("已选择未掌握。点击下一页，开始阅读相关讲解。")));
    target.append(area);
  }
  if (actions.includes("attempt_example") || actions.includes("view_solution")) {
    const area = el("div", "learningActions");
    const choices = el("div", "choiceActions");
    if (actions.includes("attempt_example")) choices.append(button(t("尝试完成"), "primaryButton", () => mutate("choose", mutationPayload({ choice: "attempt_example" }))));
    if (actions.includes("view_solution")) choices.append(showAnswerButton(
      () => mutate("choose", mutationPayload({ choice: "view_solution" })),
      {label: t("reader.showAnswer"), disabled: actionBusy || pauseBusy}));
    area.append(choices);
    target.append(area);
  }
  if (actions.includes("submit")) target.append(answerForm(step, stem));
  if (state.pending_submission_id && step.id === state.active_step_id) {
    const wait = el("div", "waiting");
    wait.setAttribute("role", "status");
    const message = el("span", "", t("答案已提交，正在判题"));
    message.append(el("span", "beginnerOnly", t("reader.judgingHistoryTip")));
    wait.append(el("span", "spinner"), message);
    target.append(wait);
  }
  renderStepNavigation(target, step, actions, checkAnswer);
  mountTopicBacklinks(target, state.content_references);
  void prefillDemoAnswer(step);
  if (focus && previousId === step.id && $("answerInput")) {
    const input = $("answerInput");
    input.focus({ preventScroll: true });
    input.setSelectionRange(focus.start, focus.end);
    input.scrollTop = focus.scroll;
  }
}

function renderStepNavigation(target, step, actions, checkAnswer) {
  const pages = readerHistorySteps(state), index = pages.findIndex(item => item.id === step.id);
  let primary;
  const extra = checkAnswer ? [checkAnswer] : [];
  if (actions.includes('continue')) {
    primary = button(t(step.kind === 'bank_practice' ? 'reader.completeTask' : '下一页'), 'primaryButton', () => mutate('continue', mutationPayload()));
    if (step.kind !== 'bank_practice') {
      primary.setAttribute('aria-label', t('Continue，继续学习'));
      pageTurn(primary, 'ArrowRight');
    }
  } else if (actions.includes('submit')) {
    primary = target.querySelector('#submitButton');
  } else if (step.kind === 'completion') {
    const completed = state.status === 'completed';
    const home = button(t('reader.returnHome'), 'secondaryButton', () => {
      portal?.progressChanged(); location.hash = $("topicHomeLink").hash || `/subjects/${topicSubjectId || 'math'}/courses`;
    });
    home.dataset.readOnly = 'true';
    home.hidden = Boolean(portal?.extremeFocus());
    if (step.id === state.active_step_id && state.completion_available && can('learn') && !(completed && portal?.extremeFocus())) {
      const label = completed ? 'reader.markIncomplete' : 'reader.completeLearning';
      const complete = button(t(label), 'primaryButton', () => mutate('completion', mutationPayload({completed: !completed})));
      complete.id = 'topicCompletionButton';
      complete.dataset.navAvailable = String(!state.pending_submission_id &&
        (completed || (state.dependency_ready !== false && !state.topic_locked)));
      extra.push(complete);
    }
    primary = completed && !state.skipped_modules?.length
      ? portal?.completionAction(home, {keepFallback: true}) ?? home : home;
  }
  readerNavigation(target, {previous: index > 0 ? pages[index - 1] : null, next: index >= 0 ? pages[index + 1] : null,
    onSelect: page => selectStep(page.id), canNavigate: can('review_history'), titleOf: readerStepTitle, primary,
    extra,
    ...(step.kind === 'bank_practice' ? {previousLabel: 'reader.backToReading'} : {})});
}

function answerForm(step, stem) {
  const {form, input, submit, bottom} = answerEditor(step, stem, draftValue(step), {topic: step.id === state.active_step_id});
  form.addEventListener("submit", submitAnswer);
  const refreshSubmit = () => {
    refreshSubmission(submit, input, () => submitAnswer(null, true), {
      voice: voiceAnswerPending(form),
      disabled: actionBusy || pauseBusy || identityBusy || !can('submit_answer') || Boolean(state.pending_submission_id),
      status: submissionError && input.value.trim() === submissionError.answer ? t('重试判题') : '',
    });
  };
  form.refreshSubmit = refreshSubmit;
  form.addEventListener('voiceinputchange', refreshSubmit);
  input.addEventListener("input", () => {
    saveDraft(step, answerDraft(input));
    $("answerError").hidden = true;
    input.removeAttribute("aria-invalid");
    refreshSubmit();
  });

  refreshSubmit();
  if (submissionError && submissionError.step_id === step.id) {
    const failed = el("div", "feedback incorrect");
    failed.setAttribute("role", "alert");
    const text = el("div");
    text.append(el("span", "feedbackTitle", t("判题未完成，本次未计错")), el("div", "feedbackReason", translateMessage(submissionError.reason)));
    failed.append(el("span", "feedbackIcon", "!"), text);
    form.append(failed);
  }
  form.append(bottom);
  const controls = selfAssessment(step, input, {
    courseQuestion: ['example', 'practice'].includes(step.kind),
    disabled: actionBusy || pauseBusy || !can('submit_answer') || Boolean(state.pending_submission_id),
    reveal: () => mutate('reveal', mutationPayload()),
    rate: rating => sendSubmission(mutationPayload({answer: `自主评分：${rating}`, self_rating: rating, elapsed_ms: syncAnswerClock()})),
    explanation: step.revealed && step.explanation_html ? content(step.explanation_html) : null,
  });
  if (controls) form.append(controls);
  if (step.revealed) {
    form.dataset.revealed = 'true'; submit.hidden = true;
    if (input.questionControl) input.questionControl.setDisabled(true); else input.disabled = true;
  }
  return form;
}

function masteryBadge(score) {
  const badge = el("div", "mastery");
  badge.setAttribute("aria-label", t("reader.masteryScore", { score }));
  badge.append(el("span", "", t("熟练度")), el("strong", "", score), el("span", "", "/ 4"));
  const bars = el("span", "masteryBars");
  bars.setAttribute("aria-hidden", "true");
  for (let i = 1; i <= 4; i += 1) bars.append(el("i", i <= score ? "filled" : ""));
  badge.append(bars);
  return badge;
}
function renderResult(step) {
  const target = $("moduleResult");
  const module = state.modules.find((item) => item.id === step?.module_id);
  target.hidden = !["example", "practice"].includes(step?.kind) || !module || module.status !== "completed" || module.mastery == null || (module.attempt_id && module.attempt_id !== step.attempt_id);
  target.replaceChildren();
  if (target.hidden) return;
  const text = el("div");
  text.append(el("p", "resultTitle", t("本模块已完成")), el("p", "resultDetail", module.practice_answered_count === 0 ? t("Example 作答正确，已跳过本模块练习。") : t("reader.practiceResult", { completed: module.practice_answered_count, errors: module.practice_error_count })));
  target.append(text, masteryBadge(module.mastery));
}
function renderCompletion(target) {
  const incomplete = Boolean(state.skipped_modules?.length);
  const completed = state.status === 'completed';
  const heading = el("h2", "completionHeading", t(incomplete ? 'reader.roundEnded' : completed ? '本 Topic 已完成' : 'reader.completionPending'));
  heading.id = "stepTitle";
  heading.tabIndex = -1;
  target.append(heading);
  if (incomplete || completed) target.append(el("p", "completionIntro", incomplete ? t('reader.catchUpPending') : state.topic_kind === 'introduction' ? t(state.has_practice ? 'reader.readingPracticeComplete' : 'reader.readingComplete') : t("各模块的学习结果已保存。你可以通过学习记录回看题目与讲解。")));
  const list = el("div", "completionList");
  for (const module of state.modules) {
    const row = el("div", "completionRow");
    row.append(el("span", "completionRowTitle", learningTitle(module.title)), module.status === 'skipped' ? el('span', 'historyStatus skipped', t('reader.skipped')) : masteryBadge(module.mastery));
    list.append(row);
  }
  target.append(list);
}

function renderBusy({history = true} = {}) {
  if (!state) return;
  syncAnswerClock();
  const disabled = actionBusy || pauseBusy || identityBusy;
  for (const element of $("stepCard").querySelectorAll("button, textarea")) {
    if (element.closest('.questionInteraction, .answerConversion') || element.id === 'answerInput') continue;
    const feature = element.dataset.readOnly || element.matches('.showAnswer[aria-controls]') ? null
      : element.closest(".historyPagination") ? "review_history" : element.closest("#submitButton, .answerForm") ? "submit_answer" : "learn";
    element.disabled = disabled || element.dataset.navAvailable === "false" || Boolean(feature && !can(feature));
    if (feature && !can(feature)) element.title = featureMessage(feature);
  }
  const answer = $("answerInput");
  if (answer) {
    const answerDisabled = disabled || !can('submit_answer') || answer.form?.dataset.revealed === 'true' || Boolean(state.pending_submission_id);
    if (answer.questionControl) answer.questionControl.setDisabled(answerDisabled);
    else answer.disabled = answerDisabled;
  }
  answer?.form?.refreshSubmit?.();
  if (history) {
    for (const element of $("historyPanel").querySelectorAll("button")) element.disabled = disabled || !can("review_history") || element.dataset.historyAvailable === 'false';
  }
  for (const element of $("reviewNotice").querySelectorAll("button")) element.disabled = disabled || !can("review_history");
  const skipVisible = readingStatus() === 'in_progress' && !state.topic_locked && state.topic_kind !== 'introduction'
    && state.current_step_id === state.active_step_id
    && state.modules.some(module => module.attempt_id === state.attempt_id && module.status !== 'completed');
  $("pauseButton").hidden = !skipVisible;
  $("pauseControl").hidden = !skipVisible;
  $("pauseButton").disabled = pauseBusy || identityBusy;
  $("pauseButton").title = access?.is_student ? t('lesson.pauseTitle') : t('reader.studentOnly');
  $("pauseButton").setAttribute("aria-busy", String(pauseBusy));
  $("stepCard").setAttribute("aria-busy", String(actionBusy));
}
function focusStep() {
  requestAnimationFrame(() => {
    const card = $("stepCard");
    const title = $("stepTitle");
    if (card.contains(document.activeElement) && document.activeElement !== title) return;
    if (document.body.classList.contains('learningFocus')) {
      document.getSelection()?.removeAllRanges();
      focusLearningPage(card, true);
    } else title?.focus({ preventScroll: true });
    const top = card.getBoundingClientRect().top;
    if (top < 0 || top > window.innerHeight * .5) card.scrollIntoView({ block: "start", behavior: "auto" });
  });
}

function openIdentity() {
  if ($("identityDialog").open) return;
  $("identityForm").reset();
  setIdentityLoginMode("password");
  $("identityDialog").showModal();
  $("loginName").focus();
}

function setIdentityLoginMode(mode) {
  identityLoginMode = mode;
  $("identityError").hidden = true;
  $("invitationCode").value = "";
  $("loginPassword").value = "";
  const password = mode === "password";
  $("passwordLoginMethod").setAttribute("aria-pressed", String(password));
  $("invitationLoginMethod").setAttribute("aria-pressed", String(!password));
  $("passwordLoginFields").hidden = !password;
  $("invitationLoginFields").hidden = password;
  renderIdentity();
}

async function loginIdentity(event) {
  event.preventDefault();
  if (identityBusy) return;
  const invitation = identityLoginMode === "invitation";
  const body = invitation ? { invitation_code: $("invitationCode").value.trim() }
    : { login_name: $("loginName").value.trim(), password: $("loginPassword").value };
  if (invitation ? !body.invitation_code : !body.login_name) {
    $(invitation ? "invitationCode" : "loginName").focus();
    return;
  }
  identityBusy = true;
  $("identityError").hidden = true;
  renderIdentity();
  renderBusy();
  try {
    // Let the initial guest or saved identity settle before replacing it.
    await ensureIdentity().catch(() => {});
    const result = await request(invitation ? "access/login" : "access/password-login",
      { method: "POST", body, skipIdentity: true, identityOperation: true });
    identityRecoveryAllowed = true;
    await switchIdentity(result);
  } catch (error) {
    if (error.code !== "connection_changed") {
      $("identityError").textContent = error.message;
      $("identityError").hidden = false;
    }
  } finally {
    identityBusy = false;
    renderIdentity();
    renderBusy();
    if ($("passwordSetupDialog").open) $("setupLoginName").focus();
  }
}

function openPasswordSetup(onboarding = false) {
  if (access?.role !== "account" || access.has_password !== false) return;
  passwordOnboarding = onboarding;
  $("passwordSetupForm").reset();
  $("passwordSetupError").hidden = true;
  renderIdentity();
  $("passwordSetupDialog").showModal();
}

async function submitPasswordSetup(event) {
  event.preventDefault();
  if (identityBusy) return;
  const password = $("setupPassword").value;
  if (password !== $("confirmSetupPassword").value) {
    $("passwordSetupError").textContent = t("account.passwordMismatch");
    $("passwordSetupError").hidden = false;
    $("confirmSetupPassword").focus();
    return;
  }
  await finishPasswordSetup({ login_name: $("setupLoginName").value.trim(), password });
}

async function finishPasswordSetup(credentials = null) {
  if (identityBusy) return;
  if (!credentials && !passwordOnboarding) { $("passwordSetupDialog").close(); return; }
  identityBusy = true;
  $("passwordSetupError").hidden = true;
  renderIdentity();
  renderBusy();
  try {
    const updated = await request(credentials ? "access/password" : "access/password/skip",
      { method: "POST", body: credentials || {}, skipIdentity: true, identityOperation: true });
    // Apply just the credential flag to the current access projection. Learning
    // permissions and the current browser session can update independently.
    setLearnerAccess({ ...access, has_password: updated.has_password });
    $("passwordSetupDialog").close();
    if (credentials) announce(t("account.passwordSaved"));
  } catch (error) {
    if (error.code === "password_already_set") {
      setLearnerAccess({ ...access, has_password: true });
      $("passwordSetupDialog").close();
      announce(error.message);
    } else if (identityFailure(error)) {
      blockAccountIdentity(error);
    } else if (error.code !== "connection_changed") {
      $("passwordSetupError").textContent = error.message;
      $("passwordSetupError").hidden = false;
    }
  } finally {
    identityBusy = false;
    renderIdentity();
    renderBusy();
  }
}

async function returnToGuest() {
  if (identityBusy) return;
  if (!$("identityDialog").open) openIdentity();
  identityBusy = true;
  $("identityError").hidden = true;
  renderIdentity();
  renderBusy();
  try {
    const guest = await obtainGuestIdentity();
    if (access?.role === "account") {
      try {
        const result = await request("access/logout", { method: "POST", body: {}, skipIdentity: true, identityOperation: true });
        if (result.status !== "logged_out") throw new ApiError(t("退出尚未确认，请重试。"), 0, "logout_unconfirmed");
      } catch (error) {
        if (!identityFailure(error)) throw error;
        // The server has confirmed this session is already unusable.
      }
    }
    identityRecoveryAllowed = true;
    await switchIdentity(guest);
  } catch (error) {
    if (error.code !== "connection_changed") {
      $("identityError").textContent = error.message;
      $("identityError").hidden = false;
    }
  } finally {
    identityBusy = false;
    renderIdentity();
    renderBusy();
  }
}

async function start(initial = null) {
  if (initial) applyState(initial, {force: true});
  else await refreshState({ quiet: false, force: true });
  if (!state) return;
  const record = readJSON(recordKey());
  if (record?.payload && record.payload.step_id === state.active_step_id && record.payload.attempt_id === state.attempt_id && state.status === "in_progress") {
    if (record.status === "error" && !state.pending_submission_id && activeStep()?.actions?.includes("submit")) {
      submissionError = { ...record.payload, reason: record.reason ? translateMessage(record.reason) : t("上次判题未完成，可以重试。") };
      render();
    } else if (record.submission_id && state.pending_submission_id) schedulePoll(record.submission_id);
    else if (record.status === "sending" && activeStep()?.actions?.includes("submit")) {
      submissionError = { ...record.payload, reason: t("上次提交尚未确认，请点击重试。重复提交不会重复计分。"), uncertain: true };
      render();
    }
  }
}

$("identityButton").addEventListener("click", openIdentity);
$("guestDemoCheckbox").addEventListener("change", () => {
  demoFillGeneration += 1;
  if (!canUseDemo()) return;
  storageWrite(localStorage, demoPreferenceKey(), String($("guestDemoCheckbox").checked));
  if ($("guestDemoCheckbox").checked) void prefillDemoAnswer(selectedStep());
});
$("identityForm").addEventListener("submit", loginIdentity);
$("passwordLoginMethod").addEventListener("click", () => setIdentityLoginMode("password"));
$("invitationLoginMethod").addEventListener("click", () => setIdentityLoginMode("invitation"));
$("guestIdentityButton").addEventListener("click", returnToGuest);
$("closeIdentityButton").addEventListener("click", () => $("identityDialog").close());
$("cancelIdentityButton").addEventListener("click", () => $("identityDialog").close());
$("identityDialog").addEventListener("close", () => $("identityForm").reset());
$("identityDialog").addEventListener("cancel", (event) => { if (identityBusy) event.preventDefault(); });
$("passwordSetupButton").addEventListener("click", () => openPasswordSetup());
$("passwordSetupForm").addEventListener("submit", submitPasswordSetup);
$("dismissPasswordSetupButton").addEventListener("click", () => finishPasswordSetup());
$("passwordSetupDialog").addEventListener("cancel", (event) => {
  event.preventDefault();
  void finishPasswordSetup();
});
$("passwordSetupDialog").addEventListener("close", () => $("passwordSetupForm").reset());
$("historyButton").addEventListener("click", () => {
  setHistoryOpen(!historyOpen, { focus: true });
});
$("historyDrawerToggle").addEventListener("click", () => setHistoryOpen(true, { focus: true }));
$("historyScrim").addEventListener("click", () => setHistoryOpen(false, { focus: true }));
narrowLayout.addEventListener("change", () => setHistoryOpen(!narrowLayout.matches));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && narrowLayout.matches && historyOpen && !document.querySelector("dialog[open]")) setHistoryOpen(false, { focus: true });
});
setHistoryOpen(!narrowLayout.matches);
$("pauseButton").addEventListener("click", () => {
  if (readingStatus() === "in_progress" && !pauseBusy) mutate("skip", mutationPayload(), { pause: true });
});
window.addEventListener("focus", () => {
  pageActive = true; syncAnswerClock(); scheduleIdentitySync();
  void refreshVisibleLearning(performance.now() - portalCheckedAt >= FOREGROUND_CHECK_GAP);
});
window.addEventListener("blur", () => { pageActive = false; syncAnswerClock(); });
window.addEventListener("pagehide", () => syncAnswerClock(true));
function resumeLearning() {
  if (document.hidden) return;
  scheduleIdentitySync();
  responseCache.clear();
  portal?.resume();
  void refreshVisibleLearning(true);
}
window.addEventListener("online", resumeLearning);
window.addEventListener("pageshow", event => { if (event.persisted) resumeLearning(); });
document.addEventListener("visibilitychange", () => { syncAnswerClock(); resumeLearning(); });
try {
  channel = new BroadcastChannel("graspmemoedu-progress");
  channel.onmessage = (event) => {
    if (event.data?.type === "identity-changed" && event.data.scope === scope()) scheduleIdentitySync();
    if (event.data?.type === "state-changed" && event.data.scope === scope() && event.data.learner_id === learnerScope()) {
      responseCache.clear();
      portal?.progressChanged();
      if (event.data.topic_id === topicId && event.data.revision > (state?.revision ?? -1) && !actionBusy && !pauseBusy) refreshState();
    }
  };
} catch { /* Periodic state reads also keep separate windows synchronized. */ }
window.addEventListener("storage", (event) => {
  if (deploymentReady && [identityKey(), identityProblemKey()].some((key) => event.key === STORAGE_PREFIX + key)) scheduleIdentitySync();
});
setInterval(refreshVisibleLearning, ACCESS_CHECK_INTERVAL);
$("skipContent").addEventListener("click", (event) => { event.preventDefault(); (topicId ? $("lessonContent") : $("portalContent")).focus(); });
$("topicFeedbackButton").addEventListener("click", () => portal?.showFeedback({ topic_id: topicId, question_id: selectedStep()?.question_id }));

function leaveTopic({keepView = false} = {}) {
  stopTopicTraining();
  syncAnswerClock(true);
  connectionGeneration += 1;
  topicId = null;
  topicSubjectId = null;
  topicCourseId = null;
  if (!keepView) void topicNavigation?.refresh();
  clearLearningView(keepView);
  $("appLayout").inert = keepView;
  if (keepView) return;
  $("appLayout").hidden = true;
  document.body.classList.remove("historyDrawerOpen", "topicPage");
}

function endTopicTransition() {
  const layout = $("appLayout");
  if (!layout.inert) return;
  layout.hidden = true;
  layout.inert = false;
  void topicNavigation?.refresh();
  if (!document.querySelector('#trainingappLayout:not([inert])')) {
    document.body.classList.remove("historyDrawerOpen", "topicPage");
  }
}

async function openTopic(id, subjectId, initial = null, {keepView = false, courseId = null} = {}) {
  if (!keepView) leaveTopic();
  topicId = id;
  topicSubjectId = subjectId;
  topicCourseId = courseId;
  $("appLayout").hidden = false;
  document.body.classList.add("topicPage");
  setHistoryOpen(narrowLayout.matches ? false : historyOpen);
  await start(initial?.topic_id === id && initial.learner_id === learnerScope() ? initial : null);
  if (topicId === id) {
    $("appLayout").inert = false;
    if (!state && keepView) $("courseShell").hidden = true;
    void topicNavigation?.refresh();
  }
  const sourceParams = new URLSearchParams(location.hash.split('?')[1] || '');
  const clozePage = sourceParams.get('cloze_page');
  if (clozePage && state?.topic_id === id && can('review_history')) {
    const candidates = [...state.steps, ...(state.guidance_history || [])].filter(item => item.unlocked && item.visited);
    const step = candidates.find(item => {
      const questionId = item.question_id || item.bank_reference?.question_id;
      return questionId ? ['question:', 'explanation:'].some(prefix => prefix + questionId === clozePage) :
        item.kind === 'introduction' && (item.introduction_id ? 'introduction:' + item.introduction_id : 'introduction') === clozePage;
    });
    if (step && step.id !== state.current_step_id) selectStep(step.id);
    else if (!step) {
      const practicePage = clozePage.replace(/^explanation:/, 'question:');
      const practice = candidates.find(item => item.kind === 'bank_practice' &&
        item.practice?.pages?.some(page => page.kind + ':' + page.id === practicePage));
      if (practice) selectStep(practice.id, practicePage);
    }
  }
  const nodeId = sourceParams.get('node');
  if (nodeId && state?.topic_id === id && (!sourceParams.has('version') || sourceParams.get('version') === state.course_version)) {
    const destination = state.content_references?.locations?.find(item => item.node_id === nodeId);
    if (destination && destination.step_id !== state.current_step_id && can('review_history')) {
      selectStep(destination.step_id);
    }
    await new Promise(requestAnimationFrame);
    if (topicId === id) focusContentNode($('stepCard'), nodeId);
  }
}

// Discover the API while the portal's modules load. Requests still await the
// same validated deployment and identity; failure uses the normal retry UI.
void ensureDeployment().catch(() => {});
const clipperIdentity = () => !identityProblem && access?.role === 'account' ? access.learner_id : null;
const markingIdentity = () => progressiveReadingEnabled(access) ? clipperIdentity() : null;
readingSelection = installReadingSelection(clipperIdentity);
clipper = installClipper({request: (path, options) => request(path, {...options, identityOperation: true}),
  identity: clipperIdentity, readingSelection, markedRange: () => marking?.heldRanges()});
markingToggle = toolbarAction('marking', 'M5 15l10-10 4 4-10 10H5zM13 7l4 4M4 21h16');
markingToggle.hidden = true;
markingExtension = toolbarExtension(markingToggle, (panel, hide) => marking?.renderExtension(panel, hide));
markingExtension.item.hidden = true;
configureWhiteboardTutor({request, identity: clipperIdentity, open: clipper.openAsk, warm: clipper.warmAsk});
topicNavigation = installTopicNavigation({
  target: document.querySelector('#lessonContent .lessonHeading'), request, apiOrigin: () => apiBase || location.origin,
  current: () => topicId && state?.topic_id === topicId && !identityProblem && access?.role === 'account'
    ? {topicId, learnerId: access.learner_id, identityGeneration, connectionGeneration} : null,
});
const notesButton = toolbarAction('topic-notes', 'M6 3h14v18H6zM3 7h6m-6 5h6m-6 5h6m3-7h5m-5 4h5');
notesButton.hidden = true;
const noteTopic = () => {
  if (!notesContext || !markingIdentity() || !access.topic_notes_enabled) return null;
  const {path, params, subjectId} = parsePlatformRoute(location.hash);
  const wanted = /^\/topic\/([^/]+)(?:\/content)?$/.exec(path)?.[1] ||
    (path === '/reading' && params.get('progressive') === '1' ? encodeURIComponent(params.get('topic') || '') : null);
  if (wanted !== encodeURIComponent(notesContext.id) || subjectId !== notesContext.subject ||
      notesContext.learner !== access.learner_id) return null;
  return notesContext;
};
const refreshNotes = () => {
  if (topicNotes) topicNotes.refresh();
  else {
    notesButton.hidden = !noteTopic();
    notesButton.setAttribute('aria-label', getLanguage() === 'en' ? 'Notes' : '笔记');
    notesButton.title = notesButton.getAttribute('aria-label');
    if (!notesButton.hidden) void readyNotes().catch(() => {});
  }
};
function readyNotes() {
  return notesLauncher ??= import('./topic-notes.js?v=3d9c716ff6acc397').then(({installTopicNotes}) => {
    // A note belongs to the signed-in account and Topic even when the lesson view restarts.
    topicNotes = installTopicNotes({button: notesButton,
      request: (path, options) => request(path, {...options, identityOperation: true}),
      origin: () => apiBase || location.origin, actor: clipperIdentity, topic: noteTopic, source: document.body, fetchGuideAsset});
    topicNotes.refresh();
  }).catch(error => {
    notesLauncher = null;
    throw error;
  });
}
notesLauncherReady = true;
addEventListener('hashchange', () => { if (!pendingFocusNext()) refreshNotes(); });
notesButton.addEventListener('click', async event => {
  if (topicNotes || notesButton.disabled) return;
  event.stopImmediatePropagation();
  const scope = noteTopic(), owner = clipperIdentity();
  notesButton.disabled = true;
  try {
    await readyNotes();
    notesButton.disabled = false;
    if (!notesButton.hidden && owner === clipperIdentity() && scope?.id === noteTopic()?.id &&
        scope?.subject === noteTopic()?.subject) notesButton.click();
  } catch {
    notesButton.disabled = false;
  }
});
installButtonHints();
const codeWorkbenchButton = toolbarAction('code-workbench', 'M9 5L3 12l6 7m6-14 6 7-6 7m-2-16-2 18');
codeWorkbenchButton.hidden = true;
gitTool = installGitTool(codeWorkbenchButton, () =>
  JSON.stringify([identityGeneration, connectionGeneration, access?.learner_id, location.hash, getLanguage()]));
codeWorkbench = installCodeWorkbench({button: codeWorkbenchButton, request: requestNetwork, javaExecutor: executeJava,
  owner: () => !identityProblem && access?.learner_id ? {key: JSON.stringify([scope(), access.learner_id]),
    account: access.role === 'account'} : null,
  context: codeTopic,
});
addEventListener('hashchange', () => codeWorkbench.refresh());
const processingTool = installContentProcessing({
  button: toolbarAction('content-processing', 'M4 5h16M4 12h10m-10 7h7m4-3 2 2 4-5'),
  request: (path, options) => request(path, {...options, identityOperation:true}),
  actor: clipperIdentity, canRead: () => Boolean(markingIdentity()), extend: toolbarExtension,
  route: () => parsePlatformRoute(location.hash), readerHref: href => portal?.readerHref(href) || href,
});
installSelectableMath();
installToolbars($('pageTools'), installVoiceInput({canUse: () => !identityProblem && access?.role === 'account',
  getIdentity: () => `${identityGeneration}:${connectionGeneration}`, getAccountScope: () => identityGeneration, request}),
  clipper.extension, topicNavigation.tools, markingExtension.item, notesButton, readingSelection.toggle, processingTool,
  () => identityGeneration, gitTool.item, installStudyTools(codeServices), request);
installAnswerConversion(request);
const { initPortal } = await import("./portal.js?v=3d9c716ff6acc397");
startPresence({getAccess: () => identityProblem ? null : access, request, getTopics: visibleContentTopics});
portal = initPortal({
  openDialogue: clipper.openAsk,
  vocabulary: clipper.vocabulary,
  fetchGuideAsset: async (url, subjectId) => {
    try { return await fetchGuideAsset(url, subjectId); }
    catch (error) { if (identityFailure(error)) await recoverIdentity(error); throw error; }
  },
  request: async (path, options) => {
    try { return await request(path, options); }
    catch (error) {
      if (identityFailure(error)) await recoverIdentity(error);
      else if (permissionFailure(error)) {
        try { await refreshAccess(true); portal?.permissionsChanged(); }
        catch (accessError) { if (identityFailure(accessError)) await recoverIdentity(accessError); }
      }
      throw error;
    }
  },
  getAccess: () => access,
  getIdentityProblem: () => identityProblem,
  ensureIdentity,
  refreshAccess: async () => {
    // Navigation uses the verified memory projection immediately. Validation
    // continues independently and replaces the route if permissions change.
    void refreshAccess().catch(error => { if (identityFailure(error)) void recoverIdentity(error); });
  },
  getApiOrigin: () => apiBase || window.location.origin,
  setAccess: next => {
    setLearnerAccess(next); renderIdentity();
  },
  setReadingAppearance(next) { readingAppearance = next; refreshMarking(); },
  refreshReadingAppearance: refreshMarking,
  refreshFocusCompletion() {
    if (selectedStep()?.kind !== 'completion') return;
    renderedKey = null;
    renderSelectedStep();
  },
  noteTopic(id, subject, course) {
    // The portal supplies a Topic only after the server has authorized its content.
    if (id) notesContext = {id, subject, course, learner: access?.learner_id};
    refreshNotes();
  },
  demoEnabled: () => canUseDemo() && $("guestDemoCheckbox").checked,
  openIdentity, returnToGuest, openTopic, leaveTopic, endTopicTransition,
});
await portal.start();
