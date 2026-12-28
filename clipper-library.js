import {prepareAudioPlayback} from './audio-playback.js?v=b8d90bf55f8076be';
import {selfAssessmentChoices, showAnswerButton} from './self-assessment.js?v=b8d90bf55f8076be';
import {clipText as tx} from './clipper.js?v=b8d90bf55f8076be';
import {appendReviewQueueIcon} from './learning-ui.js?v=b8d90bf55f8076be';

const shared = new URL('./vendor/knowledge-clipper/', import.meta.url);
let renderer;

function familiarity(level) {
  if (level === 0) return tx('未学习', 'Untracked');
  if (level === 98) return tx('已忽略', 'Ignored');
  if (level === 99) return tx('已熟知', 'Well known');
  return tx(`熟练度 ${level}/5`, `Familiarity ${level}/5`);
}

export function createClipMaterialRenderer(request, onError) {
  const controller = new AbortController();
  const {signal} = controller;

  function render(item, side, className = 'clipperText') {
    const value = item[side] || '';
    const block = document.createElement('div');
    block.className = className;
    block.textContent = value;
    async function display() {
      if (signal.aborted || !block.isConnected) return;
      const [{renderMaterial}, {blobFrom}] = await Promise.all([
        renderer ||= import(new URL('chat/material.js', shared)), import(new URL('storage.js', shared)),
      ]);
      const attachments = (item.media || []).filter(media => media.side === side);
      const files = await Promise.all(attachments.map(async media => {
        const query = new URLSearchParams({item: item.id, digest: media.hash});
        const bytes = await request('clipper/media?' + query, {signal});
        return {...media, blob: blobFrom(bytes.data, bytes.mime)};
      }));
      if (signal.aborted || !block.isConnected) return;
      const playable = await Promise.all(files.map(async file => {
        if (file.mime !== 'audio/mpeg') return file;
        const {blob} = await prepareAudioPlayback(file.blob);
        return {...file, blob};
      }));
      if (signal.aborted || !block.isConnected) return;
      const urls = new Map(playable.map(file => [file.hash, URL.createObjectURL(file.blob)]));
      let dispose;
      signal.addEventListener('abort', () => {
        dispose?.();
        for (const url of urls.values()) URL.revokeObjectURL(url);
      }, {once: true});
      const shadow = block.attachShadow({mode: 'open'});
      const style = document.createElement('link');
      style.rel = 'stylesheet'; style.href = new URL('material.css', shared);
      const content = document.createElement('div');
      const emphasis = document.createElement('style');
      emphasis.textContent = `
        .clipperMaterial [data-streamdown=strong] { font-weight: 700; }
        :host(.studyDeckFront) [data-streamdown=strong] {
          color: var(--accent, #235ba5);
          background-color: color-mix(in srgb, var(--accent, #235ba5) 12%, transparent);
          border-radius: .12em;
        }`;
      shadow.append(style, emphasis, content);
      dispose = renderMaterial(content, value, digest => urls.get(digest) || '');
      for (const file of files.filter(file => !value.includes('asset:' + file.hash))) {
        const audio = file.mime.startsWith('audio/');
        const element = document.createElement(audio ? 'audio' : 'img');
        element.src = urls.get(file.hash);
        if (audio) { element.controls = true; element.preload = 'metadata'; }
        else { element.alt = tx('剪藏图片', 'Clipped image'); element.style.maxWidth = '100%'; }
        shadow.append(element);
      }
    }
    function load() { void display().catch(error => { if (!signal.aborted) onError(error); }); }
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        signal.removeEventListener('abort', disconnect);
        load();
      });
      const disconnect = () => observer.disconnect();
      signal.addEventListener('abort', disconnect, {once: true});
      observer.observe(block);
    } else requestAnimationFrame(load);
    return block;
  }

  function face(item, side) {
    const body = document.createElement('div');
    body.className = 'personalFace';
    if (side === 'front' && item.path?.length) {
      const path = document.createElement('div');
      path.className = 'deckPath';
      path.textContent = item.path.join('  ›  ');
      body.append(path);
    }
    body.append(render(item, side, side === 'front' && item.path?.length ? 'clipperText studyDeckFront' : 'clipperText'));
    if (side === 'back') {
      for (const [key, type, label] of [['mnemonic', 'hint', tx('注记', 'Memory aid')], ['note', 'note', tx('注释', 'Notes')]]) {
        if (!item[key]?.trim()) continue;
        const box = document.createElement('aside');
        box.className = 'callout deckCallout';
        box.dataset.callout = type;
        const title = document.createElement('strong');
        title.className = 'callout-title';
        title.textContent = label;
        box.append(title, render(item, key, 'clipperText callout-content'));
        body.append(box);
      }
    }
    return body;
  }
  return {render, face, stop: () => controller.abort()};
}

