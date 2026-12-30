import {currentModal, icon, toolbarAction} from './tool-controls.js?v=f93d889cc78ac3e6';
export {currentModal, toolbarAction};
import {setVoiceContext} from './voice-context.js?v=f93d889cc78ac3e6';
import {getLanguage} from './i18n.js?v=f93d889cc78ac3e6';
import {holdCalculator} from './calculator-panel.js?v=f93d889cc78ac3e6';
import {focusNextLink} from './focus-mode.js?v=f93d889cc78ac3e6';
import {calculatorIcon, calculatorToolGroups} from './calculator.js?v=f93d889cc78ac3e6';
import {unrestrictedCalculator} from './calculator-policy.js?v=f93d889cc78ac3e6';
import {configureWhiteboard, holdWhiteboard, openWhiteboard, pageAnnotationActive, prepareWhiteboard, questionToolSession,
  syncPageAnnotation, togglePageAnnotation, showQuestionWhiteboardHistory} from './whiteboard.js?v=f93d889cc78ac3e6';
import {canRecallWhiteboards} from './whiteboard-account.js?v=f93d889cc78ac3e6';
import {questionWhiteboard} from './whiteboard-answer.js?v=f93d889cc78ac3e6';

const toolbars = new WeakMap();
const toolActions = new WeakMap();
const toolExtensions = new WeakMap();
const annotationOptions = new WeakMap();
const annotationEntrances = new WeakMap();
const sideBySideViewport = matchMedia('(min-width: 1100px)');
const compactFocusViewport = matchMedia('(width < 1000px)');
const compactTopicViewport = matchMedia('(max-width: 700px)');
let transition, syncToolbars, calculatorExtensionSequence = 0;

export function beginQuestionToolTransition() {
  finishQuestionToolTransition();
  const rail = [...document.querySelectorAll('.questionToolRail')].find(rail => rail.getClientRects().length);
  transition = {rail, board: holdWhiteboard(), calculator: holdCalculator(), destinations: new Map()};
}

// A reader may rebuild its entire question workspace while remaining on the same route.
export function withQuestionToolTransition(root, render) {
  if (transition || !root?.querySelector('.whiteboardPanel:not([hidden])')) return render();
  beginQuestionToolTransition();
  try {
    return render();
  } finally {
    finishQuestionToolTransition();
  }
}

export function questionToolTransitionPending() {
  return Boolean(transition);
}

export function finishQuestionToolTransition() {
  if (!transition) return;
  const {board, calculator, destinations} = transition;
  transition = null;
  const visible = [...destinations.values()].filter(({rail}) => rail.getClientRects().length && !rail.closest('[inert]'));
  const destination = visible.at(-1);
  if (destination) {
    const {rail, session} = destination;
    const boardDestination = visible.findLast(item => item.whiteboard);
    if (boardDestination) {
      const launcher = boardDestination.rail.querySelector('[data-question-tool=whiteboard]');
      board?.(boardDestination.workspace, launcher, boardDestination.question, boardDestination.whiteboard,
        boardDestination.session, boardDestination.english);
    } else board?.();
    calculator?.(rail, session);
  } else {
    board?.();
    calculator?.();
  }
  syncToolbars?.(true);
}
const learningPageSelector = '[data-learning-page]';
const whiteboardIcon = 'M3 3h18v15H3zM7 14l5-6 4 3M9 21h6';
let whiteboardMenuSequence = 0;
// Re-enable material calculator policies by turning off this temporary override.
const suspendCalculatorRestrictions = true;


function toolbarButtons(toolbar) {
  return [...toolbar.querySelectorAll('.questionToolButton')].filter(button =>
    !button.disabled && !button.closest('[hidden]'));
}

function setTabStop(toolbar, selected) {
  if (!toolbar) return;
  const buttons = toolbarButtons(toolbar);
  const active = buttons.includes(selected) ? selected : buttons.find(button => button.tabIndex === 0) || buttons[0];
  for (const button of toolbar.querySelectorAll('.questionToolButton')) button.tabIndex = button === active ? 0 : -1;
}


