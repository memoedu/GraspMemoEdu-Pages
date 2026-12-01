import {excluded, resolveMarks} from './content-mark-anchors.js?v=c966bb1dd2922669';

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

function concealText(node, cuts, clip) {
  const edges = [...new Set([0, node.length, ...[...cuts, ...(clip || [])].flat()])].sort((a, b) => a - b);
  const container = document.createDocumentFragment();
  for (let index = 1; index < edges.length; index++) {
    const start = edges[index - 1], end = edges[index];
    const text = document.createTextNode(node.data.slice(start, end));
    if (cuts.some(([left, right]) => left <= start && end <= right) ||
        clip && !clip.some(([left, right]) => left <= start && end <= right)) {
      const wrapper = document.createElement('span');
      wrapper.dataset.progressiveHidden = '';
      wrapper.append(text); container.append(wrapper);
    } else container.append(text);
  }
  node.replaceWith(container);
}

export function prepareReadingAppearance({root, marks, highlight, fallback}) {
  const previous = marks.filter(mark => mark.kind === 'delete');
  const resolved = resolveMarks(highlight ? [...previous, highlight] : previous, {root, legacy: true});
  const deleted = groupRanges(resolved.filter(entry => entry.item.kind === 'delete'));
  if (!highlight) {
    for (const [text, cuts] of deleted.ranges) concealText(text, cuts);
    for (const element of deleted.media) element.dataset.progressiveHidden = '';
    return;
  }

  const selected = resolved.find(entry => entry.item.id === highlight.id);
  const blocks = new Set(selected?.parts.map(part => part.block));
  const clipped = groupRanges(selected ? [selected] : []);
  for (const article of root.querySelectorAll('.progressivePage')) {
    const visible = [...blocks].some(block => article.contains(block));
    article.hidden = !visible;
    if (!visible) continue;
    for (const part of article.querySelectorAll('[data-marking-key]')) {
      if (!blocks.has(part)) { part.dataset.progressiveHidden = ''; continue; }
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT, text =>
        text.parentElement.closest(excluded + ',[data-math-source]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
      const texts = [];
      while (walker.nextNode()) texts.push(walker.currentNode);
      for (const text of texts) concealText(text, deleted.ranges.get(text) || [], clipped.ranges.get(text) || []);
      for (const media of part.querySelectorAll('img,[data-math-source]')) {
        if (!clipped.media.has(media) || deleted.media.has(media)) media.dataset.progressiveHidden = '';
      }
    }
  }
  if (!selected?.complete) fallback?.(selected?.parts.map(part => part.index) || []);
}
