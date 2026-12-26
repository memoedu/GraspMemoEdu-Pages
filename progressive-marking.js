import {excluded, resolveMarks} from './content-mark-anchors.js?v=6e74a29d21e5554a';
import {formulaSelector} from './clipper-selection.js?v=6e74a29d21e5554a';

function groupRanges(entries) {
  const ranges = new Map(), media = new Set();
  for (const {ranges: text, images, formulas} of entries) {
    for (const range of text) {
      const node = range.startContainer;
      if (!ranges.has(node)) ranges.set(node, []);
      ranges.get(node).push([range.startOffset, range.endOffset]);
    }
    for (const element of [...images, ...formulas]) media.add(element);
  }
  return {ranges, media};
}

function concealText(node, cuts, clip, emphasis = []) {
  const edges = [...new Set([0, node.length, ...[...cuts, ...emphasis, ...(clip || [])].flat()])].sort((a, b) => a - b);
  const container = document.createDocumentFragment();
  for (let index = 1; index < edges.length; index++) {
    const start = edges[index - 1], end = edges[index];
    const text = document.createTextNode(node.data.slice(start, end));
    if (cuts.some(([left, right]) => left <= start && end <= right) ||
        clip && !clip.some(([left, right]) => left <= start && end <= right)) {
      const wrapper = document.createElement('span');
      wrapper.dataset.progressiveHidden = '';
      wrapper.dataset.progressiveTextHidden = '';
      wrapper.append(text); container.append(wrapper);
    } else if (emphasis.some(([left, right]) => left <= start && end <= right)) {
      const mark = document.createElement('mark');
      mark.className = 'progressiveHighlight';
      mark.append(text); container.append(mark);
    } else container.append(text);
  }
  node.replaceWith(container);
}

const flowBlocks = 'address,article,aside,blockquote,caption,div,dl,dt,dd,figure,figcaption,h1,h2,h3,h4,h5,h6,' +
  'header,footer,li,main,ol,p,pre,section,table,thead,tbody,tfoot,tr,td,th,ul,[data-paragraph]';
const substantive = /[^\s\u200b\ufeff]/u;
const visualContent = 'img,svg,hr,canvas,' + formulaSelector;

// Keep the original DOM text and media in the anchor projection. Only their layout changes.
function compactLayout(root) {
  const extraCuts = new Map();
  function hide(piece) {
    if (!piece) return;
    const {node, start, end} = piece;
    if (node.nodeType === Node.TEXT_NODE) {
      if (!extraCuts.has(node)) extraCuts.set(node, []);
      extraCuts.get(node).push([start, end]);
    } else if (!node.matches('td,th')) node.dataset.progressiveHidden = '';
  }
  function flow(block) {
    const keepBreaks = /^(pre|break-spaces)/.test(getComputedStyle(block).whiteSpace);
    const rows = [];
    let row, ownText = false, nestedList = false;
    function next() { row = {live: false, erased: false, spaces: []}; rows.push(row); }
    function textPart(node, start, end, hidden) {
      if (end <= start) return;
      if (substantive.test(node.data.slice(start, end))) {
        if (hidden) row.erased = true;
        else row.live = ownText = true;
      } else if (!hidden) row.spaces.push({node, start, end});
    }
    function visit(node, hidden = false) {
      if (node.nodeType === Node.TEXT_NODE) {
        let start = 0;
        if (keepBreaks) for (const match of node.data.matchAll(/\r\n|[\r\n]/g)) {
          textPart(node, start, match.index, hidden);
          start = match.index + match[0].length;
          if (!hidden) row.break = {node, start: match.index, end: start};
          next();
        }
        textPart(node, start, node.length, hidden);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE || node.matches(excluded)) return;
      hidden ||= node.hasAttribute('data-progressive-hidden');
      if (node.matches('br')) {
        if (!hidden) row.break = {node};
        next();
      } else if (node.matches(visualContent)) {
        if (hidden) row.erased = true;
        else row.live = ownText = true;
      } else if (node.matches(flowBlocks)) {
        const result = hidden ? {live: false, erased: true} : flow(node);
        next();
        Object.assign(row, result);
        if (!result.live) row.spaces.push({node});
        else if (node.matches('ul,ol')) nestedList = true;
        else ownText = true;
        next();
      } else {
        for (const child of node.childNodes) visit(child, hidden);
      }
    }
    next();
    for (const child of block.childNodes) visit(child);
    for (let start = 0; start < rows.length;) {
      if (rows[start].live) { start++; continue; }
      let end = start;
      while (end < rows.length && !rows[end].live) end++;
      if (rows.slice(start, end).some(line => line.erased)) {
        for (const line of rows.slice(start, end)) { line.spaces.forEach(hide); hide(line.break); }
        if (end === rows.length && start) hide(rows[start - 1].break);
      }
      start = end;
    }
    const live = rows.some(line => line.live), erased = rows.some(line => line.erased);
    if (erased && !live) hide({node: block});
    if (erased && !ownText && nestedList && block.matches('li')) block.dataset.progressiveChildrenOnly = '';
    return {live, erased};
  }
  flow(root);
  for (const [text, cuts] of extraCuts) concealText(text, cuts);
}

