import {renderBacklinks} from './vendor/document-backlinks.mjs?v=080462606425a442';
import {t} from './i18n.js?v=080462606425a442';
import {prepareMathContent, setOptionContent} from './math-presentation.js?v=080462606425a442';
import {mountInteractiveDemos} from './interactive-demo.js?v=080462606425a442';
import {mountCodeBlocks} from './code-blocks.js?v=080462606425a442';
import {attachSourceAssist} from './code-assistant.js?v=080462606425a442';
import {enhanceSourceTables} from './source-tables.js?v=080462606425a442';

export function referenceHref(target, anchor) {
  if (target.bank_id) {
    const base = [target.subject_id, target.bank_id, target.group_id].map(encodeURIComponent);
    const params = new URLSearchParams({card: '1', question: target.question_id, attempt: target.attempt_id,
      version: target.version, field: target.field, anchor});
    return `#/subjects/${base[0]}/banks/${base[1]}/${base[2]}?${params}`;
  }
  const base = `#/subjects/${encodeURIComponent(target.subject_id)}/topic/${encodeURIComponent(target.topic_id)}`;
  const params = new URLSearchParams();
  if (target.node_id) params.set('node', target.node_id);
  if (target.node_id && target.version) params.set('version', target.version);
  if (target.course_scope) params.set('course_scope', target.course_scope);
  return params.size ? `${base}?${params}` : base;
}

// Bind links to the author's existing words within the already-visible question field.
export function mountFieldReferences(body, references, field) {
  if (!references) return;
  body.dataset.referenceField = field;
  body.tabIndex = -1;
  for (const item of references.outgoing) {
    const link = document.createElement('a');
    link.href = referenceHref(item.target, item.target_anchor);
    link.textContent = item.label;
    link.dataset.targetAnchor = item.target_anchor;
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let text;
    while ((text = walker.nextNode())) {
      if (text.parentElement.closest('a,svg,math,mjx-container,button')) continue;
      const pos = text.data.indexOf(item.label);
      if (pos < 0) continue;
      const match = text.splitText(pos);
      match.splitText(item.label.length);
      match.replaceWith(link);
      break;
    }
    if (!text) {
      const line = document.createElement('p'); line.append(link); body.append(line);
    }
  }
}

export function enhanceTopicContent(root, references, options) {
  enhanceSourceContent(root, options);
  root.dataset.readingSource = '';
  root.classList.add('reading-outline');
  for (const callout of root.querySelectorAll('[data-callout="requirement"]')) {
    for (const paragraph of callout.querySelectorAll(':scope > p')) {
      if (/^Calculator\s*:\s*(?:None)?$/i.test(paragraph.textContent.trim())
          && !paragraph.querySelector('img,svg,math,mjx-container,input,select,textarea')) paragraph.remove();
    }
    const body = callout.cloneNode(true);
    body.querySelector(':scope > strong')?.remove();
    if (!body.textContent.trim() && !body.querySelector('img,svg,math,mjx-container,video,audio,table,input,select,textarea')) callout.remove();
  }
  for (const link of root.querySelectorAll('a.topicReference')) {
    const source = link.closest('[id^="node-"]')?.id.slice(5);
    const ref = references?.outgoing?.find(item => item.source_node_id === source && item.target_rem_id === link.dataset.targetRemId);
    if (ref?.status === 'resolved' && ref.target) {
      link.href = referenceHref(ref.target, ref.target_anchor);
      link.removeAttribute('aria-disabled');
      link.removeAttribute('title');
    } else {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
      link.title = t('reader.referenceUnavailable');
    }
  }
}

const optionCodePreference = 'graspMemoEdu.optionCodeBlocks';
let sessionOptionCode;

export function optionCodeBlocksEnabled() {
  if (sessionOptionCode !== undefined) return sessionOptionCode;
  try { return localStorage.getItem(optionCodePreference) === 'on'; }
  catch { return false; }
}

export function setOptionCodeBlocksEnabled(enabled) {
  try {
    localStorage.setItem(optionCodePreference, enabled ? 'on' : 'off');
    sessionOptionCode = undefined;
  } catch { sessionOptionCode = enabled; }
}

