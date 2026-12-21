import {captureClipboard, captureSelection, expandFormulaRange, formulaSelector, imageReference, isFormula, mathSource} from './clipper-selection.js?v=4742cc4c16d9dda4';
import {wholeContentRange} from './content-lines.js?v=4742cc4c16d9dda4';

const ROOTS = '#portalContent, #lessonContent';
const BLOCK = '[data-marking-block], [data-help-block], .courseContent, .answerContent, [data-tutor-content], .feedbackReason';
const PARAGRAPH = 'p, li, td, th, pre, blockquote, h1, h2, h3, h4, h5, h6, [data-paragraph]';
const IMAGE_BLOCK = 'figure,picture';
const IMAGE_KEY = 'images/';
const MAX_QUOTE = 8000;
const SEPARATOR = 'p,li,tr,pre,blockquote,h1,h2,h3,h4,h5,h6,br,[data-paragraph]';
export const editing = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])';
export const excluded = 'button:not(.readingWord),[role="button"],' + editing + ',[hidden],[inert],' +
  'nav,[role="navigation"],[role="toolbar"],[data-content-actions],[aria-hidden="true"],script,style,template,.sourceCodeLanguage';
const elementOf = node => node?.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;

export function markingRange(range) {
  const {startContainer, startOffset, endContainer, endOffset} = range;
  const start = elementOf(startContainer)?.closest('.sourceCodeBlock');
  const end = elementOf(endContainer)?.closest('.sourceCodeBlock');
  const child = startContainer === endContainer && endOffset === startOffset + 1
    ? startContainer.childNodes[startOffset] : null;
  const frame = start && start === end ? start : child instanceof Element && child.matches('.sourceCodeBlock') ? child : null;
  const pre = frame?.querySelector(':scope > pre');
  if (!pre) return expandFormulaRange(range);
  if (pre.contains(startContainer) && pre.contains(endContainer)) return range;
  const source = document.createRange();
  source.selectNodeContents(pre);
  if (source.comparePoint(startContainer, startOffset) > 0 || source.comparePoint(endContainer, endOffset) < 0) return range;
  const clipped = range.cloneRange();
  if (source.comparePoint(startContainer, startOffset) < 0) clipped.setStart(pre, 0);
  if (source.comparePoint(endContainer, endOffset) > 0) clipped.setEnd(pre, pre.childNodes.length);
  return clipped;
}

export function markedClipboard(ranges, options = {}) {
  const root = elementOf(ranges[0]?.commonAncestorContainer)?.closest(ROOTS);
  return root && ranges.every(range => root.contains(range.commonAncestorContainer))
    ? captureClipboard(ranges, root, {knownContent: true, ...options}) : null;
}

function blockFor(node) {
  const element = elementOf(node), root = element?.closest(ROOTS);
  if (!root || element.closest(excluded)) return null;
  const block = element.closest('[data-marking-block]') || element.closest(BLOCK) ||
    element.closest(PARAGRAPH) || element.closest(IMAGE_BLOCK);
  return block && root.contains(block) && block !== root ? block : null;
}

function blockKey(block) {
  if (block.dataset.markingKey) return block.dataset.markingKey;
  const route = [];
  for (let node = block; !node.matches(ROOTS); node = node.parentElement) {
    // Reading disclosure controls wrap existing blocks without changing their saved paths.
    if (node.hasAttribute('data-legacy-marking-wrapper')) continue;
    let index = 0;
    for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
      if (sibling.localName === node.localName) index++;
    }
    route.unshift(node.localName + ':' + index);
  }
  return [block.closest(ROOTS).id, ...route].join('/');
}

function blockAt(key, root) {
  if (key.startsWith('page/')) {
    return [...(root || document).querySelectorAll('[data-marking-key]')]
      .find(block => block.dataset.markingKey === key && !block.closest(excluded));
  }
  const [rootId, ...path] = key.split('/');
  let block = document.getElementById(rootId);
  for (const part of path) {
    const [tag, index] = part.split(':');
    if (!block) return null;
    block = [...block.children].filter(child => child.localName === tag)[Number(index)];
  }
  return block?.matches(BLOCK + ',' + PARAGRAPH + ',' + IMAGE_BLOCK) && !block.closest(excluded) ? block : null;
}

