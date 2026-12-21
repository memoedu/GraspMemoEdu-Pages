import {getLanguage} from './i18n.js?v=4742cc4c16d9dda4';

const local = (zh, en) => getLanguage() === 'en' ? en : zh;
export const literatureLibrary = 'literature';
const commonWords = new Set(['a', 'an', 'the', 'of', 'to', 'in', 'is', 'and']);
const skip = 'a, code, pre, kbd, samp, script, style, button, select, input, textarea, math, svg, .katex, mjx-container, [aria-hidden="true"]';

function control(zh, en, action, signal) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'textButton';
  button.textContent = local(zh, en);
  button.addEventListener('click', action, {signal});
  return button;
}

function decorate(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: text => text.parentElement.closest(skip) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const texts = [];
  while (walker.nextNode()) texts.push(walker.currentNode);
  for (const text of texts) {
    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of text.data.matchAll(/\p{Script=Latin}{4,}/gu)) {
      const word = match[0];
      if (commonWords.has(word.toLocaleLowerCase('en'))) continue;
      const letters = [...word];
      const length = letters.length <= 5 ? 2 : Math.ceil(letters.length * 0.45);
      const prefix = letters.slice(0, length).join('');
      const anchor = document.createElement('span');
      anchor.className = 'literatureWordAnchor';
      anchor.textContent = prefix;
      fragment.append(text.data.slice(offset, match.index), anchor);
      offset = match.index + prefix.length;
    }
    if (offset) {
      fragment.append(text.data.slice(offset));
      text.replaceWith(fragment);
    }
  }
}

function sentences(body, selected) {
  const segments = new Intl.Segmenter('en', {granularity: 'sentence'});
  const blocks = [...body.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li')].filter(block =>
    !block.closest('pre, [hidden]') && !block.querySelector('p, li'));
  return blocks.flatMap(block => {
    if (selected && !selected.intersectsNode(block)) return [];
    const trimmed = document.createRange();
    trimmed.selectNodeContents(block);
    if (selected) {
      if (block.contains(selected.startContainer)) trimmed.setStart(selected.startContainer, selected.startOffset);
      if (block.contains(selected.endContainer)) trimmed.setEnd(selected.endContainer, selected.endOffset);
    }
    const text = trimmed.toString();
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let offset = 0;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!trimmed.intersectsNode(node)) continue;
      const first = node === trimmed.startContainer ? trimmed.startOffset : 0;
      const last = node === trimmed.endContainer ? trimmed.endOffset : node.length;
      if (last <= first) continue;
      nodes.push({node, first, offset, end: offset + last - first});
      offset += last - first;
    }
    return [...segments.segment(text)].flatMap(({segment, index}) => {
      if (!segment.trim()) return [];
      const first = nodes.find(node => node.end > index);
      const last = nodes.find(node => node.end >= index + segment.length);
      if (!first || !last) return [];
      const range = document.createRange();
      range.setStart(first.node, first.first + index - first.offset);
      range.setEnd(last.node, last.first + index + segment.length - last.offset);
      return [{text: segment.trim(), range}];
    });
  });
}