const expandedTools = new WeakMap();

export function toolbarExtension(button, render, {pen = false, preserveSelection = true,
  available = () => true, openOnFocus = true, clickToOpen = true, hoverDelay = 0, preferBelow = false,
  panelId = `tool-extension-${button.dataset.questionTool}`} = {}) {
  const item = document.createElement('div');
  item.className = 'toolbarExtension';
  const panel = document.createElement('div');
  panel.className = 'toolbarExtensionPanel';
  panel.id = panelId;
  const popover = typeof panel.showPopover === 'function';
  if (popover) panel.setAttribute('popover', 'manual'); else panel.hidden = true;
  panel.setAttribute('role', 'group');
  button.dataset.toolbarExtensionTrigger = '';
  button.setAttribute('aria-controls', panel.id);
  button.setAttribute('aria-expanded', 'false');
  item.append(button, panel);
  if (preserveSelection) item.addEventListener('pointerdown', event => { if (event.button === 0) event.preventDefault(); });
  // A queue submenu inside the marking panel belongs to that panel. It
  // must not dismiss the panel that contains its own launcher.
  const menuGroup = () => item.closest('.toolbarExtensionPanel,.questionTools');
  let active = false, timer, hoverTimer, cleanup, waitForPointerMove = false, group;
  const place = () => {
    if (!active) return;
    const anchor = button.getBoundingClientRect(), bounds = panel.getBoundingClientRect();
    const vertical = item.closest('[aria-orientation="vertical"]') && !item.closest('.whiteboardOpen');
    const width = document.documentElement.clientWidth;
    const fitsLeft = anchor.left >= bounds.width + 12, fitsRight = width - anchor.right >= bounds.width + 12;
    const beside = !preferBelow && vertical && (fitsLeft || fitsRight);
    const x = beside ? (fitsLeft ? anchor.left - bounds.width - 4 : anchor.right + 4) : anchor.left;
    const below = anchor.bottom + bounds.height + 12 <= innerHeight || anchor.top < bounds.height + 12;
    const y = beside ? anchor.top : below ? anchor.bottom + 4 : anchor.top - bounds.height - 4;
    panel.style.left = Math.max(8, Math.min(x, width - bounds.width - 8)) + 'px';
    panel.style.top = Math.max(8, Math.min(y, innerHeight - bounds.height - 8)) + 'px';
  };
  const hide = (afterAction) => {
    if (afterAction === true) waitForPointerMove = true;
    clearTimeout(timer);
    clearTimeout(hoverTimer);
    if (!active) return;
    active = false;
    expandedTools.get(panel)?.();
    if (group && expandedTools.get(group) === hide) expandedTools.delete(group);
    group = null;
    panelSize?.disconnect();
    cleanup?.();
    cleanup = null;
    if (popover) {
      if (panel.matches(':popover-open')) panel.hidePopover();
    } else panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    window.removeEventListener('scroll', place, true);
    window.removeEventListener('resize', place);
    document.removeEventListener('pointerdown', dismiss, true);
    connection.disconnect();
    setTabStop(item.closest('.questionTools'));
  };
  const dismiss = event => {
    if (!item.contains(event.target) && !focusNextLink(event.target)) hide();
    else clearTimeout(timer);
  };
  const connection = new MutationObserver(() => { if (!item.isConnected) hide(); });
  const visible = () => popover ? panel.matches(':popover-open') : !panel.hidden;
  const panelSize = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
  // Moving the toolbar between page and lesson rails can close a native popover by itself.
  if (popover) panel.addEventListener('toggle', () => { if (active && !visible()) hide(); });
  const show = () => {
    clearTimeout(timer);
    clearTimeout(hoverTimer);
    if (item.hidden || button.hidden || button.disabled || !available()) return;
    if (active && visible()) { place(); return; }
    group = menuGroup();
    // A manual popover stays in the top layer during the pointer-out delay.
    // Close its sibling before placing another panel over the same controls.
    if (group) {
      const previous = expandedTools.get(group);
      if (previous !== hide) previous?.();
      expandedTools.set(group, hide);
    }
    cleanup = render?.(panel, hide);
    panel.setAttribute('aria-label', button.getAttribute('aria-label') || button.textContent.trim());
    if (popover) panel.showPopover(); else panel.hidden = false;
    active = true;
    panelSize?.observe(panel);
    button.setAttribute('aria-expanded', 'true');
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', dismiss, true);
    connection.observe(document.body, {childList: true, subtree: true});
  };
  const hover = event => event.pointerType === 'mouse' || pen && event.pointerType === 'pen';
  if (hoverDelay) {
    button.addEventListener('pointerenter', event => {
      if (hover(event)) hoverTimer = setTimeout(() => { if (item.isConnected) show(); }, hoverDelay);
    });
    button.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
  }
  item.addEventListener('pointerover', event => {
    if (!hover(event) || waitForPointerMove) return;
    if (hoverDelay) clearTimeout(timer);
    else if (!active && expandedTools.has(menuGroup())) {
      // Moving across an adjacent icon on the way to the current panel
      // should not replace it before the pointer reaches the requested item.
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => { if (item.isConnected && item.matches(':hover')) show(); }, 100);
    }
    else show();
  });
  item.addEventListener('pointermove', event => {
    if (!waitForPointerMove || !hover(event)) return;
    waitForPointerMove = false;
    // Layout can move the launcher under a stationary pointer when a dock opens.
    show();
  });
  item.addEventListener('pointerout', event => {
    if (hover(event) && !item.contains(event.relatedTarget)) {
      clearTimeout(hoverTimer);
      timer = setTimeout(() => {
        if (!panel.contains(document.activeElement) && !transition &&
            !document.querySelector('.learningFocus .focusCompletion > a[href]:hover')) hide();
      }, 220);
    }
  });
  if (openOnFocus) button.addEventListener('focus', () => { if (button.matches(':focus-visible')) show(); });
  if (clickToOpen) button.addEventListener('click', show);
  else {
    button.setAttribute('aria-keyshortcuts', 'ArrowDown');
    button.addEventListener('keydown', event => {
      if (event.key !== 'ArrowDown') return;
      event.preventDefault();
      event.stopPropagation();
      show();
      if (active) panel.querySelector('button:not(:disabled)')?.focus();
    });
    if (!hoverDelay) {
      // A tap still runs the main tool. Holding its icon opens the extension.
      let hold, touchStart, held = false;
      button.addEventListener('pointerdown', event => {
        clearTimeout(hold);
        held = false;
        touchStart = null;
        if (event.pointerType !== 'touch' || !event.isPrimary || !available()) return;
        touchStart = [event.clientX, event.clientY];
        hold = setTimeout(() => {
          if (!item.isConnected) return;
          show();
          held = active;
        }, 500);
      });
      button.addEventListener('pointermove', event => {
        if (touchStart && Math.hypot(event.clientX - touchStart[0], event.clientY - touchStart[1]) > 10) clearTimeout(hold);
      });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        button.addEventListener(type, () => { clearTimeout(hold); touchStart = null; });
      }
      button.addEventListener('contextmenu', event => { if (touchStart || held) event.preventDefault(); });
      button.addEventListener('click', event => {
        if (!held || event.detail === 0) return;
        held = false;
        event.preventDefault();
        event.stopImmediatePropagation();
      }, true);
    }
  }
  item.addEventListener('focusout', event => {
    if (!item.contains(event.relatedTarget) && !focusNextLink(event.relatedTarget)) hide();
  });
  item.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !active) return;
    event.stopPropagation();
    event.preventDefault();
    button.focus();
    hide();
  });
  return {item, panel, show, hide};
}