export function mountClipperLibrary({root, kind, request, node, control, link, loading, isCurrent}) {
  const active = () => isCurrent() && root.isConnected;
  const browsingCards = kind === 'card';
  const status = node('p', 'fieldError');
  status.setAttribute('role', 'status');
  const rows = node('div', 'clipperLibraryBody'), pager = node('div', 'clipperButtons');
  const media = createClipMaterialRenderer(request, error => { if (active()) status.textContent = error.message; });
  const days = new Map(), groups = new Map(), seen = new Set();
  let labels;

  function browse(item, container = null) {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    const key = browsingCards ? item.type_id : kind;
    if (!container && !groups.has(key)) {
      const group = node('section', 'clipperLibraryGroup');
      if (browsingCards) group.append(node('h2', 'trainingSectionTitle', labels.get(key) || key));
      groups.set(key, group); rows.append(group);
    }
    const dayKey = key + ':' + item.day;
    if (!container && !days.has(dayKey)) {
      const day = node('section', 'clipperLibraryDay');
      day.append(node(browsingCards ? 'h3' : 'h2', 'trainingSectionTitle', item.day));
      days.set(dayKey, day); groups.get(key).append(day);
    }
    const entry = node(browsingCards ? 'details' : 'article', 'clipperLibraryItem');
    const front = media.render(item, 'front');
    if (browsingCards) {
      const summary = node('summary');
      summary.append(front);
      if (item.lute_status !== undefined) {
        summary.append(node('small', 'fieldHint', familiarity(item.lute_status)));
      }
      entry.append(summary);
    } else entry.append(front);
    if (item.source.route) entry.append(link(item.source.title || tx('查看来源', 'Open source'), item.source.route));
    if (browsingCards) entry.append(media.face(item, 'back'));
    (container || days.get(dayKey)).append(entry);
  }

  if (!browsingCards) {
    const download = node('div', 'clipperButtons clipperExport');
    for (const [period, label] of [['today', tx('导出今天', 'Export today')], ['all', tx('导出全部', 'Export all')]]) {
      const button = control(label, 'textButton', async () => {
        button.disabled = true;
        try {
          const {markdown, count, zip} = await request('clipper/excerpts?period=' + period);
          if (!active()) return;
          if (!count) {
            status.textContent = tx('这个范围没有摘录。', 'No excerpts in this range.');
            return;
          }
          const blob = zip ? (await import(new URL('storage.js', shared))).blobFrom(zip, 'application/zip') :
            new Blob([markdown], {type: 'text/markdown;charset=utf-8'});
          if (!active()) return;
          const url = URL.createObjectURL(blob), anchor = node('a');
          anchor.href = url;
          anchor.download = (period === 'today' ? '零碎知识简藏-今日摘录' : '零碎知识简藏-全部摘录') + (zip ? '.zip' : '.md');
          document.body.append(anchor); anchor.click(); anchor.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          status.textContent = '';
        } catch (error) {
          if (active()) status.textContent = error.message;
        } finally { button.disabled = false; }
      });
      download.append(button);
    }
    root.append(download);
  }
  root.append(status, rows, pager);

  const branches = new Map();
  function addDeck({path, count}) {
    let parent = rows;
    path.forEach((part, index) => {
      const key = JSON.stringify(path.slice(0, index + 1));
      if (!branches.has(key)) {
        const branch = node('details', 'personalDeck');
        branch.append(node('summary', '', part));
        parent.append(branch);
        branches.set(key, branch);
      }
      parent = branches.get(key);
    });
    const cards = node('div', 'personalDeckCards'), more = node('div');
    parent.querySelector('summary').append(node('small', 'stepCounter', ' · ' + count));
    parent.append(cards, more);
    parent.addEventListener('toggle', function expand() {
      if (!parent.open) return;
      parent.removeEventListener('toggle', expand);
      void load(0, path, cards, more);
    });
  }

  async function load(offset, path = [], container = null, buttons = pager) {
    buttons.replaceChildren(loading());
    status.textContent = '';
    try {
      const parameters = new URLSearchParams({kind, offset, compact: true});
      if (browsingCards) parameters.set('outline', 'true');
      path.forEach(part => parameters.append('deck', part));
      const [{items, next, decks = []}] = await Promise.all([
        request('clipper/items?' + parameters),
        browsingCards && !labels ? request('clipper/types').then(({types}) => {
          labels = new Map(types.map(type => [type.id, type.label]));
        }) : null,
      ]);
      if (!active()) return;
      buttons.replaceChildren();
      decks.forEach(addDeck);
      items.forEach(item => browse(item, container));
      if (!items.length && !offset && !decks.length) (container || rows).replaceChildren(node('p', 'portalEmpty', tx('这里还没有内容。', 'There are no clips here yet.')));
      if (next !== null) buttons.append(control(tx('加载更多', 'Load more'), 'secondaryButton', () => void load(next, path, container, buttons)));
    } catch (error) {
      if (!active()) return;
      status.textContent = error.message;
      buttons.replaceChildren(control(tx('重试', 'Retry'), 'secondaryButton', () => void load(offset, path, container, buttons)));
    }
  }

  void load(0);
  return media.stop;
}