export function renderQuestionOption(root, item, {sourceCode = false, staticReading = false, rich = false} = {}) {
  setOptionContent(root, item, {sourceCode});
  const hasCode = root.querySelector('pre,code');
  if (hasCode || sourceCode) {
    if (optionCodeBlocksEnabled()) {
      if (sourceCode && !hasCode) {
        const code = document.createElement('code');
        code.textContent = root.textContent;
        root.replaceChildren(code);
      }
      for (const code of root.querySelectorAll('code')) {
        if (code.closest('pre,a,svg,math,mjx-container')) continue;
        const pre = document.createElement('pre');
        code.before(pre);
        pre.append(code);
      }
    } else {
      // Keep line breaks and indentation, even when an ancestor is enhanced later.
      for (const pre of root.querySelectorAll('pre')) {
        const code = document.createElement('code');
        code.className = 'optionCodeLines';
        code.textContent = pre.textContent;
        pre.replaceWith(code);
      }
    }
  }
  const hasTable = item?.html && (root.querySelector('table') || /\\n[ \t]*\|/.test(root.textContent));
  if ((rich && item?.html) || hasCode || sourceCode || hasTable) enhanceSourceContent(root, {staticReading});
  return root;
}

// Source headings describe document structure, independently of learning cards.
// Move the original nodes so formatting, list numbering and code text survive.
export function enhanceSourceContent(root, {staticReading = false, whenVisible, signal} = {}) {
  if (root.dataset.sourceEnhanced) return;
  root.dataset.sourceEnhanced = 'true';
  root.classList.add('sourceReading');
  enhanceSourceTables(root, t('reader.sourceTable'));
  if (!staticReading) mountInteractiveDemos(root);
  const book = Boolean(root.querySelector('[data-body-layout="prose"]'));
  root.classList.toggle('sourceBook', book);
  // Block images and their adjacent original captions share one alignment.
  // Inline illustrations stay in their original sentence.
  const imageParagraphs = new Set([...root.querySelectorAll('img')].map(image => image.closest('p')));
  for (const paragraph of imageParagraphs) {
    if (!paragraph || !root.contains(paragraph) || paragraph.closest('figure,figcaption') || paragraph.textContent.trim()
        || paragraph.querySelector('svg,math,mjx-container,code')) continue;
    const figure = document.createElement('figure'); figure.className = 'sourceFigure';
    paragraph.before(figure); figure.append(paragraph);
    const caption = document.createElement('figcaption');
    while (figure.nextElementSibling?.tagName === 'P') {
      const next = figure.nextElementSibling, text = next.textContent.trim();
      if (text.length > 300 || !/^(?:[（(][a-zA-Z\d][)）]$|(?:图|表|Figure|Fig\.)\s*[A-Z\d]+(?:[.．-]\d+)*(?:\s|[:：]|$))/u.test(text)) break;
      // Move separators with the caption so the original text-node sequence
      // remains byte-for-byte identical after enhancement.
      while (figure.nextSibling && figure.nextSibling !== next) caption.append(figure.nextSibling);
      caption.append(next);
    }
    if (caption.childNodes.length) figure.append(caption);
  }
  if (book) {
    // PDF geometry, not caption guesses, decides which original figures share a row.
    const owners = [...root.querySelectorAll('[data-figure-group]')].map(node => ({
      node: node.closest('.outlineNode') || node, key: node.dataset.figureGroup,
    }));
    for (let index = 0; index < owners.length;) {
      const first = owners[index++], group = [first.node];
      while (index < owners.length && owners[index].key === first.key
          && group.at(-1).nextElementSibling === owners[index].node) group.push(owners[index++].node);
      if (group.length < 2) continue;
      const row = document.createElement('div'); row.className = 'sourceFigureRow';
      row.style.setProperty('--source-figure-count', String(group.length));
      group[0].before(row);
      for (const item of group) row.append(item);
      for (const caption of group.at(-1).querySelectorAll('figcaption p')) {
        if (/^(?:图|表|Figure|Fig\.)\s*[A-Z\d]/u.test(caption.textContent.trim())) caption.classList.add('sourceGroupCaption');
      }
    }
  }
  if (root.querySelector('h1,h2,h3,h4,h5,h6') && !root.querySelector('[id^="node-"]')) {
    const containers = [root, ...root.querySelectorAll('div,section,article')].reverse();
    for (const container of containers) {
      if (!Array.from(container.children).some(child => /^H[1-6]$/.test(child.tagName))) continue;
      const nodes = Array.from(container.childNodes), stack = [];
      for (const child of nodes) {
        if (/^H[1-6]$/.test(child.nodeName)) {
          const level = Number(child.nodeName[1]);
          while (stack.length && stack.at(-1).level >= level) stack.pop();
          const section = document.createElement('details');
          section.className = 'sourceOutlineSection'; section.open = true;
          const summary = document.createElement('summary');
          const heading = document.createElement(`h${Math.min(3 + stack.length, 6)}`);
          for (const attr of child.attributes) heading.setAttribute(attr.name, attr.value);
          heading.classList.add('sourceSectionTitle');
          heading.dataset.sourceHeadingLevel = String(level);
          heading.append(...child.childNodes); summary.append(heading);
          const body = document.createElement('div'); body.className = 'sourceSectionBody';
          section.append(summary, body);
          if (stack.length) stack.at(-1).body.append(section);
          else container.insertBefore(section, child);
          child.remove(); stack.push({level, body});
        } else if (stack.length) stack.at(-1).body.append(child);
      }
    }
  }
  for (const diagram of root.querySelectorAll('.sourceDiagram > svg')) {
    const frame = diagram.parentElement;
    if (staticReading || frame.closest('button,label,a')) continue;
    const toggle = document.createElement('button');
    toggle.className = 'diagramScale';
    toggle.type = 'button';
    toggle.dataset.contentActions = '';
    toggle.textContent = t('reader.enlargeDiagram');
    toggle.setAttribute('aria-expanded', 'false');
    const viewport = document.createElement('div');
    viewport.className = 'diagramViewport';
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', diagram.getAttribute('aria-label') || t('reader.enlargeDiagram'));
    diagram.before(toggle, viewport);
    viewport.append(diagram);
    toggle.addEventListener('click', () => {
      const enlarged = viewport.classList.toggle('enlarged');
      toggle.textContent = t(enlarged ? 'reader.fitDiagram' : 'reader.enlargeDiagram');
      toggle.setAttribute('aria-expanded', String(enlarged));
      viewport.scrollLeft = 0;
    }, {signal});
  }
  mountCodeBlocks(root, {staticReading, whenVisible, signal});
  if (root.querySelector('pre[data-source-program]')) {
    void import('./code-lesson-trace.js?v=080462606425a442').then(({mountLessonTraces}) => {
      if (!signal?.aborted) mountLessonTraces(root, signal);
    }).catch(() => {});
  }
  attachSourceAssist(root);
  // The reading library assigns these sources on demand and handles its own retries.
  for (const image of root.querySelectorAll('img:not([data-reading-image], [data-reading-diagram-image])')) {
    image.decoding = 'async';
    let notice;
    function failed() {
      if (image.naturalWidth || notice) return;
      notice = document.createElement('span');
      notice.className = 'sourceImageError';
      notice.dataset.contentActions = '';
      notice.setAttribute('role', 'status');
      notice.textContent = image.alt ? t('reader.imageFailedAlt', {alt: image.alt}) : t('reader.imageFailed');
      image.after(notice);
    }
    image.addEventListener('error', failed, {signal});
    image.addEventListener('load', () => {
      notice?.remove();
      notice = null;
    }, {signal});
    // A completed request can have failed before enhancement attached its listeners.
    if (image.complete && image.currentSrc && !image.naturalWidth) failed();
  }
  prepareMathContent(root);
}