function syncQuestionToolbarOrientation(toolbar) {
  const sideBySide = sideBySideViewport.matches && document.body.classList.contains('toolSidebarDockOpen');
  const compactFocus = compactFocusViewport.matches && document.body.classList.contains('learningFocus') &&
    !toolbar.parentElement.hasAttribute('data-calculator-open');
  const compactTopic = compactTopicViewport.matches && !document.body.classList.contains('toolSidebarDockOpen') &&
    toolbar.closest('#lessonContent') &&
    !toolbar.parentElement.hasAttribute('data-calculator-open');
  const orientation = sideBySide || compactFocus || compactTopic ? 'horizontal' : 'vertical';
  if (toolbar.getAttribute('aria-orientation') !== orientation) toolbar.setAttribute('aria-orientation', orientation);
}

function createToolbar(label, orientation) {
  const toolbar = document.createElement('div');
  toolbar.className = 'questionTools';
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', label);
  toolbar.setAttribute('aria-orientation', orientation);
  const marker = icon('M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z');
  marker.classList.add('toolbarMarker');
  toolbar.append(marker);
  toolbar.addEventListener('focusin', event => {
    if (event.target.matches('.questionToolButton')) setTabStop(toolbar, event.target);
  });
  toolbar.addEventListener('keydown', event => {
    const buttons = toolbarButtons(toolbar);
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    const destination = {
      ArrowLeft: (index + buttons.length - 1) % buttons.length,
      ArrowUp: (index + buttons.length - 1) % buttons.length,
      ArrowRight: (index + 1) % buttons.length,
      ArrowDown: (index + 1) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    }[event.key];
    if (typeof destination !== 'number') return;
    event.preventDefault();
    buttons[destination].focus();
  });
  return toolbar;
}