export function mountStudyDeck({root, deck, request, node, link, isCurrent}) {
  let material, player, retryTimer, stopped = false, loading = false;
  const active = () => !stopped && isCurrent();
  const panel = node('section', 'studyDeck');
  const status = node('p', 'fieldError');
  status.setAttribute('role', 'alert');
  root.replaceChildren(link(tx('返回复习', 'Back to review'), '#/free-study/reviews', 'textButton'), panel, status);
  const url = 'free-study/decks?deck=' + encodeURIComponent(deck);
  function clear() {
    clearTimeout(retryTimer);
    if (player) {
      player.onerror = null;
      player.pause();
      URL.revokeObjectURL(player.src);
      player = null;
    }
    material?.stop();
  }
  function error(failure) {
    if (!active()) return;
    status.replaceChildren(document.createTextNode(failure.message + ' '),
      link(tx('刷新进度', 'Reload progress'), location.href, 'textButton'));
    status.lastChild.onclick = event => { event.preventDefault(); void load(); };
  }
  function action(label, run, style = 'secondaryButton') {
    const button = node('button', style, label);
    button.type = 'button';
    button.onclick = run;
    return button;
  }

  function outline(points, current) {
    const tree = node('details', 'deckTree historyBranch');
    tree.open = !matchMedia('(max-width: 760px)').matches;
    const selected = points.find(p => p.id === current);
    const items = node('div', 'historyItems');
    tree.append(node('summary', 'historyOverview', tx('学习大纲', 'Outline')), items);
    const groups = new Map();
    for (const point of points) {
      let parent = items;
      for (let i = 0; i < point.path.length - 1; i++) {
        const key = JSON.stringify(point.path.slice(0, i + 1));
        if (!groups.has(key)) {
          const group = node('section', 'historyGroup');
          const branch = node('details', 'historyBranch');
          const summary = node('summary');
          const heading = node('div', 'historyGroupHeader');
          heading.append(node('span', 'moduleName', point.path[i]));
          summary.append(heading);
          const children = node('div', 'historyItems');
          branch.append(summary, children);
          group.append(branch);
          parent.append(group);
          groups.set(key, {branch, children});
        }
        const {branch, children} = groups.get(key);
        if (!selected || point.id === current) branch.open = true;
        parent = children;
      }
      const button = action(point.path.at(-1), () => load(null, point.id), 'historyItem deckPoint');
      button.dataset.point = point.id;
      const reading = point.id === current;
      if (reading) button.setAttribute('aria-current', 'step');
      if (reading || point.status !== 'new') {
        const pending = point.in_queue ?? point.status === 'due';
        appendReviewQueueIcon(button, {current: reading, inQueue: pending, completed: !pending});
      }
      parent.append(button);
    }
    return tree;
  }

  function callout(type, title, text) {
    const box = node('aside', 'callout deckCallout');
    box.dataset.callout = type;
    box.append(node('strong', 'callout-title', title), node('div', 'callout-content', text));
    return box;
  }

  async function load(grade, practice, variant = 0) {
    if (loading) return;
    loading = true;
    status.replaceChildren();
    try {
      const suffix = practice ? '&' + new URLSearchParams({point: practice, variant}) : '';
      const state = grade ? await request('free-study/decks', {method: 'POST', body: grade}) : await request(url + suffix);
      if (!active()) return;
      clear();
      const {card, title, learned, total, due, pending_reviews = due, version, next_due} = state;
      const heading = node('header', 'studyDeckHeading');
      const progress = node('progress');
      progress.max = total; progress.value = learned;
      progress.setAttribute('aria-label', tx('初学进度', 'Learning progress'));
      const unit = state.structured ? tx(' 个记忆点', ' memory points') : '';
      heading.append(node('h1', 'portalPageTitle', title),
        node('span', 'stepCounter', learned + ' / ' + total + unit), progress);
      const main = node('div', 'deckMain');
      main.append(heading);
      panel.classList.toggle('withOutline', Boolean(state.outline));
      panel.replaceChildren(main);
      if (state.outline) {
        panel.prepend(outline(state.outline, card?.point));
        const activePoint = state.outline.find(p => p.id === card?.point);
        if (activePoint) main.append(node('p', 'deckPath', activePoint.path.join('  ›  ')));
      }
      if (practice) {
        main.append(action(tx('返回学习队列', 'Return to queue'), () => load(), 'textButton'),
          node('small', 'stepCounter', tx(' 自由练习 · 不计入进度', ' Practice · progress unchanged')));
      }
      if (!card) {
        const waiting = pending_reviews > 0;
        main.append(node('h2', 'trainingSectionTitle', waiting
          ? tx('本轮待复习 ', 'Reviews remaining: ') + pending_reviews : tx('本轮已完成', 'Session complete')),
          node('p', 'inputHint', tx('下次复习时间 ', 'Next review ') + new Date(next_due).toLocaleString()));
        if (waiting) {
          retryTimer = setTimeout(() => { if (active()) void load(); }, Math.max(1000, state.retry_after * 1000));
        }
        return;
      }
      const {blobFrom} = await import(new URL('storage.js', shared));
      const recording = await prepareAudioPlayback(blobFrom(card.audio, 'audio/mpeg'));
      if (!active()) return;
      material = createClipMaterialRenderer(request, error);
      const body = node('article', 'studyDeckCard');
      const controls = node('div', 'selfAssessment');
      const front = material.render(card, 'front', 'clipperText studyDeckFront');
      body.append(front, controls);
      main.append(body);
      function reveal() {
        player = node('audio');
        player.controls = true;
        player.setAttribute('aria-label', tx('示范朗读', 'Model reading'));
        const duration = node('span', 'deckDuration');
        const audio = player;
        const showDuration = () => {
          const seconds = recording.duration ?? audio.duration;
          duration.textContent = Number.isFinite(seconds) && seconds > 0
            ? tx('时长 ', 'Duration ') + (seconds < .1 ? '<0.1' : seconds.toFixed(1)) + tx(' 秒', ' s')
            : tx('正在读取时长…', 'Reading duration…');
        };
        audio.ondurationchange = audio.onloadedmetadata = showDuration;
        showDuration();
        audio.preload = 'auto';
        audio.onerror = () => {
          if (!recording.duration) duration.textContent = tx('无法读取时长', 'Duration unavailable');
          error(new Error(tx('录音无法播放。', 'Audio playback failed.')));
        };
        audio.src = URL.createObjectURL(recording.blob);
        const [answer, ...legacyNotes] = card.back.split('\n\n');
        controls.replaceChildren();
        if (card.group) controls.append(node('small', 'stepCounter', card.group));
        controls.append(material.render({...card, back: answer}, 'back'), audio, duration);
        if (card.mnemonic) controls.append(callout('hint', tx('助记信息', 'Memory aid'), card.mnemonic));
        const note = card.note || legacyNotes.join('\n\n');
        if (note) controls.append(callout('note', tx('注释', 'Notes'), note));
        if (practice) {
          controls.append(action(tx('下一种设问', 'Next prompt'),
            () => load(null, practice, (variant + 1) % state.variants), 'secondaryButton nextVariant'));
        } else {
          controls.append(selfAssessmentChoices({}, {
            onRate: rating => load({deck, version, card: card.id, revision: card.revision, rating}),
          }));
        }
        void player.play().catch(() => {}); // Native controls remain available when autoplay is blocked.
      }
      if (pending_reviews) heading.append(node('small', 'stepCounter', tx('待复习 ', 'Pending reviews ') + pending_reviews));
      controls.append(showAnswerButton(reveal));
    } catch (failure) { error(failure); }
    finally { loading = false; }
  }
  void load();
  return () => { stopped = true; clear(); };
}
