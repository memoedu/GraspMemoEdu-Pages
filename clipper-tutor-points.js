import {prepareMathContent, renderPlainMath} from './math-presentation.js?v=f13cf978ea6f0a3a';

const archiveKey = id => 'tutor-points:' + id;

export function mountTutorPoints(layout, {archive, request, live, language, timeout, studyAuthoring, loadImages, pageContext, codeQuote, saveQueued}) {
  const controller = new AbortController();
  const {signal} = controller;
  const doc = layout.ownerDocument;
  const labels = (zh, en) => language() === 'en' ? en : zh;
  const modelLanguage = () => labels('zh', 'en');
  const states = new Map();
  let active, draftId, checks = [], rendered, renderState;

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
  make.type = retry.type = 'button';
  make.className = 'primaryButton';
  retry.className = 'secondaryButton';
  actions.append(make, retry, status);
  sidebar.append(heading, tree, actions);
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
    const snapshot = {imageHashes, chunks, selected: [...selected], saved: [...saved]};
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
          if (state.saved.has(id)) continue;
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
        row.append(child.label, saved);
        if (point.candidate) {
          const {reason, kind} = point.candidate;
          const detail = element('p', kind === 'practice' ? `${labels('练习', 'Practice')} · ${reason}` : reason);
          detail.className = 'clipperTutorSummary';
          renderPlainMath(detail);
          row.append(detail);
        }
        children.append(row);
        return {id: point.id, input: child.input, saved, row, priority: point.candidate?.priority};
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
    layout.classList.toggle('clipperTutorLayout', Boolean(state));
    if (!state) return;
    if (renderState !== state || rendered !== state.chunks) {
      renderState = state;
      rendered = state.chunks;
      drawTree(state);
    }
    let visible = 0;
    for (const {parent, points, group} of checks) {
      for (const {id, input, saved, row, priority} of points) {
        const done = state.saved.has(id);
        input.checked = done || state.selected.has(id);
        input.disabled = done || Boolean(state.busy);
        saved.hidden = !done;
        const choice = filter?.value;
        row.hidden = choice === 'saved' && !done || choice === 'open' && done ||
          choice === 'recommended' && priority !== 'recommended';
      }
      const shown = points.filter(point => !point.row.hidden);
      visible += shown.length;
      group.hidden = !shown.length;
      const count = shown.filter(point => point.input.checked).length;
      parent.checked = count === shown.length;
      parent.indeterminate = count > 0 && count < shown.length;
      parent.disabled = Boolean(state.busy) || shown.every(point => point.input.disabled);
    }
    const count = state.selected.size;
    make.hidden = !state.chunks?.length;
    make.disabled = !count || Boolean(state.busy);
    make.textContent = state.busy === 'cards' ? labels('正在制卡…', 'Making cards…') :
      count ? labels(`制卡（${count}）`, `Make cards (${count})`) : labels('制卡', 'Make cards');
    retry.hidden = Boolean(saveQueued || state.chunks || state.busy);
    status.dataset.state = state.error ? 'error' : state.busy ? 'loading' : state.message ? 'success' : '';
    status.textContent = state.busy === 'extract' ? labels('正在提取记忆点…', 'Extracting memory points…') :
      state.message || (saveQueued && !visible ? labels('没有符合条件的记忆点。', 'No matching memory points.') :
        state.chunks?.length === 0 ? labels('这次提问没有提取到可复习的记忆点。',
          'No reviewable memory points were found in this question.') : '');
  }

  function workflow(operation, input) {
    const limit = operation.startsWith('study-') ? 2 * timeout + 10000 : timeout;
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
        ...(studyAuthoring && subject ? {subject} : {}), ...(state.source.markId ? {mark_id: state.source.markId} : {})});
      state.chunks = studyAuthoring ? groupCandidates(result.candidates) : result.chunks;
      if (studyAuthoring) state.selected = new Set(result.candidates.filter(point => point.priority === 'recommended').map(point => point.id));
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
    if (!state || state.busy || !state.selected.size) return;
    const points = state.chunks.flatMap(chunk => chunk.points.filter(point => state.selected.has(point.id))
      .map(point => ({...point, chunk: chunk.title})));
    const shared = points.every(point => point.candidate);
    const {text: question, title = '', route = ''} = state.source;
    state.busy = 'cards';
    state.error = false;
    state.message = '';
    refresh();
    try {
      const {saved} = saveQueued ? await saveQueued(points.map(point => point.id), signal) :
        await workflow(shared ? 'study-cards' : 'tutor-cards', {
        ...(shared ? {candidates: points.map(point => point.candidate)} : {points}),
        question, title: title.slice(0, 400), route, language: modelLanguage(),
        ...(state.source.markId ? {mark_id: state.source.markId} : {})});
      for (const {point_id, card_id} of saved) {
        state.selected.delete(point_id);
        state.saved.set(point_id, card_id);
      }
      const practices = saved.filter(item => item.kind === 'practice').length;
      state.message = practices ? labels(`已导入 ${saved.length - practices} 张卡片、${practices} 道练习。`,
        `Imported ${saved.length - practices} cards and ${practices} exercises.`) :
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
    const state = {id, source, imageHashes: saved.imageHashes || [], chunks: saved.chunks,
      selected: new Set(saved.selected), saved: new Map(saved.saved)};
    states.set(id, state);
    return state;
  }

  return {
    openQueued(id, chunks, saved) {
      active = open(id, {}, {chunks, saved});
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