function mountNarration({body, controls, status, signal, reveal, preferences, visibleSentence}) {
  const engine = window.speechSynthesis;
  if (!engine || !window.SpeechSynthesisUtterance) {
    status.textContent = local('当前浏览器不支持朗读。', 'Narration is unavailable in this browser.');
    return;
  }
  const voice = document.createElement('select');
  voice.setAttribute('aria-label', local('朗读音色', 'Narration voice'));
  const voiceKey = 'gme-literature-voice';
  let chosenVoice;
  try { chosenVoice = localStorage.getItem(voiceKey); } catch { /* Use the device default. */ }
  function voices() {
    return engine.getVoices().filter(option => option.localService && /^en(?:-|$)/i.test(option.lang));
  }
  function populateVoices() {
    voice.replaceChildren(new Option(local('设备默认音色', 'Device default voice'), ''),
      ...voices().map(option => new Option(option.name, option.voiceURI)));
    if (voices().some(option => option.voiceURI === chosenVoice)) voice.value = chosenVoice;
  }
  populateVoices();
  engine.addEventListener('voiceschanged', populateVoices, {signal});
  voice.addEventListener('change', () => {
    chosenVoice = voice.value;
    try { localStorage.setItem(voiceKey, chosenVoice); } catch { /* Keep the selection for this page. */ }
  }, {signal});

  let spoken, paused = false, sequence = 0;
  function clear() {
    CSS.highlights?.delete('literature-speaking');
    body.querySelector('.literatureSpeaking')?.classList.remove('literatureSpeaking');
    pause.hidden = stop.hidden = true;
    play.disabled = false;
    paused = false;
  }
  function cancel() {
    ++sequence;
    if (spoken) { spoken = null; engine.cancel(); }
    clear();
  }
  const play = control('朗读', 'Read aloud', () => {
    const selection = window.getSelection();
    const range = selection?.rangeCount && !selection.isCollapsed && body.contains(selection.anchorNode) &&
      body.contains(selection.focusNode) ? selection.getRangeAt(0) : null;
    const queue = sentences(body, range);
    if (!queue.length) return;
    let index = range ? 0 : visibleSentence(queue);
    const ticket = ++sequence;
    status.textContent = '';
    play.disabled = true;
    stop.hidden = pause.hidden = false;
    pause.textContent = local('暂停', 'Pause');
    const speak = () => {
      if (ticket !== sequence || signal.aborted) return;
      const item = queue[index++];
      if (!item) { spoken = null; clear(); return; }
      reveal(item.range);
      if (CSS.highlights && window.Highlight) CSS.highlights.set('literature-speaking', new Highlight(item.range));
      else {
        body.querySelector('.literatureSpeaking')?.classList.remove('literatureSpeaking');
        item.range.startContainer.parentElement.closest('p, li, h1, h2, h3, h4, h5, h6')?.classList.add('literatureSpeaking');
      }
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = 'en-US';
      utterance.voice = voices().find(option => option.voiceURI === chosenVoice) || voices()[0] || null;
      utterance.rate = Number(preferences().speed);
      utterance.onend = speak;
      utterance.onerror = () => {
        if (ticket !== sequence) return;
        cancel();
        status.textContent = local('朗读失败，请检查设备语音后重试。', 'Narration failed. Check your device voices and try again.');
      };
      spoken = utterance;
      engine.speak(utterance);
    };
    speak();
  }, signal);
  const pause = control('暂停', 'Pause', () => {
    paused = !paused;
    if (paused) engine.pause();
    else engine.resume();
    pause.textContent = paused ? local('继续', 'Resume') : local('暂停', 'Pause');
  }, signal);
  const stop = control('停止', 'Stop', cancel, signal);
  play.addEventListener('mousedown', event => event.preventDefault(), {signal});
  clear();
  controls.append(play, pause, stop, voice);
  signal.addEventListener('abort', cancel, {once: true});
  window.addEventListener('pagehide', cancel, {signal});
}

