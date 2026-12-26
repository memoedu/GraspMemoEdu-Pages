import {prepareMathContent, renderPlainMath} from './math-presentation.js?v=2593fac9a82b3365';

const archiveKey = id => 'tutor-points:' + id;
const modes = ['application', 'memory'];
const cardCount = value => Number.isInteger(value) && value >= 1 && value <= 10 ? value : 3;

export function normalizeSavedCards(saved = []) {
  return new Map(saved.map(entry => {
    const card = Array.isArray(entry) ? {point_id: entry[0], card_id: entry[1]} : entry;
    return [card.point_id + ':' + card.card_id, {...card, card_mode: card.card_mode || 'application'}];
  }));
}

export function remainingCards(state, point, count) {
  const saved = [...state.saved.values()].filter(card => card.point_id === point.id);
  if (!point.candidate) return saved.length ? 0 : 1;
  return Math.max(0, count - saved.filter(card => card.card_mode === state.mode).length);
}

export function mountTutorPoints(layout, {archive, request, live, language, timeout = 600000, studyAuthoring, cardsPerPoint, loadImages, pageContext, codeQuote, saveQueued}) {
  const controller = new AbortController();
  const {signal} = controller;
  const doc = layout.ownerDocument;
  const labels = (zh, en) => language() === 'en' ? en : zh;
  const modelLanguage = () => labels('zh', 'en');
  const states = new Map();
  let active, draftId, checks = [], rendered, renderState;
  let count = cardCount(cardsPerPoint), settingsPending = cardsPerPoint === undefined, settingsError = '', modelTimeout = timeout;
  function loadSettings() {
    settingsPending = true; settingsError = '';
    void request('clipper/settings', {signal}).then(prefs => {
      count = cardCount(prefs.values.studyCardsPerPoint);
      if (prefs.values.contentTimeoutSeconds > 0) modelTimeout = prefs.values.contentTimeoutSeconds * 1000 + 5000;
    }).catch(error => { settingsError = error.message; })
      .finally(() => { settingsPending = false; if (live() && !signal.aborted) refresh(); });
  }
  if (settingsPending) loadSettings();

  const element = (tag, text = '') => {
    const node = doc.createElement(tag);
    node.textContent = text;
    return node;
  };
  const heading = element('h2', labels('记忆组块与原子记忆点', 'Memory chunks and atomic points'));
  const sidebar = element('aside');
  sidebar.className = 'clipperTutorPoints';
  sidebar.setAttribute('aria-label', heading.textContent);
  sidebar.hidden = true;
  const tree = element('ul'), status = element('p'), actions = element('div');
  status.className = 'clipperTutorStatus';
  status.setAttribute('role', 'status');
  actions.className = 'clipperTutorActions';
  const make = element('button'), retry = element('button', labels('重试提取', 'Retry extraction'));
  const retrySettings = element('button', labels('重试加载设置', 'Retry loading settings'));
  make.type = retry.type = retrySettings.type = 'button';
  make.className = 'primaryButton';
  retry.className = 'secondaryButton';
  retrySettings.className = 'secondaryButton'; retrySettings.hidden = true;
  retrySettings.addEventListener('click', () => { loadSettings(); refresh(); });
  actions.append(make, retry, retrySettings, status);
  sidebar.append(heading, tree, actions);
  const modeSelector = element('fieldset'), radios = new Map(), countHint = element('p');
  modeSelector.className = 'clipperTutorModes';
  modeSelector.append(element('legend', labels('制卡类型', 'Card type')));
  const modeName = 'study-card-mode-' + crypto.randomUUID();
  for (const mode of modes) {
    const label = element('label'), radio = element('input');
    radio.type = 'radio'; radio.name = modeName; radio.value = mode;
    label.append(radio, element('span', mode === 'application' ? labels('应用', 'Application') : labels('记忆', 'Memory')));
    radio.addEventListener('change', () => {
      if (!active || active.busy || !radio.checked) return;
      active.selections[active.mode] = active.selected;
      active.mode = mode;
      active.selected = active.selections[mode] || recommended(active);
      active.selections[mode] = active.selected;
      active.message = ''; active.error = false;
      persist(active); refresh();
    });
    radios.set(mode, radio); modeSelector.append(label);
  }
  countHint.className = 'inputHint';
  modeSelector.append(countHint);
  sidebar.insertBefore(modeSelector, tree);
  let filter;
  if (saveQueued) {
    const label = element('label', labels('筛选记忆点', 'Filter memory points'));
    filter = element('select');
    for (const [value, zh, en] of [['', '全部', 'All'], ['open', '未制卡', 'Unsaved'],
      ['saved', '已制卡', 'Saved'], ['recommended', '推荐', 'Recommended']]) {
      const option = element('option', labels(zh, en));
      option.value = value;
      filter.append(option);
    }
    label.append(' ', filter);
    sidebar.insertBefore(label, tree);
    filter.addEventListener('change', refresh);
  }
  layout.append(sidebar);

  function persist(state) {
    if (!archive) return;
    const {id, imageHashes, chunks, selected, saved} = state;
    state.selections[state.mode] = selected;
    const snapshot = {imageHashes, chunks, selected: [...selected], saved: [...saved.values()], mode: state.mode,
      selections: Object.fromEntries(Object.entries(state.selections).map(([mode, selection]) => [mode, [...selection]]))};
    state.write = (state.write || Promise.resolve()).then(async () => {
      const db = await archive();
      try { await db.put('meta', archiveKey(id), snapshot); }
      finally { db.close(); }
    }).catch(() => {});
  }

  function checkbox(text, change) {
    const label = element('label'), input = element('input'), caption = element('span', text);
    label.className = 'clipperCheck';
    input.type = 'checkbox';
    label.append(input, caption);
    renderPlainMath(caption);
    input.addEventListener('change', () => change(input.checked));
    return {label, input};
  }

  const pointsOf = state => (state.chunks || []).flatMap(chunk => chunk.points);
  const recommended = state => new Set(pointsOf(state).filter(point => point.candidate?.priority === 'recommended' &&
    remainingCards(state, point, count)).map(point => point.id));

  async function review(card, button, feedback) {
    button.disabled = true;
    feedback.textContent = '';
    try {
      const practice = card.kind === 'practice';
      const scope = practice ? 'personal-practice' : 'personal';
      const query = new URLSearchParams({scope});
      const inbox = await request('review-papers/inbox?' + query, {signal});
      const matches = item => item.kind === 'single' && item.source?.container === card.card_id;
      const current = inbox.active.find(matches);
      const candidate = current || inbox.items.find(matches);
      if (!candidate) throw new Error(labels('这张卡片当前未到复习时间，或已在其他复习中。', 'This card is not due or is reserved by another review.'));
      const opened = current || await request('review-papers/open?' + query, {
        method: 'POST', signal, body: {request_id: crypto.randomUUID(), candidate_id: candidate.id}});
      if (live() && !signal.aborted) window.location.hash = '#/free-study/reviews/' + encodeURIComponent(opened.id) + (practice ? '?practice=1' : '');
    } catch (error) {
      if (live() && !signal.aborted) feedback.textContent = error.message;
    } finally { button.disabled = false; }
  }

  function drawCards(point, list, state) {
    const cards = [...state.saved.values()].filter(card => card.point_id === point.id);
    const signature = JSON.stringify(cards);
    if (list.dataset.cards === signature) return;
    list.dataset.cards = signature;
    const opened = new Set([...list.querySelectorAll('details[open]')].map(node => node.dataset.cardId));
    list.replaceChildren(...cards.map((card, index) => {
      const row = element('li'), details = element('details'), summary = element('summary');
      details.dataset.cardId = card.card_id; details.open = opened.has(card.card_id);
      const type = card.card_mode === 'memory' ? labels('记忆', 'Memory') : labels('应用', 'Application');
      const title = card.kind === 'practice' ? labels(`练习 ${index + 1}`, `Exercise ${index + 1}`) : labels(`卡片 ${index + 1}`, `Card ${index + 1}`);
      summary.append(element('span', `${title} · ${type}`));
      if (card.front) {
        const preview = element('span', card.front);
        preview.className = 'clipperTutorCardPreview';
        renderPlainMath(preview); summary.append(preview);
      }
      const body = element('div'), jump = element('button', labels('复习这张卡', 'Review this card')), feedback = element('p');
      if (card.front) {
        const front = element('p', card.front);
        front.className = 'clipperTutorCardFront';
        renderPlainMath(front); body.append(front);
      }
      jump.type = 'button'; jump.className = 'textButton';
      feedback.className = 'fieldError'; feedback.setAttribute('role', 'status');
      jump.addEventListener('click', () => void review(card, jump, feedback));
      body.append(jump, feedback); details.append(summary, body); row.append(details);
      return row;
    }));
  }

  function drawTree(state) {
    checks = [];
    tree.replaceChildren();
    for (const chunk of state.chunks || []) {
      const group = element('li'), children = element('ul');
      const summary = element('p', chunk.summary);
      summary.className = 'clipperTutorSummary';
      renderPlainMath(summary);
      const select = (ids, checked) => {
        for (const id of ids) {
          if (!remainingCards(state, pointsOf(state).find(point => point.id === id), count)) continue;
          if (checked) state.selected.add(id);
          else state.selected.delete(id);
        }
        state.message = '';
        state.error = false;
        persist(state);
        refresh();
      };
      const parent = checkbox(chunk.title, checked => select(
        points.filter(point => !point.row.hidden).map(point => point.id), checked));
      parent.label.classList.add('clipperTutorChunk');
      const points = chunk.points.map(point => {
        const row = element('li'), child = checkbox(point.text, checked => select([point.id], checked));
        const saved = element('span', labels('已制卡', 'Card saved'));
        saved.className = 'clipperTutorSaved';
        const cardList = element('ul'); cardList.className = 'clipperTutorCards';
        row.append(child.label, saved);
        if (point.candidate) {
          const {reason, kind, relatedPoints, reuseCards} = point.candidate;
          const detail = element('p', kind === 'practice' ? `${labels('练习', 'Practice')} · ${reason}` : reason);
          detail.className = 'clipperTutorSummary';
          renderPlainMath(detail);
          row.append(detail);
          if (reuseCards && (reuseCards.application || reuseCards.memory)) {
            const reuse = element('p', labels(`可复用：应用 ${reuseCards.application || 0} / 记忆 ${reuseCards.memory || 0}`,
              `Reusable: Application ${reuseCards.application || 0} / Memory ${reuseCards.memory || 0}`));
            reuse.className = 'clipperTutorSummary'; row.append(reuse);
          }
          if (relatedPoints?.length) {
            const related = element('details'), list = element('ul');
            related.className = 'clipperTutorRelated'; related.append(element('summary', labels('相关记忆点', 'Related memory points')), list);
            for (const item of relatedPoints) {
              const relatedPoint = element('li', item.knowledge || item.title);
              renderPlainMath(relatedPoint); list.append(relatedPoint);
            }
            row.append(related);
          }
        }
        row.append(cardList);
        children.append(row);
        return {point, id: point.id, input: child.input, saved, row, cardList, priority: point.candidate?.priority};
      });
      checks.push({parent: parent.input, points, group});
      group.append(parent.label, summary);
      if (state.source.markId && !saveQueued) {
        const quote = element('blockquote', codeQuote ? '' : state.source.text);
        quote.className = 'atomicSourceMark clipperMarkedQuote';
        quote.setAttribute('aria-label', labels('引用原文', 'Quoted source'));
        if (codeQuote) {
          quote.dataset.structuredQuote = '';
          quote.append(...codeQuote.cloneNode(true).childNodes);
          prepareMathContent(quote);
        }
        group.append(quote);
      }
      group.append(children);
      tree.append(group);
    }
  }

  function refresh() {
    const state = active;
    sidebar.hidden = !state;
    layout.classList.toggle('clipperTutorLayout', Boolean(state) && !saveQueued);
    if (!state) return;
    if (renderState !== state || rendered !== state.chunks) {
      renderState = state;
      rendered = state.chunks;
      drawTree(state);
    }
    let visible = 0;
    modeSelector.hidden = !state.chunks?.some(chunk => chunk.points.some(point => point.candidate));
    for (const [mode, radio] of radios) { radio.checked = state.mode === mode; radio.disabled = Boolean(state.busy); }
    countHint.textContent = labels(`每个记忆点 ${count} 张`, `${count} cards per memory point`);
    for (const {parent, points, group} of checks) {
      for (const {id, point, input, saved, row, priority, cardList} of points) {
        const done = !remainingCards(state, point, count);
        if (done) state.selected.delete(id);
        input.checked = done || state.selected.has(id);
        input.disabled = done || Boolean(state.busy);
        const existing = [...state.saved.values()].filter(card => card.point_id === id);
        saved.textContent = point.candidate ? labels(`已制卡 ${existing.length} 张`, `${existing.length} cards saved`) : labels('已制卡', 'Card saved');
        saved.hidden = !existing.length;
        cardList.hidden = !existing.length;
        drawCards(point, cardList, state);
        const choice = filter?.value;
        row.hidden = choice === 'saved' && !existing.length || choice === 'open' && done ||
          choice === 'recommended' && priority !== 'recommended';
      }
      const shown = points.filter(point => !point.row.hidden);
      visible += shown.length;
      group.hidden = !shown.length;
      const checkedCount = shown.filter(point => point.input.checked).length;
      parent.checked = checkedCount === shown.length;
      parent.indeterminate = checkedCount > 0 && checkedCount < shown.length;
      parent.disabled = Boolean(state.busy) || shown.every(point => point.input.disabled);
    }
    const pending = pointsOf(state).filter(point => state.selected.has(point.id))
      .reduce((sum, point) => sum + remainingCards(state, point, count), 0);
    make.hidden = !state.chunks?.length;
    make.disabled = !pending || Boolean(state.busy) || (!modeSelector.hidden && (settingsPending || Boolean(settingsError)));
    make.textContent = state.busy === 'cards' ? labels('正在制卡…', 'Making cards…') :
      pending ? labels(`制卡（${pending}）`, `Make cards (${pending})`) : labels('制卡', 'Make cards');
    retry.hidden = Boolean(saveQueued || state.chunks || state.busy);
    retrySettings.hidden = modeSelector.hidden || settingsPending || !settingsError;
    status.dataset.state = state.error || (!modeSelector.hidden && settingsError) ? 'error' : state.busy ? 'loading' : state.message ? 'success' : '';
    status.textContent = state.busy === 'extract' ? labels('正在提取记忆点…', 'Extracting memory points…') :
      (!modeSelector.hidden && settingsError) || state.message || (saveQueued && !visible ? labels('没有符合条件的记忆点。', 'No matching memory points.') :
        state.chunks?.length === 0 ? labels('这次提问没有提取到可复习的记忆点。',
          'No reviewable memory points were found in this question.') : '');
  }

  function workflow(operation, input, limit = operation.startsWith('study-') ? 2 * modelTimeout + 10000 : modelTimeout) {
    const body = {operation, input, ...(pageContext ? {page_context: pageContext} : {})};
    return request('clipper/workflow', {method: 'POST', body, signal, timeout: limit});
  }

  function groupCandidates(candidates) {
    const chunks = new Map();
    for (const candidate of candidates) {
      const {id, subject, group, groupSummary, knowledge} = candidate;
      const key = `${subject}:${group}`;
      if (!chunks.has(key)) chunks.set(key, {title: group, summary: groupSummary, points: []});
      chunks.get(key).points.push({id, text: knowledge, candidate});
    }
    return [...chunks.values()];
  }

  async function extract(state, initialImages) {
    state.busy = 'extract';
    state.error = false;
    refresh();
    try {
      let images = loadImages ? await loadImages() : initialImages;
      if (!images && state.imageHashes.length) {
        const db = await archive();
        try {
          const files = await db.files(state.id);
          images = state.imageHashes.map(hash => files['assets/' + hash + '.png']);
        } finally { db.close(); }
      }
      const subject = state.source.route?.match(/^#\/subjects\/([^/]+)/)?.[1];
      const result = await workflow(studyAuthoring ? 'study-points' : 'tutor-points', {
        question: state.source.text, images: images || [], language: modelLanguage(),
        ...(state.source.wholeBlock ? {whole_block: true} : {}),
        ...(studyAuthoring && subject ? {subject} : {}), ...(studyAuthoring && state.source.route ? {route: state.source.route} : {}),
        ...(state.source.markId ? {mark_id: state.source.markId} : {})});
      state.chunks = studyAuthoring ? groupCandidates(result.candidates) : result.chunks;
      if (studyAuthoring) {
        if (result.saved) state.saved = normalizeSavedCards(result.saved);
        state.selected = recommended(state);
      }
      state.message = '';
      persist(state);
    } catch (error) {
      state.error = true;
      state.message = error.message;
    } finally {
      state.busy = '';
      if (live() && active === state) refresh();
    }
  }

  retry.addEventListener('click', () => { if (active && !active.busy) void extract(active); });
  make.addEventListener('click', async () => {
    const state = active;
    if (!state || state.busy || !state.selected.size || make.disabled) return;
    const points = state.chunks.flatMap(chunk => chunk.points.filter(point => state.selected.has(point.id))
      .map(point => ({...point, chunk: chunk.title})));
    const shared = points.every(point => point.candidate);
    const options = shared ? {card_mode: state.mode, cards_per_point: count} : {};
    // The backend may need separate batches with independent repair attempts.
    const limit = shared ? 2 * modelTimeout * points.length + 10000 : modelTimeout;
    const {text: question, title = '', route = ''} = state.source;
    state.busy = 'cards';
    state.error = false;
    state.message = '';
    refresh();
    try {
      const {saved} = saveQueued ? await saveQueued(points.map(point => point.id), signal, options, limit) :
        await workflow(shared ? 'study-cards' : 'tutor-cards', {
        ...(shared ? {candidates: points.map(point => point.candidate), ...options} : {points}),
        question, title: title.slice(0, 400), route, language: modelLanguage(),
        ...(state.source.markId ? {mark_id: state.source.markId} : {})}, limit);
      for (const [id, card] of normalizeSavedCards(saved)) state.saved.set(id, card);
      for (const point of points) if (!remainingCards(state, point, count)) state.selected.delete(point.id);
      const practices = saved.filter(item => item.kind === 'practice').length;
      state.message = practices ? labels(`已导入 ${saved.length - practices} 张卡片、${practices} 道练习。`,
        `Imported ${saved.length - practices} cards and ${practices} exercises.`) :
        shared ? labels(`已保存 ${saved.length} 张闪卡。`, `${saved.length} flashcards saved.`) :
          labels(`已保存 ${saved.length} 张闪卡，可在个人复习中查看。`, `${saved.length} flashcards saved to personal review.`);
      persist(state);
    } catch (error) {
      state.error = true;
      state.message = error.message;
    } finally {
      state.busy = '';
      if (live() && active === state) refresh();
    }
  });

  function open(id, source, saved = {}) {
    const mode = modes.includes(saved.mode) ? saved.mode : 'application';
    const state = {id, source, imageHashes: saved.imageHashes || [], chunks: saved.chunks, mode,
      selected: new Set(saved.selected), selections: Object.fromEntries(Object.entries(saved.selections || {})
        .filter(([key]) => modes.includes(key)).map(([key, value]) => [key, new Set(value)])),
      saved: normalizeSavedCards(saved.saved)};
    states.set(id, state);
    return state;
  }

  return {
    openQueued(id, chunks, saved) {
      active = open(id, {}, {chunks, saved});
      refresh();
    },
    updateQueued(saved) {
      if (!active || active.busy) return;
      for (const [key, card] of normalizeSavedCards(saved)) active.saved.set(key, card);
      refresh();
    },
    start(id, source, images) {
      draftId = id;
      active = open(id, source, {imageHashes: images.map(image => image.hash)});
      persist(active);
      void extract(active, images.map(image => image.data));
    },
    async restore(id, source) {
      draftId = id;
      active = states.get(id);
      refresh();
      if (active || !source.tutor) return Boolean(active);
      try {
        const db = await archive();
        try {
          const saved = await db.get('meta', archiveKey(id));
          if (saved && draftId === id && live()) {
            active = open(id, source, saved);
            refresh();
          }
        } finally { db.close(); }
      } catch {} // An unavailable side panel must not prevent the conversation from reopening.
      return Boolean(active);
    },
    dispose: () => controller.abort(),
  };
}
