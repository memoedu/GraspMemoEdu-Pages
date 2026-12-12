import {getLanguage, t} from './i18n.js?v=1412d91c282ab1c2';
import {formulaAt, formulaSelector, selectionTemplate} from './clipper-selection.js?v=1412d91c282ab1c2';
import {drawLineMarquee, marqueeHitsLine, measureLineBands, readingSelectionPage, wholeContentRange} from './content-lines.js?v=1412d91c282ab1c2';
import {currentModal, toolbarAction} from './question-tools.js?v=1412d91c282ab1c2';

const roots = '#portalContent,#lessonContent,[data-learning-page]';
const topicContent = '[data-help-block],[data-marking-key^="page/"][data-marking-route^="#/topic/"]';
const readingSurface = '.courseContent,.answerContent,.choiceBody,' + topicContent;
const headingSelector = 'h1,h2,h3,h4,h5,h6,.readingExampleHeader';
const ignored = '[hidden],[inert],[aria-hidden="true"],[data-content-actions],[role="toolbar"],' + selectionTemplate + ',script,style,template,button,input,textarea,select,dialog,[contenteditable="true"]';
const interactive = `${ignored},a,summary,label:not(.choiceOption),img,video,audio`;
const selectionControls = '.questionTools,.toolbarExtensionPanel,[data-selection-actions],.clipperWorkspace,.clipperCaptureHint,.readingWholeCheckbox';

export function installReadingSelection(identity) {
  const toggle = toolbarAction('selection', 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M8 9h8m-8 6h8');
  const selectors = new Map();
  const changed = () => document.dispatchEvent(new Event('reading-selection-change'));
  let owner, enabled = false, temporary;
  const active = () => enabled || Boolean(temporary);
  const clear = () => selectors.forEach(selector => selector.clear());
  function sync() {
    const surfaces = active() ? [...document.querySelectorAll(roots)].filter(root => !root.parentElement?.closest(roots)) : [];
    for (const [root, selector] of selectors) {
      if (surfaces.includes(root)) continue;
      selector.destroy();
      selectors.delete(root);
    }
    for (const root of surfaces) {
      if (selectors.has(root)) selectors.get(root).refresh();
      else selectors.set(root, createClipperLines(root, {onChange: changed,
        blocked: () => currentModal() || document.body.hasAttribute('data-tutor-selecting')}));
    }
  }
  function refresh() {
    const next = identity();
    if (next !== owner) {
      owner = next;
      enabled = false;
      temporary = null;
    }
    toggle.hidden = !owner;
    toggle.title = getLanguage() === 'en' ? 'Select' : '选择';
    toggle.setAttribute('aria-label', toggle.title);
    toggle.setAttribute('aria-pressed', String(enabled));
    sync();
  }
  toggle.addEventListener('click', () => {
    if (!owner || owner !== identity()) return;
    enabled = !enabled;
    refresh();
    changed();
  });
  toggle.addEventListener('pointerdown', event => { if (event.button === 0) event.preventDefault(); });
  document.addEventListener('keydown', event => {
    if (active() && !currentModal() && !document.body.hasAttribute('data-tutor-selecting') && !event.target.closest?.('input,textarea,select,[contenteditable="true"]') &&
        (event.key === 'Escape' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a'))) clear();
  }, true);
  window.addEventListener('hashchange', clear);
  new MutationObserver(records => {
    if (active() && records.some(record => [...record.addedNodes, ...record.removedNodes]
      .some(node => node.nodeType === Node.ELEMENT_NODE && (node.matches(roots) || node.querySelector(roots))))) sync();
  }).observe(document.body, {subtree: true, childList: true});
  refresh();
  return {toggle, refresh, clear,
    begin() {
      const lease = {};
      temporary = lease;
      sync();
      return () => {
        if (temporary !== lease) return;
        temporary = null;
        sync();
      };
    },
    get enabled() { return enabled; },
    get dragging() { return [...selectors.values()].some(selector => selector.dragging); },
    capture() {
      if (!active() || !owner || identity() !== owner) return null;
      for (const selector of selectors.values()) {
        const selection = selector.capture();
        if (selection) return selection;
      }
      return null;
    }};
}

function readLines(surface) {
  let order = 0;
  const bands = measureLineBands(({text, atom}) => {
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const index = order++;
        text(node, (start, end) => ({node, start, end, index}));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(ignored)) return;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility !== 'visible') return;
      if (node.matches('img') || (node.matches(formulaSelector) && formulaAt(node) === node)) {
        const index = order++;
        const offset = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
        atom(node, {node: node.parentNode, start: offset, end: offset + 1, index});
        return;
      }
      const children = node.matches('details:not([open])') ? [node.querySelector(':scope > summary')].filter(Boolean) : node.childNodes;
      for (const child of children) visit(child);
    }
    visit(surface);
  });
  return bands.map(band => {
    const parts = band.ranges.sort((a, b) => a.index - b.index || a.start - b.start);
    const start = parts[0], end = parts.at(-1), range = document.createRange();
    range.setStart(start.node, start.start); range.setEnd(end.node, end.end);
    return {surface, range, top: band.top, bottom: band.bottom};
  });
}