function appendQuotedFragments(root, highlight, marks, matched) {
  const quote = document.createElement('blockquote');
  quote.className = 'progressiveQuote';
  const deletes = marks.flatMap(mark => mark.fragments || [mark]);
  for (const [index, fragment] of (highlight.fragments || [highlight]).entries()) {
    if (matched.includes(index)) continue;
    const {anchor} = fragment, chars = [...anchor.exact];
    const intervals = parts => parts.filter(part => part.block === fragment.block && part.snapshot === fragment.snapshot)
      .map(({anchor: cut}) => [Math.max(0, cut.start - anchor.start), Math.min(chars.length, cut.end - anchor.start)])
      .filter(([start, end]) => start < end)
      .map(pair => pair.map(offset => chars.slice(0, offset).join('').length));
    const paragraph = document.createElement('p'), text = document.createTextNode(anchor.exact);
    paragraph.append(text); quote.append(paragraph);
    const cuts = intervals(deletes), emphasis = intervals(highlight.marked_fragments || []);
    if (cuts.length || emphasis.length) concealText(text, cuts, null, emphasis);
  }
  if (quote.childElementCount) root.append(quote);
}

export function resetReadingAppearance(root) {
  for (const quote of root.querySelectorAll('.progressiveQuote')) quote.remove();
  for (const element of root.querySelectorAll('[data-progressive-text-hidden]')) element.replaceWith(...element.childNodes);
  for (const element of root.querySelectorAll('[data-progressive-hidden],[data-progressive-children-only]')) {
    delete element.dataset.progressiveHidden;
    delete element.dataset.progressiveChildrenOnly;
  }
}

export function prepareReadingAppearance({root, marks, highlight, excerpts = highlight ? [highlight] : null, legacyLocations}) {
  const previous = marks.filter(mark => mark.kind === 'delete');
  const resolved = resolveMarks([...previous, ...(excerpts || [])], {root, legacy: true, legacyLocations});
  const deleted = groupRanges(resolved.filter(entry => entry.item.kind === 'delete'));
  if (!excerpts) {
    for (const [text, cuts] of deleted.ranges) concealText(text, cuts);
    for (const element of deleted.media) element.dataset.progressiveHidden = '';
    for (const article of root.querySelectorAll('.progressivePage')) {
      if (article.querySelector('[data-progressive-hidden]')) compactLayout(article);
    }
    return;
  }

  const selected = resolved.filter(entry => entry.item.kind !== 'delete');
  const blocks = new Set(selected.flatMap(entry => entry.parts.map(part => part.block)));
  const clipped = groupRanges(selected);
  for (const article of root.querySelectorAll('.progressivePage')) {
    const visible = [...blocks].some(block => article.contains(block));
    if (!visible) {
      for (const content of article.children) {
        if (!content.matches('.progressivePageHeader')) content.dataset.progressiveHidden = '';
      }
      continue;
    }
    for (const part of article.querySelectorAll('[data-marking-key]')) {
      if (!blocks.has(part)) { part.dataset.progressiveHidden = ''; continue; }
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT, text =>
        text.parentElement.closest(excluded + ',[data-math-source]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      for (const text of texts) concealText(text, deleted.ranges.get(text) || [], clipped.ranges.get(text) || []);
      for (const media of part.querySelectorAll(visualContent)) {
        const retained = [...clipped.media].some(selected => selected.contains(media) || media.contains(selected));
        if (!retained || deleted.media.has(media)) media.dataset.progressiveHidden = '';
      }
    }
    compactLayout(article);
  }
  const quoteTarget = root.querySelector('.progressivePage') || root;
  for (const excerpt of excerpts) {
    const match = selected.find(entry => entry.item === excerpt);
    if (!match?.complete) appendQuotedFragments(quoteTarget, excerpt, previous, match?.parts.map(part => part.index) || []);
  }
  for (const quote of quoteTarget.querySelectorAll(':scope > .progressiveQuote')) {
    if (quote.querySelector('[data-progressive-hidden]')) compactLayout(quote);
  }
}