export function mountTopicBacklinks(root, references) {
  root.querySelector(':scope > .topicBacklinks')?.remove();
  root.classList.toggle('reading-outline', Boolean(references));
  if (!references?.backlinks?.length) {
    delete root.dataset.documentTitleSource;
    return;
  }
  root.dataset.documentTitleSource = root.id;
  const sidebar = document.createElement('aside');
  sidebar.className = 'topicBacklinks sidebar right';
  root.append(sidebar);
  const documents = {[root.id]: {links: []}};
  for (const entry of references.backlinks || []) {
    const id = `${entry.topic_id}:${entry.node_id}`;
    documents[root.id].links.push(id);
    documents[id] = {title: entry.title, href: referenceHref(entry)};
  }
  // Keep the Blog renderer unchanged while adapting its page lookup to a SPA.
  renderBacklinks({
    querySelector: selector => selector === '.reading-outline' ? root : sidebar,
    createElement: tag => document.createElement(tag),
    getElementById: id => id === root.id ? root : null,
    defaultView: {location: {hash: ''}},
  }, {documents});
  sidebar.querySelector('h3').textContent = t('reader.backlinks');
}

export function focusContentNode(root, nodeId) {
  const target = [...root.querySelectorAll('[id]')].find(node => node.id === `node-${nodeId}`);
  if (!target) return false;
  focusContentTarget(root, target);
  return true;
}

export function focusContentTarget(root, target) {
  const answerSide = target.closest('.answerSide[hidden]');
  if (answerSide) root.querySelector(`[aria-controls="${answerSide.id}"]`)?.click();
  target.tabIndex = -1;
  target.focus({preventScroll: true});
  target.scrollIntoView({block: 'center'});
}