function createClipperLines(root, {onChange, blocked}) {
  const layer = document.createElement('div'), marquee = document.createElement('div');
  layer.className = 'feedbackLineLayer clipperLineLayer'; layer.dataset.contentActions = '';
  marquee.className = 'feedbackMarquee'; marquee.hidden = true;
  const needsPosition = getComputedStyle(root).position === 'static';
  root.classList.toggle('clipperLineStage', needsPosition);
  layer.append(marquee); root.append(layer);
  const pages = new Map();
  let rows = [], surfaces = [], selected = new Set(), anchor, hovered, drag, frame = 0, measureAfterDrag = false, suppressClick = false;

  const pageFor = surface => pages.get(readingSelectionPage(surface)?.block || surface);
  const fullySelected = row => Boolean(pageFor(row.surface)?.selected);

  function setHovered(row) {
    if (hovered === row) return;
    hovered?.button.classList.remove('clipperLineHover');
    row?.button.classList.add('clipperLineHover');
    hovered = row;
  }

  function paint() {
    for (const page of pages.values()) {
      page.control.setAttribute('aria-checked', String(page.selected));
      page.block.toggleAttribute('data-reading-whole-selected', page.selected);
    }
    for (const row of rows) {
      row.button.hidden = fullySelected(row);
      row.button.classList.toggle('selected', selected.has(row));
      row.button.setAttribute('aria-pressed', String(selected.has(row)));
    }
  }
  function clear() {
    if (!selected.size && ![...pages.values()].some(page => page.selected)) return;
    selected.clear();
    for (const page of pages.values()) page.selected = false;
    anchor = null; paint(); onChange();
  }
  function toggle(row) {
    if (blocked() || fullySelected(row)) return;
    getSelection()?.removeAllRanges();
    if (selected.has(row)) selected.delete(row);
    else selected.add(row);
    anchor = row.button; paint(); onChange();
  }
  function refreshPages() {
    const visible = new Map();
    for (const surface of surfaces) {
      const definition = readingSelectionPage(surface);
      if (!definition && !surface.matches(topicContent)) continue;
      const {block, title} = definition || {block: surface,
        title: surface.previousElementSibling?.matches(headingSelector) ? surface.previousElementSibling :
          surface.querySelector(':scope > :is(' + headingSelector + ')')};
      visible.set(block, title?.getClientRects().length ? title : surface);
    }
    for (const [block, page] of pages) {
      if (visible.has(block)) continue;
      page.control.remove();
      block.removeAttribute('data-reading-whole-selected');
      pages.delete(block);
    }
    for (const [block, title] of visible) {
      let page = pages.get(block);
      if (!page) {
        const control = document.createElement('button');
        control.type = 'button';
        control.className = 'readingWholeCheckbox';
        control.dataset.contentActions = '';
        control.setAttribute('role', 'checkbox');
        page = {block, control, selected: false};
        control.addEventListener('click', () => {
          if (blocked()) return;
          getSelection()?.removeAllRanges();
          page.selected = !page.selected;
          for (const row of selected) if (pageFor(row.surface) === page) selected.delete(row);
          anchor = control; paint(); onChange();
        });
        pages.set(block, page);
      }
      const label = t('help.selectPage');
      const name = title.matches(headingSelector) ? title.textContent.trim().replace(/\s+/g, ' ').slice(0, 120) : '';
      page.control.title = label;
      page.control.setAttribute('aria-label', name ? label + ' · ' + name : label);
      if (page.control.parentElement !== title) title.prepend(page.control);
    }
  }
  function measure() {
    frame = 0;
    if (drag) { measureAfterDrag = true; return; }
    if (!root.getClientRects().length) return;
    const base = layer.getBoundingClientRect(), previous = [...selected], oldRows = rows;
    surfaces = [...root.querySelectorAll(readingSurface)].filter(surface => surface.getClientRects().length &&
      !surface.closest(ignored + ',details:not([open])') && !surface.parentElement.closest(readingSurface));
    refreshPages();
    rows = surfaces.flatMap(surface => {
      const rect = surface.getBoundingClientRect(), left = Math.max(0, rect.left - base.left - 21);
      return readLines(surface).map(row => ({...row, left, right: rect.right - base.left,
        top: row.top - base.top - 1, bottom: row.bottom - base.top + 1}));
    }).map((row, index) => {
      const old = oldRows[index];
      if (!old || old.surface !== row.surface ||
          old.range.compareBoundaryPoints(Range.START_TO_START, row.range) ||
          old.range.compareBoundaryPoints(Range.END_TO_END, row.range)) return row;
      return Object.assign(old, row);
    });
    selected = new Set(rows.filter(row => previous.some(old => row.surface === old.surface &&
      old.range.compareBoundaryPoints(Range.START_TO_END, row.range) > 0 &&
      old.range.compareBoundaryPoints(Range.END_TO_START, row.range) < 0)));
    if (!rows.includes(hovered)) setHovered(null);
    rows.forEach((row, index) => {
      if (!row.button) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'feedbackLine';
        button.addEventListener('click', event => { if (!suppressClick || !event.detail) toggle(row); });
        row.button = button;
      }
      const button = row.button;
      button.setAttribute('aria-label', t('help.selectLine', {number: index + 1}));
      Object.assign(button.style, {left: `${row.left}px`, width: `${row.right - row.left}px`,
        top: `${row.top}px`, height: `${row.bottom - row.top}px`});
    });
    const buttons = new Set(rows.map(row => row.button));
    for (const child of layer.children) {
      if (child !== marquee && !buttons.has(child)) child.remove();
    }
    rows.forEach(({button}, index) => {
      if (layer.children[index] !== button) layer.insertBefore(button, layer.children[index] ?? marquee);
    });
    paint(); onChange();
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  const resize = new ResizeObserver(schedule); resize.observe(root);
  const mutation = new MutationObserver(records => { if (records.some(record => !layer.contains(record.target))) schedule(); });
  mutation.observe(root, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open']});
  root.addEventListener('load', schedule, true);
  document.fonts?.addEventListener('loadingdone', schedule);

  const listeners = new AbortController(), options = {capture: true, signal: listeners.signal};
  const rowAt = (event, base = layer.getBoundingClientRect()) => {
    const x = event.clientX - base.left, y = event.clientY - base.top;
    return rows.find(row => !fullySelected(row) && x >= row.left && x <= row.right && y >= row.top && y <= row.bottom);
  };
  const canStart = event => layer.contains(event.target) ||
    (root.contains(event.target) && event.target.closest(readingSurface) && !event.target.closest(interactive));
  document.addEventListener('pointerdown', event => {
    suppressClick = false;
    if (blocked() || event.target.closest(selectionControls) || event.button !== 0 || drag) return;
    if (event.shiftKey || !canStart(event)) { clear(); return; }
    if (event.pointerType === 'touch') return;
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, row: rowAt(event),
      gutter: layer.contains(event.target), initial: new Set(selected), moved: false};
  }, options);
  document.addEventListener('pointermove', event => {
    if (!drag) {
      if (event.pointerType === 'mouse') setHovered(canStart(event) && !blocked() ? rowAt(event) : null);
      return;
    }
    if (event.pointerId !== drag.id || blocked()) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4 ||
          (!drag.gutter && rowAt(event) === drag.row)) return;
      drag.moved = true;
      setHovered(null);
      root.classList.add('clipperLineDragging');
    }
    event.preventDefault();
    getSelection()?.removeAllRanges();
    const box = drawLineMarquee(marquee, drag.x, drag.y, event), base = layer.getBoundingClientRect();
    const area = {left: box.left - base.left, right: box.right - base.left, top: box.top - base.top, bottom: box.bottom - base.top};
    const hits = rows.filter(row => !fullySelected(row) && marqueeHitsLine(area, row));
    selected = new Set([...drag.initial, ...hits]);
    anchor = (rowAt(event, base) || hits.at(-1))?.button; paint();
  }, options);
  function finish(event) {
    if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.id)) return;
    if (drag.moved) {
      suppressClick = true;
      if (event.type === 'pointerup') getSelection()?.removeAllRanges();
      else selected = drag.initial;
    }
    drag = null; marquee.hidden = true; root.classList.remove('clipperLineDragging'); paint(); onChange();
    if (measureAfterDrag) { measureAfterDrag = false; schedule(); }
  }
  document.addEventListener('pointerup', finish, options);
  document.addEventListener('pointercancel', finish, options);
  window.addEventListener('blur', finish, {signal: listeners.signal});
  root.addEventListener('click', event => {
    if (suppressClick || !canStart(event) || layer.contains(event.target) || event.shiftKey || !getSelection()?.isCollapsed) return;
    const row = rowAt(event);
    if (row) {
      if (event.target.closest('.choiceOption')) event.preventDefault();
      toggle(row);
    }
  }, options);
  schedule();

  return {
    clear,
    refresh: schedule,
    get dragging() { return Boolean(drag); },
    capture() {
      if (blocked() || !root.getClientRects().length) return null;
      const ranges = [], anchors = new Set();
      const whole = [];
      let index = 0;
      for (const surface of surfaces) {
        const start = index;
        while (rows[index]?.surface === surface) index++;
        if (!root.contains(surface)) continue;
        const page = pageFor(surface);
        if (page?.selected) {
          const range = wholeContentRange(surface);
          if (!range.collapsed) {
            ranges.push(range);
            whole.push(surface);
            anchors.add(page.control);
          }
          continue;
        }
        let previous;
        for (const row of rows.slice(start, index)) {
          if (selected.has(row) && !row.range.collapsed) {
            if (previous) ranges.at(-1).setEnd(row.range.endContainer, row.range.endOffset);
            else ranges.push(row.range.cloneRange());
            anchors.add(row.button);
            previous = row;
          } else previous = null;
        }
      }
      if (!ranges.length) return null;
      const inView = node => {
        const rect = node.getBoundingClientRect();
        return rect.height && rect.bottom > 0 && rect.top < innerHeight;
      };
      const visible = anchor && anchors.has(anchor) && inView(anchor) ? anchor :
        [...anchors].findLast(inView) || whole.findLast(inView);
      return {ranges, root, anchor: visible};
    },
    destroy() {
      cancelAnimationFrame(frame); resize.disconnect(); mutation.disconnect(); listeners.abort();
      root.removeEventListener('load', schedule, true); document.fonts?.removeEventListener('loadingdone', schedule);
      for (const {block, control} of pages.values()) {
        control.remove();
        block.removeAttribute('data-reading-whole-selected');
      }
      root.classList.remove('clipperLineStage', 'clipperLineDragging'); layer.remove();
    },
  };
}
