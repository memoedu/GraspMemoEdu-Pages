import {getLanguage} from './i18n.js?v=415a09405aa81cce';
import {readingHref, readingHome} from './reading-workbench.js?v=415a09405aa81cce';
import {mountTutorPoints} from './clipper-tutor-points.js?v=415a09405aa81cce';
import {markedText} from './content-mark-anchors.js?v=415a09405aa81cce';
import {renderPlainMath} from './math-presentation.js?v=415a09405aa81cce';

const endpoint = 'clipper/flashcard-queue';
const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const url = params => readingHref({cards: '1', ...params});
const states = {
  legacy: ['旧标记 · 待提取', 'Existing mark · needs extraction'],
  images: ['等待原文图片', 'Waiting for source images'],
  pending: ['等待提取', 'Waiting to extract'],
  running: ['正在提取记忆点', 'Extracting memory points'],
  ready: ['记忆点已就绪', 'Memory points ready'],
  failed: ['提取失败', 'Extraction failed'],
};
const stateLabel = key => tx(...states[key]);

export function mountFlashcardQueue({root, params, libraryEnabled, openDialogue, request, node, link, control, isCurrent, registerStop}) {
  const controller = new AbortController();
  const {signal} = controller;
  const live = () => isCurrent() && !signal.aborted;
  const mark = params.get('card'), dialogue = params.get('dialogue');
  let timer, points, listRequest = 0;
  registerStop(() => {
    controller.abort();
    clearTimeout(timer);
    points?.dispose();
  });

  const heading = node('h1', 'portalPageTitle', tx('制卡队列', 'Flashcard queue'));
  document.title = heading.textContent + ' | GraspMemoEdu';
  const main = node('section', 'flashcardQueue readingQueueDirectory');
  const header = node('header', 'readingQueueHeader');
  const actions = node('div', 'readingQueueActions');
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const content = node('div', 'flashcardQueueContent');
  header.append(link(mark || dialogue ? tx('返回制卡队列', 'Back to flashcard queue') : tx('返回阅读', 'Back to reading'),
    mark || dialogue ? url() : readingHome, 'textButton'), heading, actions);
  main.append(header, status, content);
  root.replaceChildren(main);
  const showError = error => { if (live()) status.textContent = error.message; };
  const post = (body, options) => request(endpoint, {method: 'POST', body, signal, ...options});

  function manualForm(getSource = () => null) {
    let cardId = crypto.randomUUID();
    const form = node('form', 'flashcardManualForm');
    const title = node('h2', 'trainingSectionTitle', tx('手动制卡', 'Make a card manually'));
    const field = (zh, en) => {
      const label = node('label', '', tx(zh, en)), input = node('textarea');
      input.required = true;
      input.maxLength = 18000;
      input.rows = 4;
      label.append(input);
      form.append(label);
      return input;
    };
    form.append(title);
    const front = field('正面', 'Front'), back = field('背面', 'Back');
    const buttons = node('div', 'readingQueueActions');
    const save = node('button', 'primaryButton', tx('保存卡片', 'Save card'));
    save.type = 'submit';
    const cancel = control(tx('取消', 'Cancel'), 'secondaryButton', () => { form.hidden = true; });
    const feedback = node('p', 'inputHint');
    feedback.setAttribute('role', 'status');
    buttons.append(save, cancel);
    form.append(buttons, feedback);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (save.disabled) return;
      feedback.textContent = '';
      save.disabled = front.disabled = back.disabled = true;
      try {
        const source = getSource();
        await post({action: 'manual', mark: source?.mark.id, version: source?.version,
          card_id: cardId, front: front.value, back: back.value});
        if (!live()) return;
        front.value = back.value = '';
        cardId = crypto.randomUUID();
        feedback.textContent = tx('已保存到个人复习。', 'Saved to personal review.');
      } catch (error) {
        if (live()) feedback.textContent = error.message;
      } finally {
        save.disabled = front.disabled = back.disabled = false;
      }
    });
    form.hidden = true;
    const open = control(tx('手动制卡', 'Manual card'), 'secondaryButton', () => {
      form.hidden = false;
      front.focus();
    });
    return {form, open};
  }

  function showList() {
    if (libraryEnabled) actions.append(link(tx('渐进阅读队列', 'Progressive reading queue'), readingHref({queue: 'reading'}), 'secondaryButton'));
    const {form: manual, open} = manualForm();
    if (libraryEnabled) actions.append(open);
    const filters = node('label', 'flashcardQueueFilter', tx('处理状态', 'Status'));
    const select = node('select');
    const filtersByStatus = {
      pending:tx('等待处理', 'Pending'), running:tx('处理中', 'Processing'),
      ready:tx('已就绪', 'Ready'), failed:tx('处理失败', 'Failed'),
    };
    if (libraryEnabled) Object.assign(filtersByStatus, {legacy:stateLabel('legacy'), images:stateLabel('images')});
    for (const [value, label] of [['', tx('全部', 'All')], ...Object.entries(filtersByStatus)]) {
      const option = node('option', '', label);
      option.value = value;
      select.append(option);
    }
    filters.append(select);
    const list = node('ul', 'flashcardQueueList');
    const pager = node('div', 'readingQueueActions');
    let offset = 0;

    async function load(at, quiet = false) {
      const ticket = ++listRequest;
      const query = new URLSearchParams({offset: at});
      if (!libraryEnabled) query.set('dialogues_only', 'true');
      if (select.value) query.set('status', select.value);
      clearTimeout(timer);
      try {
        const data = await request(endpoint + '?' + query, {signal});
        if (!live() || ticket !== listRequest) return;
        offset = at;
        status.textContent = '';
        const entries = data.items.map(item => {
          const entry = node('li');
          const chat = item.kind === 'dialogue';
          const title = link(item.text, url(chat ? {dialogue:item.id} : {card:item.id}), 'textButton');
          renderPlainMath(title);
          entry.append(title, node('span', 'inputHint', [chat && tx('代码助手', 'Code assistant'),
            item.title !== tx('代码助手', 'Code assistant') && item.title, chat ? dialogueLabel(item.status) : stateLabel(item.status)].filter(Boolean).join(' · ')));
          return entry;
        });
        // A waiting item can change while the user is selecting a link. Keep the focused node in place.
        if (!quiet || !list.contains(document.activeElement)) list.replaceChildren(...entries);
        if (quiet && pager.contains(document.activeElement)) return;
        pager.replaceChildren();
        if (!entries.length) status.textContent = tx('没有符合条件的制卡条目。', 'No matching queue entries.');
        if (data.previous !== null) pager.append(control(tx('上一页', 'Previous'), 'secondaryButton', () =>
          void load(data.previous)));
        if (data.next !== null) pager.append(control(tx('下一页', 'Next'), 'secondaryButton', () => void load(data.next)));
      } catch (error) {
        if (ticket === listRequest) showError(error);
      } finally {
        if (live() && ticket === listRequest) timer = setTimeout(() => void load(offset, true), 5000);
      }
    }
    select.addEventListener('change', () => void load(0));
    content.append(manual, filters, list, pager);
    status.textContent = tx('正在加载…', 'Loading…');
    void load(0);
  }

  let currentKey, manual, manualSource;
  function showItem(data) {
    const key = [data.version, data.mark.revision, data.status].join(':');
    if (key === currentKey) { points?.updateQueued(data.card_details || data.saved); return; }
    currentKey = key;
    points?.dispose();
    actions.replaceChildren();
    const detail = node('div', 'readingQueueActions');
    const [path, search] = data.mark.route.split('?');
    const source = new URLSearchParams(search);
    if (data.status === 'images') source.set('card_source', data.mark.id);
    const sourceLink = link(data.status === 'images' ? tx('回原文补传图片', 'Reopen source to attach images') :
      tx('打开原文', 'Open source'), path + (source.size ? '?' + source : ''), 'secondaryButton');
    sourceLink.target = '_blank';
    sourceLink.rel = 'noopener';
    detail.append(sourceLink);
    if (['legacy', 'failed'].includes(data.status)) {
      const retry = control(data.status === 'legacy' ? tx('提取记忆点', 'Extract memory points') :
        tx('重试提取', 'Retry extraction'), 'secondaryButton', async () => {
        retry.disabled = true;
        try {
          const updated = await post({action: 'retry', mark, version: data.version, language: tx('zh', 'en')});
          if (live()) showItem(updated);
        } catch (error) { showError(error); }
        finally { retry.disabled = false; }
      });
      detail.append(retry);
    }
    manualSource = data;
    manual ||= manualForm(() => manualSource);
    actions.append(manual.open);
    const quote = node('blockquote', 'flashcardQueueQuote atomicSourceMark', markedText(data.mark));
    renderPlainMath(quote);
    const panel = node('div', 'flashcardQueuePoints');
    const statusText = [stateLabel(data.status), data.error].filter(Boolean).join(' · ');
    status.textContent = statusText;
    content.replaceChildren(detail, quote, manual.form, panel);
    if (data.status === 'ready') {
      points = mountTutorPoints(panel, {request, live, language: getLanguage,
        saveQueued: (selected, signal, options, timeout) => post({action: 'generate', mark, version: data.version, points: selected, ...options},
          {signal, timeout})});
      points.openQueued(data.version, data.chunks, data.card_details || data.saved);
    }
  }

  async function readItem() {
    try {
      const data = await request(endpoint + '?' + new URLSearchParams({mark}), {signal});
      if (live()) showItem(data);
    } catch (error) {
      showError(error);
      if (error.status === 404 && live()) {
        points?.dispose();
        content.replaceChildren();
        actions.replaceChildren();
        return;
      }
    }
    if (live()) timer = setTimeout(readItem, 5000);
  }

  function dialogueLabel(state) {
    return ({pending:tx('等待制卡', 'Queued'), running:tx('正在生成卡片', 'Generating cards'),
      ready:tx('卡片草稿已就绪', 'Draft cards ready'), failed:tx('生成失败', 'Generation failed')})[state];
  }

  async function readDialogue() {
    try {
      const data = await request(endpoint + '?' + new URLSearchParams({dialogue}), {signal});
      if (!live()) return;
      status.textContent = [dialogueLabel(data.status), data.error].filter(Boolean).join(' · ');
      const quote = node('blockquote', 'flashcardQueueQuote', data.source.dialogue.at(-2).text);
      renderPlainMath(quote);
      content.replaceChildren(quote);
      if (data.status === 'ready') {
        const open = () => void openDialogue({...data.source, cards:data.cards}).catch(showError);
        content.append(control(tx('打开对话与卡片', 'Open conversation and cards'), 'primaryButton', open));
        open();
      } else if (data.status === 'failed') {
        const retry = control(tx('重新制卡', 'Retry generation'), 'secondaryButton', async () => {
          retry.disabled = true;
          try {
            await post({action:'retry-dialogue', id:dialogue});
            if (live()) void readDialogue();
          } catch (error) { showError(error); retry.disabled = false; }
        });
        content.append(retry);
      } else timer = setTimeout(readDialogue, 2500);
    } catch (error) { showError(error); }
  }

  if (dialogue) {
    status.textContent = tx('正在加载…', 'Loading…');
    void readDialogue();
  } else if (mark) {
    status.textContent = tx('正在加载…', 'Loading…');
    void readItem();
  } else showList();
}