export function mountLiteratureReader({view, body, article, signal, restore = true}) {
  const pane = document.createElement('div');
  pane.className = 'literatureViewport';
  pane.tabIndex = 0;
  pane.setAttribute('role', 'region');
  pane.setAttribute('aria-label', local('文学正文', 'Literature text'));
  const tools = document.createElement('div');
  tools.className = 'literatureToolbar';
  const navigation = document.createElement('div');
  navigation.className = 'literatureNavigation';
  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  const counter = document.createElement('output');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '1';
  slider.setAttribute('aria-label', local('页码', 'Page number'));
  let settings, step = 1, page = 0, pages = 1, decorated = false;
  const key = 'gme-literature-position-' + article;
  let fraction = 0;
  try { if (restore) fraction = Math.max(0, Math.min(1, Number(localStorage.getItem(key)) || 0)); }
  catch { /* Open at the start when storage is unavailable. */ }

  const paged = () => settings?.format !== 'scroll' && !!settings;
  const sign = () => settings?.format === 'vertical' ? -1 : 1;
  function sync(store = false) {
    page = Math.min(pages - 1, Math.round(Math.abs(pane.scrollLeft) / step));
    previous.disabled = page === 0;
    next.disabled = page >= pages - 1;
    counter.value = (page + 1) + ' / ' + pages;
    slider.max = String(pages);
    slider.value = String(page + 1);
    if (store && pages > 1) {
      fraction = page / (pages - 1);
      try { localStorage.setItem(key, String(fraction)); } catch { /* Position is kept in memory. */ }
    }
    window.dispatchEvent(new Event('reader-page-change'));
  }
  function go(target, behavior = 'instant') {
    pane.scrollTo({left: sign() * Math.max(0, Math.min(pages - 1, target)) * step, behavior});
    sync();
  }
  function turn(delta) {
    go(page + delta);
    sync(true);
  }
  function reveal(range) {
    const rect = range.getClientRects()[0];
    if (!rect) return;
    if (!paged()) return range.startContainer.parentElement.scrollIntoView({block: 'nearest'});
    const box = pane.getBoundingClientRect();
    if (rect.left >= box.left && rect.right <= box.right) return;
    const distance = sign() * pane.scrollLeft +
      (sign() > 0 ? rect.left - box.left : box.right - rect.right);
    go(Math.floor(Math.max(0, distance) / step));
  }
  function revealElement(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    reveal(range);
  }
  function visibleSentence(queue) {
    const box = pane.getBoundingClientRect();
    const index = queue.findIndex(({range}) => [...range.getClientRects()].some(rect => paged()
      ? rect.right > box.left && rect.left < box.right
      : rect.bottom > 64 && rect.top < window.innerHeight));
    return Math.max(0, index);
  }
  const previous = control('上一页', 'Previous page', () => turn(-1), signal);
  const next = control('下一页', 'Next page', () => turn(1), signal);
  slider.addEventListener('input', () => { go(Number(slider.value) - 1); sync(true); }, {signal});
  navigation.append(previous, slider, counter, next);
  tools.append(navigation);
  const headings = [...body.querySelectorAll('h1, h2, h3, h4, h5, h6')];
  if (headings.length > 1) {
    const chapters = document.createElement('select');
    const label = local('跳到章节', 'Jump to chapter');
    chapters.setAttribute('aria-label', label);
    chapters.append(new Option(label, ''), ...headings.map((heading, index) =>
      new Option(heading.textContent.trim(), String(index))));
    chapters.addEventListener('change', () => {
      if (!chapters.value) return;
      const heading = headings[Number(chapters.value)];
      heading.tabIndex = -1;
      heading.focus({preventScroll: true});
      revealElement(heading);
      sync(true);
      chapters.value = '';
    }, {signal});
    tools.append(chapters);
  }
  mountNarration({body, controls: tools, status, signal, reveal, preferences: () => settings, visibleSentence});
  tools.append(status);
  body.before(tools, pane);
  pane.append(body);

  function layout() {
    if (!settings || signal.aborted || !pane.clientWidth) return;
    navigation.hidden = !paged();
    pane.toggleAttribute('data-paged', paged());
    pane.dataset.format = settings.format;
    if (!paged()) { window.dispatchEvent(new Event('reader-page-change')); return; }
    pane.dataset.spread = settings.spread;
    const gap = parseFloat(getComputedStyle(body).columnGap) || 0;
    const dual = pane.clientWidth >= (settings.spread === 'double' ? 520 : 960) && settings.spread !== 'single';
    body.style.columnCount = settings.format === 'pages' ? String(dual ? 2 : 1) : '';
    step = pane.clientWidth + (settings.format === 'pages' ? gap : 0);
    pages = 1 + Math.ceil(Math.max(0, pane.scrollWidth - pane.clientWidth - 1) / step);
    go(Math.round(fraction * (pages - 1)));
  }
  view.addEventListener('reader-theme-change', event => {
    settings = event.detail;
    if (settings.fastread === 'on' && !decorated) {
      decorate(body);
      decorated = true;
    }
    pane.classList.toggle('literatureFastread', settings.fastread === 'on');
    layout();
  }, {signal});
  pane.addEventListener('literature-reveal', event => {
    layout();
    revealElement(event.target);
    if (paged()) sync(true);
  }, {signal});
  const resize = new ResizeObserver(layout);
  resize.observe(pane);
  resize.observe(body);
  pane.addEventListener('load', layout, {capture: true, signal});
  pane.addEventListener('scrollend', () => { if (paged()) sync(true); }, {signal});
  pane.addEventListener('keydown', event => {
    if (!paged() || event.target !== pane || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const delta = {ArrowLeft: -sign(), ArrowRight: sign(), PageUp: -1, PageDown: 1}[event.key];
    if (!delta) return;
    event.preventDefault();
    turn(delta);
  }, {signal});
  let lastWheel = -Infinity;
  pane.addEventListener('wheel', event => {
    if (!paged() || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY ||
        event.target.closest('pre, table, [data-reading-image-stage]')) return;
    const delta = Math.sign(event.deltaY);
    if (delta < 0 ? page === 0 : page === pages - 1) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel < 200) return;
    lastWheel = event.timeStamp;
    turn(delta);
  }, {signal, passive: false});
  pane.addEventListener('click', event => {
    if (!paged() || event.target.closest('a, button, input, pre, [data-vocab-word]') || !window.getSelection()?.isCollapsed) return;
    const box = pane.getBoundingClientRect();
    const offset = (event.clientX - box.left) / box.width;
    if (offset < 0.08) turn(-sign());
    if (offset > 0.92) turn(sign());
  }, {signal});
  signal.addEventListener('abort', () => resize.disconnect(), {once: true});
}