function whiteboardTool(workspace, question, options, session, english) {
  return {id: 'whiteboard', label: english ? 'Whiteboard' : '白板', icon: whiteboardIcon,
    open: button => openWhiteboard(workspace(), button, question, options, session, english)};
}

// Extension items share the compact text-button layout used by Clipper and Marking.
export function toolbarExtensionItem(label, execute) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondaryButton';
  button.textContent = label;
  button.addEventListener('click', execute);
  return button;
}

function whiteboardExtension({launcher, key, language, status, context}) {
  const button = launcher || toolbarAction('page-annotation', whiteboardIcon);
  const option = toolbarExtensionItem('', () => {
    extension.hide(true);
    togglePageAnnotation({key: key(), anchor: extension.item, source: option, english: language() === 'en', status, context});
  });
  option.dataset.pageAnnotationOption = '';
  option.setAttribute('aria-keyshortcuts', 'Alt+W');
  option.title = 'Alt + W';
  const history = toolbarExtensionItem('', () => {
    extension.hide(true);
    void showQuestionWhiteboardHistory({anchor:extension.item,source:option,english:language()==='en',status,context});
  });
  const extension = toolbarExtension(button, panel => {
    option.textContent = language() === 'en' ? 'Annotate page' : '全界面批注';
    option.setAttribute('aria-pressed', String(pageAnnotationActive(extension.item)));
    panel.replaceChildren(option);
    if (context()?.whiteboard?.questionKey && canRecallWhiteboards()) {
      history.textContent = language() === 'en' ? 'History' : '历史记录';
      panel.append(history);
    }
  }, {pen: true, preserveSelection: false, openOnFocus: !launcher, clickToOpen: !launcher,
    available: () => !launcher?.closest('.whiteboardOpen'),
    panelId: 'tool-extension-whiteboard-' + ++whiteboardMenuSequence});
  extension.item.classList.add('whiteboardExtension');
  annotationOptions.set(extension.item, option);
  annotationEntrances.set(extension.item,()=>({key:key(),anchor:extension.item,source:option,english:language()==='en',status,context}));
  const label = () => {
    button.title = language() === 'en' ? 'Whiteboard' : '白板';
    button.setAttribute('aria-label', button.title);
  };
  label();
  if (launcher) {
    toolExtensions.set(button, extension);
    button.setAttribute('aria-pressed', String(button.hasAttribute('data-whiteboard-launch')));
  }
  return {...extension, label};
}