function project(block, images) {
  const pieces = [];
  let text = '', pictureIndex = 0;
  function append(node, value, type = 'text') {
    if (!value) return;
    pieces.push({node, type, start: text.length, end: text.length + value.length});
    text += value;
  }
  function visit(node) {
    if (node.nodeType === Node.TEXT_NODE) { append(node, node.data); return; }
    if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded)) return;
    if (images ? isFormula(node) : node.matches(formulaSelector)) {
      const latex = mathSource(node);
      if (latex) { append(node, '$' + latex + '$', 'formula'); return; }
    }
    if (images && node.tagName === 'IMG') {
      if (node.hasAttribute('data-progressive-hidden') || (node.getClientRects().length && getComputedStyle(node).visibility === 'visible'))
        append(node, imageReference(node, pictureIndex++), 'image');
      return;
    }
    for (const child of node.childNodes) visit(child);
    if (node !== block && node.matches(SEPARATOR) && !text.endsWith('\n')) append(node, '\n', 'break');
  }
  visit(block);
  return {pieces, text};
}

function point(piece, offset) {
  if (piece.type === 'text') return [piece.node, offset];
  const position = [...piece.node.parentNode.childNodes].indexOf(piece.node);
  return [piece.node.parentNode, position + Number(piece.type === 'break' || offset > 0)];
}

function offsetAt(pieces, node, offset, end) {
  const boundary = document.createRange();
  boundary.setStart(node, offset);
  boundary.collapse(true);
  for (const piece of pieces) {
    if (piece.node === node && piece.type === 'text') return piece.start + offset;
    if ((piece.type === 'formula' || piece.type === 'image') && piece.node.contains(node)) return end ? piece.end : piece.start;
    if (boundary.comparePoint(...point(piece, 0)) >= 0) return piece.start;
  }
  return pieces.at(-1)?.end ?? 0;
}

export function selectionAnchor(selection = document.getSelection(), projection) {
  if (!selection?.rangeCount || selection.isCollapsed) return null;
  const range = markingRange(selection.getRangeAt(0));
  if (range.collapsed) return null;
  const block = blockFor(range.startContainer);
  if (!block || block !== blockFor(range.endContainer)) return null;
  const legacyKey = blockKey(block);
  const images = projection === IMAGE_KEY + legacyKey || (projection === undefined &&
    [...block.querySelectorAll('img')].some(image => !image.closest(excluded) && range.intersectsNode(image)));
  const key = images ? IMAGE_KEY + legacyKey : legacyKey;
  if (key.length > 768) return null;
  const {pieces, text} = project(block, images);
  const from = offsetAt(pieces, range.startContainer, range.startOffset, false);
  const to = offsetAt(pieces, range.endContainer, range.endOffset, true);
  const exact = text.slice(from, to);
  const size = [...exact].length;
  if (!exact.trim() || size > MAX_QUOTE) return null;
  const before = [...text.slice(0, from)];
  return {range: range.cloneRange(), block: key, text, sourceRoute: block.dataset.markingRoute, anchor: {
    start: before.length, end: before.length + size, exact,
    prefix: before.slice(-48).join(''), suffix: [...text.slice(to)].slice(0, 48).join(''),
  }};
}

// Use the same text projection and Unicode offsets for the blank and its ancestors.
export function automaticContext({range, block, anchor, text}) {
  const root = blockFor(range.startContainer);
  if (!root) return anchor;
  function parent(node) {
    const element = elementOf(node);
    let unit = element.closest('li') || element.closest(PARAGRAPH);
    if (!unit || !root.contains(unit)) return root;
    for (let outer = unit.parentElement?.closest('li'); outer && root.contains(outer);
         outer = outer.parentElement?.closest('li')) unit = outer;
    return unit;
  }
  const start = parent(range.startContainer), end = parent(range.endContainer);
  const outer = document.createRange();
  outer.setStart(start, 0);
  outer.setEnd(end, end.childNodes.length);
  if (end !== root && end.nextElementSibling?.matches('ol,ul')) outer.setEndAfter(end.nextElementSibling);
  const selection = selectionAnchor({rangeCount: 1, isCollapsed: false, getRangeAt: () => outer}, block);
  if (selection && selection.anchor.start <= anchor.start && selection.anchor.end >= anchor.end) return selection.anchor;
  // Very large trees can exceed the quotation limit. Keep a bounded window around the selection.
  const margin = Math.floor((MAX_QUOTE - (anchor.end - anchor.start)) / 2);
  const from = Math.max(0, anchor.start - margin), chars = Array.from(text);
  const to = Math.min(chars.length, anchor.end + margin);
  return {start: from, end: to, exact: chars.slice(from, to).join('')};
}