function openAnnotationFromShortcut() {
  if (document.querySelector('.pageAnnotationLayer[data-active]')) return true;
  if (transition || currentModal()) return false;
  const visible = selector => [...document.querySelectorAll(selector)].find(element =>
    !element.closest('[inert], [hidden]') && element.getClientRects().length);
  const dock = visible('.whiteboardPageAnnotation');
  const button = dock || annotationOptions.get(visible('.whiteboardExtension'));
  if (!button || button.disabled) return false;
  button.click();
  return button.getAttribute('aria-pressed') === 'true';
}

function runTool(button, message, english) {
  message.textContent = '';
  try {
    const extension = toolExtensions.get(button);
    if (extension && pageAnnotationActive(extension.item)) extension.show();
    else {
      extension?.hide(true);
      toolActions.get(button)(button);
    }
  } catch {
    message.textContent = english ? 'Tool couldn’t open. Select it again to retry.' : '工具未能打开，请再次点击重试。';
  }
}

function toolButton({id, label, icon: path, open}, message, english, expanded = false) {
  const button = toolbarAction(id, path);
  if (id !== 'whiteboard') {
    button.classList.add('calculatorLaunch');
    button.setAttribute('aria-haspopup', 'dialog');
  } else if (expanded) button.setAttribute('data-whiteboard-launch', '');
  button.dataset.readOnly = 'true';
  button.title = label;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-expanded', String(expanded));
  toolActions.set(button, open);
  button.addEventListener('click', () => runTool(button, message, english));
  return button;
}

function toolGroup(label) {
  const group = document.createElement('div');
  group.className = 'questionToolGroup';
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', label);
  return group;
}

function calculatorControls(groups, message, english) {
  const tools = groups.flatMap(group => group.tools);
  if (!tools.length) return null;
  const label = english ? 'Calculators' : '计算器';
  const controls = toolGroup(label);
  const scientific = tools.find(tool => tool.id === 'expression');
  const launcher = scientific ? toolButton(scientific, message, english) : toolbarAction('calculators', calculatorIcon);
  const additional = tools.filter(tool => tool.id !== 'expression');
  if (!additional.length) {
    controls.append(launcher);
    return controls;
  }
  if (!scientific) {
    launcher.setAttribute('aria-label', label);
    launcher.title = label;
    launcher.dataset.readOnly = 'true';
  } else {
    launcher.setAttribute('aria-pressed', 'false');
    launcher.removeAttribute('aria-haspopup');
  }
  const extension = toolbarExtension(launcher, null, {
    clickToOpen: !scientific, openOnFocus: false, preserveSelection: false,
    panelId: 'tool-extension-calculator-' + ++calculatorExtensionSequence,
  });
  for (const tool of additional) {
    const button = toolbarExtensionItem(tool.label, () => {
      extension.hide(true);
      runTool(button, message, english);
    });
    button.dataset.questionTool = tool.id;
    button.classList.add('calculatorLaunch');
    button.setAttribute('aria-haspopup', 'dialog');
    toolActions.set(button, tool.open);
    extension.panel.append(button);
  }
  toolExtensions.set(launcher, extension);
  controls.append(extension.item);
  return controls;
}

export function installToolbars(host, voice, clipper, topicTools, marking, notes, selection, processing, annotationIdentity, codeWorkbench, studyTools, boardRequest) {
  const label = () => getLanguage() === 'en' ? 'Input tools' : '输入工具';
  // The desktop extension uses cancellation as the acknowledgement to skip capture.
  window.addEventListener('graspmemoedu:annotate-page', event => {
    if (document.hasFocus() && openAnnotationFromShortcut()) event.preventDefault();
  });
  window.addEventListener('keydown', event => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing ||
        event.defaultPrevented || event.code !== 'KeyW') return;
    if (!event.repeat && !openAnnotationFromShortcut()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  const pageToolbar = createToolbar(label(), 'horizontal');
  const calculatorStatus = document.createElement('div');
  calculatorStatus.className = 'questionToolStatus';
  calculatorStatus.setAttribute('role', 'status');
  // A plain page has no submission adapter. Never inherit a previous question
  // or use the global launcher to unlock a restricted learning activity.
  const pageWhiteboard = whiteboardExtension({key: annotationIdentity, language: getLanguage, status: calculatorStatus,
    context: (() => {
      let cached;
      return () => {
        if (!boardRequest) return;
        const key = JSON.stringify([annotationIdentity(), location.hash, getLanguage()]);
        if (cached?.whiteboard.key === key) return cached;
        const question = {calculate:document.querySelector('[data-learning-page]:not([hidden])') ? undefined : unrestrictedCalculator};
        const whiteboard = questionWhiteboard({key, editable:true, canSubmit:false, question,
          current: () => key === JSON.stringify([annotationIdentity(), location.hash, getLanguage()]),
          language:getLanguage(), request:boardRequest});
        return cached = {whiteboard, question, session:questionToolSession(key)};
      };
    })()});
  pageToolbar.append(pageWhiteboard.item, calculatorStatus);
  host.append(pageToolbar);
  const globalTools = document.createElement('div');
  globalTools.className = 'questionToolGroup globalToolGroup';
  const readingTools = [selection, clipper?.item, marking, processing?.item].filter(Boolean);
  globalTools.append(voice, ...readingTools);
  let modalToolbar, calculatorPage, calculatorLanguage;
  let pageCalculators;
  const syncOrientations = () => {
    document.querySelectorAll('.questionToolRail .questionTools').forEach(syncQuestionToolbarOrientation);
  };
  const sync = (preserveTools = false) => {
    syncOrientations();
    if (transition) return;
    processing?.refresh();
    const activeDialog = currentModal();
    const modal = voice.hidden || activeDialog?.hasAttribute('data-no-tool-relocation') ? null : activeDialog;
    if (modalToolbar && modalToolbar.parentElement !== modal) {
      modalToolbar.remove();
      modalToolbar = null;
    }
    if (modal && !modalToolbar) {
      modalToolbar = createToolbar(label(), 'horizontal');
      modalToolbar.classList.add('dialogTools');
      modal.prepend(modalToolbar);
    }
    const hasGlobalTools = !voice.hidden || readingTools.some(tool => !tool.hidden);
    const hasTopicTools = Boolean(topicTools && !topicTools.hidden);
    const hasNotes = [notes, codeWorkbench, studyTools].some(tool => tool && !tool.hidden);
    const learningPage = suspendCalculatorRestrictions ?
      [...document.querySelectorAll(learningPageSelector)].find(page =>
        !page.closest('[hidden], [inert]') && page.getClientRects().length) : undefined;
    const questionToolbar = hasGlobalTools || hasTopicTools || hasNotes || learningPage ?
      [...document.querySelectorAll('.questionToolRail .questionTools')].find(toolbar =>
        toolbar.getClientRects().length && !toolbar.closest('[inert]')) : null;
    const calculatorPageNow = !questionToolbar && !modal ? learningPage : undefined;
    const language = getLanguage();
    if (calculatorPage !== calculatorPageNow || calculatorLanguage !== language) {
      calculatorPage = calculatorPageNow;
      calculatorLanguage = language;
      pageCalculators?.remove();
      calculatorStatus.textContent = '';
      const english = language === 'en';
      pageCalculators = calculatorPage ?
        calculatorControls(calculatorToolGroups(unrestrictedCalculator, english), calculatorStatus, english) : null;
      if (pageCalculators) calculatorStatus.before(pageCalculators);
    }
    const toolbar = modalToolbar || questionToolbar || pageToolbar;
    const lessonToolbar = questionToolbar?.closest('#lessonContent') ? questionToolbar : pageToolbar;
    const topicShelf = lessonToolbar.querySelector('.questionToolGroups') || lessonToolbar;
    if (topicTools && topicTools.parentElement !== topicShelf) {
      const previous = topicTools.closest('.questionTools');
      topicShelf.prepend(topicTools);
      setTabStop(previous);
    }
    const notesToolbar = questionToolbar || pageToolbar;
    const notesShelf = notesToolbar.querySelector('.questionToolGroups') || notesToolbar;
    for (const tool of [notes, codeWorkbench, studyTools]) {
      if (!tool || tool.parentElement === notesShelf) continue;
      const previous = tool.closest('.questionTools');
      notesShelf.prepend(tool);
      setTabStop(previous);
    }
    const showPageWhiteboard = !questionToolbar?.querySelector('[data-question-tool=whiteboard]');
    if (pageWhiteboard.item.hidden === showPageWhiteboard) pageWhiteboard.item.hidden = !showPageWhiteboard;
    if (!showPageWhiteboard) pageWhiteboard.hide();
    pageWhiteboard.label();
    const hidePageTools = !(showPageWhiteboard || calculatorPage || hasNotes && notesToolbar === pageToolbar || hasGlobalTools && toolbar === pageToolbar ||
      hasTopicTools && lessonToolbar === pageToolbar && !modal);
    if (host.hidden !== hidePageTools) host.hidden = hidePageTools;
    if (globalTools.parentElement !== toolbar) {
      const previous = globalTools.closest('.questionTools');
      if (preserveTools === true && globalTools.isConnected && toolbar.isConnected && toolbar.moveBefore) {
        toolbar.moveBefore(globalTools, null);
      } else {
        clipper?.hide();
        toolbar.append(globalTools);
      }
      setTabStop(previous);
    }
    if (globalTools.hidden === hasGlobalTools) globalTools.hidden = !hasGlobalTools;
    if (pageToolbar.getAttribute('aria-label') !== label()) pageToolbar.setAttribute('aria-label', label());
    if (modalToolbar && modalToolbar.getAttribute('aria-label') !== label()) modalToolbar.setAttribute('aria-label', label());
    setTabStop(pageToolbar);
    setTabStop(toolbar);
    if (lessonToolbar !== toolbar) setTabStop(lessonToolbar);
    if (notesToolbar !== toolbar) setTabStop(notesToolbar);
    syncPageAnnotation(annotationEntrances.get(questionToolbar?.querySelector('.whiteboardExtension'))?.());
  };
  syncToolbars = sync;
  sync();
  // Route changes can replace a question rail or open a native modal.
  // Always transfer the one voice control to the currently usable toolbar.
  const observer = new MutationObserver(sync);
  observer.observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['open', 'hidden', 'disabled', 'inert', 'data-calculator-open'],
  });
  observer.observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  new MutationObserver(syncOrientations).observe(document.body, {attributes: true, attributeFilter: ['class']});
  sideBySideViewport.addEventListener('change', syncOrientations);
  compactFocusViewport.addEventListener('change', syncOrientations);
  compactTopicViewport.addEventListener('change', syncOrientations);
  addEventListener('hashchange', sync);
}