export function clozeSourceRoute(block, fallback = location.hash) {
  const [, topic, page] = (block || '').replace(/^images\//, '').split('/');
  const subject = location.hash.match(/^#\/subjects\/[^/?]+/)?.[0] || '#';
  if (topic && page && /^(images\/)?page\//.test(block) &&
      (fallback.split('?')[0].endsWith('/topic/' + topic) || location.hash.includes('progressive=1'))) {
    const path = subject + '/topic/' + topic + '?study=1&cloze_page=' + page;
    if (path.length <= 1020) return path;
  }
  return fallback.slice(0, 1020);
}

export async function pageMarkCommands(root, kind, fallbackRoute, marks) {
  const blocks = [...root.querySelectorAll('[data-marking-block]')].filter(block =>
    !block.closest(excluded + ',details:not([open]),[data-progressive-hidden]') && block.getClientRects().length);
  const commands = [];
  let command, length = 0;
  function append(route, fragment) {
    const size = fragment.anchor.end - fragment.anchor.start;
    if (command?.route !== route || command.fragments.length >= 128 || length + 2 + size > MAX_QUOTE) {
      command = {action: 'mark_page', route, kind, fragments: []};
      commands.push(command);
      length = 0;
    }
    length += size + (command.fragments.length ? 2 : 0);
    command.fragments.push(fragment);
  }
  for (const surface of blocks) {
    const images = [...surface.querySelectorAll('img')].some(image => !image.closest(excluded));
    const block = (images ? IMAGE_KEY : '') + blockKey(surface);
    const projection = project(surface, images);
    const {pieces, text} = projection;
    const covered = coveredIntervals(marks, surface, block, () => projection);
    const chars = [...text];
    const digest = await snapshot(text);
    const route = surface.dataset.markingRoute || fallbackRoute;
    function addFragment(start, end) {
      const exact = chars.slice(start, end).join('');
      if (exact.trim()) append(route, {block, snapshot: digest, anchor: {start, end, exact,
        prefix: chars.slice(Math.max(0, start - 48), start).join(''), suffix: chars.slice(end, end + 48).join('')}});
    }
    let nextCovered = 0;
    function add(start, end) {
      while (start < end && covered[nextCovered]?.[0] < end) {
        const [from, to] = covered[nextCovered];
        if (from > start) addFragment(start, from);
        start = Math.max(start, to);
        if (to > end) break;
        nextCovered++;
      }
      if (start < end) addFragment(start, end);
    }
    let start = 0, end = 0;
    for (const piece of pieces) {
      const from = end;
      end += [...text.slice(piece.start, piece.end)].length;
      const element = elementOf(piece.node);
      const closed = element.closest('details:not([open])');
      if (element.closest('[data-progressive-hidden]') || (closed && !closed.querySelector(':scope > summary')?.contains(element))) {
        add(start, from);
        start = end;
        continue;
      }
      if (end - start <= MAX_QUOTE) continue;
      if (piece.type !== 'text') {
        add(start, from);
        start = from;
      }
      while (end - start > MAX_QUOTE) {
        if (piece.type !== 'text') throw new Error('A formula or image reference exceeds the mark size limit.');
        add(start, start + MAX_QUOTE);
        start += MAX_QUOTE;
      }
    }
    add(start, end);
  }
  return commands;
}

export async function snapshot(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

const legacyLocation = ({block, snapshot}) => block + ':' + snapshot;
export const hasLegacyReadingLocation = (item, locations) =>
  (item.fragments ?? [item]).every(fragment => locations.has(legacyLocation(fragment)));

export async function legacyReadingLocations(blocks, items) {
  const keys = new Set(items.flatMap(item => (item.fragments ?? [item]).map(fragment => fragment.block)));
  const locations = new Map();
  for (const block of blocks.filter(Boolean)) {
    const path = blockKey(block);
    if (!path.startsWith('portalContent/')) continue;
    for (const rich of [false, true]) {
      const key = (rich ? IMAGE_KEY : '') + path;
      if (keys.has(key)) {
        const checksum = await snapshot(project(block, rich).text);
        locations.set(legacyLocation({block: key, snapshot: checksum}), block);
      }
    }
  }
  return locations;
}

function locate(text, anchor) {
  const chars = [...text];
  const at = chars.slice(0, anchor.start).join('').length;
  const prefix = start => text.slice(0, start).endsWith(anchor.prefix);
  const suffix = end => text.slice(end).startsWith(anchor.suffix);
  const end = at + anchor.exact.length;
  if (text.slice(at, end) === anchor.exact && prefix(at) && suffix(end)) return at;
  let match = -1;
  for (let start = text.indexOf(anchor.exact); start >= 0; start = text.indexOf(anchor.exact, start + 1)) {
    if (!prefix(start) && !suffix(start)) continue;
    if (match >= 0) return -1;
    match = start;
  }
  return match;
}

export function markedText(item) {
  return item.text ?? item.anchor.exact;
}

export function resolveMarks(items, {root = null, legacy = false, legacyLocations} = {}) {
  const projections = new Map(), resolved = [];
  const projected = (block, rich) => {
    if (!projections.has(block)) projections.set(block, new Map());
    const versions = projections.get(block);
    if (!versions.has(rich)) versions.set(rich, {block, ...project(block, rich)});
    return versions.get(rich);
  };
  const candidates = legacy ? [...root.querySelectorAll('[data-marking-key]')].filter(block => !block.closest(excluded)) : [];
  function resolve(fragment) {
    const rich = fragment.block.startsWith(IMAGE_KEY);
    const key = rich ? fragment.block.slice(IMAGE_KEY.length) : fragment.block;
    const block = legacyLocations?.get(legacyLocation(fragment)) ||
      (legacy && !key.startsWith('page/') ? null : blockAt(key, root));
    if (block) {
      const source = projected(block, rich);
      const start = locate(source.text, fragment.anchor);
      return start < 0 ? null : {source, start};
    }
    if (!legacy || key.startsWith('page/')) return null;
    const matches = [];
    for (const candidate of candidates) {
      const source = projected(candidate, rich), start = locate(source.text, fragment.anchor);
      if (start < 0) continue;
      const {prefix, suffix, exact} = fragment.anchor;
      const matchesContext = (prefix && source.text.slice(0, start).endsWith(prefix))
        || (suffix && source.text.slice(start + exact.length).startsWith(suffix));
      if (!matchesContext && (prefix || suffix || source.text.trim() !== exact.trim())) continue;
      matches.push({source, start});
      if (matches.length > 1) return null;
    }
    return matches[0];
  }
  for (const item of items) {
    const fragments = item.fragments ?? [item];
    const parts = [], ranges = [], formulas = [], images = [];
    for (const [index, fragment] of fragments.entries()) {
      const match = resolve(fragment);
      if (!match) continue;
      const {source: {block, text, pieces}, start} = match;
      const end = start + fragment.anchor.exact.length;
      const relative = [...text.slice(0, start)].length;
      const selected = pieces.filter(piece => piece.start < end && piece.end > start);
      const first = selected[0], last = selected.at(-1);
      if (!first) continue;
      const quote = document.createRange();
      quote.setStart(...point(first, Math.max(0, start - first.start)));
      quote.setEnd(...point(last, Math.min(last.end, end) - last.start));
      parts.push({index, block, key:fragment.block, start:relative, end:relative + fragment.anchor.end - fragment.anchor.start, quote});
      for (const piece of selected) {
        if (piece.type === 'formula') formulas.push(piece.node);
        if (piece.type === 'image') images.push(piece.node);
        if (piece.type !== 'text') continue;
        const range = document.createRange();
        range.setStart(...point(piece, Math.max(0, start - piece.start)));
        range.setEnd(...point(piece, Math.min(piece.end, end) - piece.start));
        ranges.push(range);
      }
    }
    if (parts.length) resolved.push({item, ranges, formulas, images, parts, complete: parts.length === fragments.length});
  }
  return resolved;
}

export function cutsFor(entry, selection) {
  const projections = new Map();
  return entry.parts.flatMap(part => {
    if (!selection.range.intersectsNode(part.block)) return [];
    let anchor = selection.anchor;
    if (part.key !== selection.block) {
      const range = selection.range;
      const rich = part.key.startsWith(IMAGE_KEY);
      if (!projections.has(part.block)) projections.set(part.block, new Map());
      const versions = projections.get(part.block);
      if (!versions.has(rich)) {
        const {pieces, text} = project(part.block, rich);
        const from = offsetAt(pieces, range.startContainer, range.startOffset, false);
        const to = offsetAt(pieces, range.endContainer, range.endOffset, true);
        versions.set(rich, {start: [...text.slice(0, from)].length, end: [...text.slice(0, to)].length});
      }
      anchor = versions.get(rich);
    }
    const start = Math.max(part.start, anchor.start);
    const end = Math.min(part.end, anchor.end);
    return start < end ? [{fragment:part.index, start:start - part.start, end:end - part.start}] : [];
  });
}

function coveredIntervals(entries, block, key, getProjection) {
  const intervals = [];
  let projection;
  for (const entry of entries) for (const part of entry.parts) {
    if (!block.contains(part.block) && !part.block.contains(block)) continue;
    if (part.block === block && part.key === key) {
      intervals.push([part.start, part.end]);
      continue;
    }
    projection ??= getProjection();
    const {pieces, text} = projection;
    const {quote} = part;
    let from = offsetAt(pieces, quote.startContainer, quote.startOffset, false);
    const to = offsetAt(pieces, quote.endContainer, quote.endOffset, true);
    const add = (start, end) => intervals.push([[...text.slice(0, start)].length, [...text.slice(0, end)].length]);
    // A mark saved without images can span their DOM nodes without marking the images themselves.
    for (const piece of pieces) {
      if (piece.type !== 'image' || piece.start < from || piece.end > to || entry.images.includes(piece.node)) continue;
      add(from, piece.start);
      from = piece.end;
    }
    add(from, to);
  }
  return intervals.sort(([left], [right]) => left - right);
}

export function coversSelection(entries, selection) {
  const block = blockFor(selection.range.startContainer);
  if (!block) return false;
  const intervals = coveredIntervals(entries, block, selection.block, () =>
    project(block, selection.block.startsWith(IMAGE_KEY)));
  let end = selection.anchor.start;
  for (const [start, stop] of intervals) {
    if (start > end) return false;
    end = Math.max(end, stop);
    if (end >= selection.anchor.end) return true;
  }
  return false;
}

// The page is the active reading or lesson surface containing the verified mark.
export function markedPageContext(entry) {
  if (!entry?.complete) return '';
  const selected = entry.parts.map(part => part.block);
  const root = selected[0].closest(ROOTS);
  if (!root || !selected.every(block => root.contains(block))) return '';

  const blocks = new Set([...root.querySelectorAll(BLOCK + ',[data-reading-source],h1,.portalPageTitle'), ...selected]
    .filter(block => !block.closest(excluded + ',details:not([open])') && block.getClientRects().length));
  const options = {includeContext: false, pageContext: true};
  let page = '', focus;
  for (const block of [...blocks].sort((a, b) =>
    a === b ? 0 : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)) {
    let parent = block.parentElement;
    while (parent !== root && !blocks.has(parent)) parent = parent.parentElement;
    if (parent !== root) continue;
    const text = captureSelection(wholeContentRange(block), block, options)?.text;
    if (!text) continue;
    if (page) page += '\n\n';
    const part = !focus && entry.parts.find(part => block.contains(part.block));
    if (part) focus = {offset: page.length, block, quote: part.quote};
    page += text;
  }

  const limit = 48000;
  if (page.length <= limit) return page;
  const chars = Array.from(page);
  if (chars.length <= limit) return page;
  const omission = '\n\n[…]\n\n';
  const edge = 4000;
  const middle = limit - 2 * (edge + omission.length);
  let offset = 0;
  if (focus) {
    const prefix = wholeContentRange(focus.block);
    prefix.setEnd(focus.quote.startContainer, focus.quote.startOffset);
    offset = focus.offset + (captureSelection(prefix, focus.block, options)?.text.length ?? 0);
  }
  const position = Array.from(page.slice(0, offset)).length;
  const start = Math.min(Math.max(position - Math.floor(middle / 2), edge), chars.length - edge - middle);
  const end = start + middle, tail = chars.length - edge;
  const slice = (from, to) => chars.slice(from, to).join('');
  return slice(0, edge) + (start > edge ? omission : '') + slice(start, end) +
    (end < tail ? omission : '') + slice(tail, chars.length);
}

export function markedBlocks(entries) {
  const blocks = new Map(entries.flatMap(entry => entry.parts.map(part => [part.key, part.block])));
  return [...blocks].sort(([, left], [, right]) =>
    left === right ? 0 : left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1).map(([key]) => key);
}