export function setQuestionTools(anchor, question, whiteboard, topicBody) {
  const existing = toolbars.get(anchor);
  const retained = transition && existing?.rail === transition.rail;
  if (retained && !question && !topicBody) return;
  const language = getLanguage();
  const learningPage = anchor.closest(learningPageSelector);
  const reading = topicBody && !question?.question_id && !question?.card_id && !question?.interaction &&
    !['question', 'example', 'practice'].includes(question?.kind);
  if ((question || topicBody) && learningPage && suspendCalculatorRestrictions) question = {...question, calculate: unrestrictedCalculator};
  if (topicBody) {
    if (reading) question = {...question, calculate: question?.calculate ?? {level: 'scientific'}};
    whiteboard ||= questionWhiteboard({...topicBody, key: JSON.stringify([topicBody.key, question.calculate]),
      language, question: {}, editable: true, canSubmit: false, reading});
  }
  const workspaceBefore = anchor.parentElement;
  const boardHandoff = !transition && whiteboard && existing?.key !== whiteboard.key
    ? holdWhiteboard(workspaceBefore) : null;
  if (!transition?.board && !boardHandoff) configureWhiteboard(workspaceBefore, whiteboard);
  if (!anchor.parentNode || !question) {
    existing?.rail.remove();
    toolbars.delete(anchor);
    transition?.destinations.delete(anchor);
    return;
  }
  const english = language === 'en';
  const session = questionToolSession(whiteboard?.key);
  const calculators = learningPage ? calculatorToolGroups(question.calculate, english, session) : [];
  const board = whiteboard ? whiteboardTool(() => anchor.parentElement, question, whiteboard, session, english) : null;
  const tools = [...(board ? [board] : []), ...calculators.flatMap(group => group.tools)];
  const signature = JSON.stringify(tools.map(tool => [tool.id, tool.label]));
  const questionKey = question.question_id ?? question.card_id ?? question.id;
  const reuse = existing?.signature === signature &&
    (transition || (existing.key === whiteboard?.key && existing.questionKey === questionKey));
  if (!reuse) {
    existing?.rail.remove();
    toolbars.delete(anchor);
  }
  if (!tools.length) return;
  const rail = reuse ? existing.rail : document.createElement('aside');
  rail.className = 'questionToolRail';
  rail.setAttribute('aria-label', reading ? (english ? 'Topic tools' : 'Topic 正文工具') : (english ? 'Tools for this question' : '当前题目的工具'));
  const toolbarLabel = reading ? (english ? 'Topic tools' : '正文工具') : (english ? 'Question tools' : '题目工具');
  const toolbar = reuse ? rail.querySelector('.questionTools') : createToolbar(toolbarLabel, 'vertical');
  toolbar.setAttribute('aria-label', toolbarLabel);
  if (reuse) {
    for (const tool of tools) toolActions.set(toolbar.querySelector(`[data-question-tool="${tool.id}"]`), tool.open);
  } else {
    const row = document.createElement('div');
    row.className = 'questionToolRow';
    const groupList = document.createElement('div');
    groupList.className = 'questionToolGroups';
    const message = document.createElement('div');
    message.className = 'questionToolStatus';
    message.setAttribute('role', 'status');
    if (board) {
      const group = toolGroup(board.label);
      const button = toolButton(board, message, english, anchor.parentElement?.classList.contains('whiteboardOpen'));
      const extension = whiteboardExtension({
        launcher: button, key: () => toolbars.get(anchor)?.key, language: () => language, status: message,
        context: () => toolbars.get(anchor)
      });
      group.append(extension.item);
      groupList.append(group);
    }
    const controls = calculatorControls(calculators, message, english);
    if (controls) groupList.append(controls);
    toolbar.append(groupList);
    row.append(toolbar, message);
    rail.append(row);
    if (!anchor.parentElement?.classList.contains('questionWorkspace')) {
      const workspace = document.createElement('div');
      workspace.className = 'questionWorkspace';
      anchor.before(workspace);
      workspace.append(anchor);
    }
    anchor.after(rail);
  }
  const workspace = anchor.parentElement;
  syncQuestionToolbarOrientation(toolbar);
  const context = {rail, workspace, question, whiteboard, session, english};
  toolbars.set(anchor, {...context, key: whiteboard?.key, questionKey, signature});
  setTabStop(toolbar);
  setVoiceContext(workspace, question);
  transition?.destinations.set(anchor, context);
  const launcher = toolbar.querySelector('[data-question-tool=whiteboard]');
  if (launcher) {
    boardHandoff?.(workspace, launcher, question, whiteboard, session, english);
    const prepare = priority => {
      const current = toolbars.get(anchor);
      if (!transition && current?.rail === rail) prepareWhiteboard(current.workspace, launcher, current.question,
        current.whiteboard, current.session, current.english, priority);
    };
    requestAnimationFrame(() => { if (launcher.getClientRects().length) prepare(false); });
    if (reuse) return;
    launcher.addEventListener('pointerenter', () => prepare(true), {once: true});
    launcher.addEventListener('focus', () => prepare(true), {once: true});
  }
}
