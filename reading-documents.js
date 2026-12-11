import {getLanguage, translateMessage} from './i18n.js?v=c18abd6dffc131a8';

const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const endpoint = 'reading-documents';
const maxBytes = 2 * 1024 * 1024;
const byId = id => endpoint + '?' + new URLSearchParams({id});
const normalizePath = value => value.normalize('NFC');
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
const defaults = () => ({value: 5, density: 5, difficulty: 5, interest: 5});

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
function button(text, action, primary = false) {
  const el = node('button', primary ? 'primaryButton' : 'secondaryButton', text);
  el.type = 'button';
  el.addEventListener('click', action);
  return el;
}
function field(text, el) {
  const label = node('label', 'readingDocumentField');
  label.append(node('span', '', text), el);
  return label;
}
function statusNode() {
  const el = node('p', 'inputHint');
  el.setAttribute('role', 'status');
  return el;
}
function checkPath(value) {
  const parts = value.split('/');
  if (!/\.md$/i.test(value) || value.length > 512 || parts.some(p => !p || p === '.' || p === '..' ||
    p.length > 160 || /[\u0000-\u001f\u007f\\:*?"<>|]/.test(p) || /[. ]$/.test(p) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) {
    throw Error(tx('请使用相对路径，例如「资料/文章.md」。', 'Enter a relative path such as Notes/Article.md.'));
  }
}
function bodyFor(doc, baseRevision = doc.revision) {
  const {id, path, markdown, annotations, ratings, queue, resume_on} = doc;
  return {id, base_revision: baseRevision, path, markdown, annotations, ratings, queue, resume_on};
}
const send = (request, doc, baseRevision) =>
  request(endpoint, {method:'POST', body:bodyFor(doc, baseRevision)});

export async function personalDocumentShelf({view, request, live, signal, back, articleHref, openInNewTab}) {
  const fetchList = () => request(endpoint, {fresh: true, signal});
  const {items} = await fetchList();
  if (!live()) return;
  const directory = node('div', 'readingDocumentList');
  const form = node('form', 'readingDocumentUpload');
  const files = node('input');
  files.type = 'file';
  files.multiple = true;
  files.accept = '.md,text/markdown';
  const pending = node('div', 'readingDocumentList');
  const submit = node('button', 'primaryButton', tx('上传到我的阅读库', 'Upload to my library'));
  submit.type = 'submit';
  submit.disabled = true;
  const status = statusNode();
  const dropZone = field(tx('将 Markdown 文件拖到这里，或选择文件（每篇最多 2 MiB）',
    'Drop Markdown files here or choose files (up to 2 MiB each)'), files);
  dropZone.classList.add('readingDocumentDrop');
  const queue = [];
  let busy = false;
  function renderList(list) {
    directory.replaceChildren();
    for (const doc of list) {
      const link = node('a', 'progressiveQueueItem', doc.path);
      link.href = articleHref(doc.id);
      openInNewTab(link);
      directory.append(link);
    }
    if (!list.length) directory.append(node('p','inputHint',tx('还没有个人文稿。', 'No personal documents yet.')));
  }
  function addFiles(selected) {
    if (busy) return;
    status.textContent = '';
    for (const file of selected) {
      if (!/\.md$/i.test(file.name)) {
        status.textContent = tx('只接受 .md 文件，其他文件已跳过。', 'Only .md files are accepted. Other files were skipped.');
        continue;
      }
      const path = node('input');
      path.type = 'text';
      path.value = normalizePath(file.webkitRelativePath || file.name);
      path.required = true;
      const row = node('div', 'readingDocumentUploadRow');
      const outcome = statusNode();
      row.append(field(tx('保存路径', 'Save path'), path), outcome);
      pending.append(row);
      const item = {file, path, id:newId(), outcome, done:false};
      queue.push(item);
      row.append(button(tx('移除待上传文件','Remove pending file'), () => {
        const index = queue.indexOf(item);
        if (index >= 0) queue.splice(index,1);
        row.remove();
        submit.disabled = !queue.some(entry => !entry.done);
      }));
    }
    submit.disabled = !queue.some(entry => !entry.done);
  }
  files.addEventListener('change', () => {
    addFiles(files.files);
    files.value = '';
  });
  dropZone.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    dropZone.classList.add('dragActive');
  });
  dropZone.addEventListener('dragleave', event => {
    if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove('dragActive');
  });
  dropZone.addEventListener('drop', event => {
    event.preventDefault();
    dropZone.classList.remove('dragActive');
    const transfer = event.dataTransfer;
    const dropped = Array.from(transfer.items || []).filter(item => item.kind === 'file');
    addFiles(dropped.length ? dropped.filter(item => !item.webkitGetAsEntry?.()?.isDirectory)
      .map(item => item.getAsFile()).filter(Boolean) : transfer.files);
    if (dropped.some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
      status.textContent = tx('请打开文件夹，拖入其中的 .md 文件。', 'Open the folder and drop its .md files here.');
    }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !queue.length) return;
    busy = true;
    form.inert = true;
    try {
      const {items: current} = await fetchList();
      const existing = new Map(current.map(doc => [doc.path.normalize('NFC').toLowerCase(), doc.id]));
      for (const item of queue) {
        if (!live()) return;
        if (item.done) continue;
        const path = normalizePath(item.path.value);
        const key = path.toLowerCase();
        try {
          checkPath(path);
          if (existing.has(key) && existing.get(key) !== item.id) throw Error(tx('已有同名文稿，请更改保存路径。', 'This path is in use. Choose another save path.'));
          if (item.file.size > maxBytes) throw Error(tx('文稿超过 2 MiB。', 'Document exceeds 2 MiB.'));
          let markdown;
          try { markdown = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(await item.file.arrayBuffer()); }
          catch { throw Error(tx('请选择 UTF-8 编码的 Markdown 文件。', 'Choose a UTF-8 Markdown file.')); }
          if (!live()) return;
          const upload = {id:item.id, path, markdown, annotations:[], ratings:defaults(), queue:'reading', resume_on:null};
          if (existing.get(key) === item.id) {
            const saved = await request(byId(item.id), {fresh:true, signal});
            if (saved.markdown !== markdown || saved.path !== path) throw Error(tx('云端已有变更，请打开文稿核对。', 'The cloud copy has changed. Open it to compare.'));
          } else {
            await send(request, upload, 0);
            current.push({id:item.id, path});
            existing.set(key, item.id);
          }
          item.done = true;
          item.path.disabled = true;
          item.outcome.parentElement.querySelector('button').remove();
          item.outcome.textContent = tx('已上传', 'Uploaded');
        } catch (error) {
          item.outcome.textContent = error.status === 409
            ? tx('该路径或文稿已存在，请核对后重试。','Document or path already exists. Check it and try again.')
            : translateMessage(error.message);
        }
      }
      if (live()) {
        renderList(current);
        const count = queue.filter(item => item.done).length;
        status.textContent = tx('已上传 ', 'Uploaded ') + count + ' / ' + queue.length;
        submit.disabled = count === queue.length;
      }
    } catch (error) { if (live()) status.textContent = translateMessage(error.message); }
    finally { busy = false; form.inert = false; }
  });
  form.append(dropZone, pending, submit, status);
  const pairing = node('a','textButton',tx('连接 Obsidian','Connect Obsidian'));
  pairing.href = '#/settings/reading-sync';
  form.append(pairing);
  renderList(items);
  view.replaceChildren(back, node('h1', 'trainingSectionTitle', tx('我的 Markdown', 'My Markdown')), form, directory);
}

function spansOf(mark) {
  if (mark.orphaned) return [];
  if (mark.virtualRanges?.length || mark.renderMode === 'virtual_decoration') return mark.virtualRanges || [];
  return mark.range ? [mark.range] : [];
}

function validSpan(span, text) {
  return Number.isInteger(span?.start) && Number.isInteger(span.end) && span.start >= 0 && span.start < span.end && span.end <= text.length;
}

function paintSource(el, text, annotations) {
  const spans = [];
  for (const mark of annotations) {
    for (const [i, span] of spansOf(mark).entries()) {
      const quote = mark.fragments?.[i]?.text ?? mark.currentText ?? mark.selectedText;
      if (validSpan(span, text) && (!quote || text.slice(span.start, span.end) === quote)) spans.push(span);
    }
  }
  spans.sort((a,b) => a.start-b.start || b.end-a.end);
  const fragment = document.createDocumentFragment();
  let end = 0;
  for (const span of spans) {
    if (span.end <= end) continue;
    if (end < span.start) fragment.append(text.slice(end, span.start));
    fragment.append(node('mark', '', text.slice(Math.max(end, span.start), span.end)));
    end = span.end;
  }
  fragment.append(text.slice(end));
  el.replaceChildren(fragment);
}

function newMark(markdown, start, end) {
  const text = markdown.slice(start, end), range = {start,end}, now = new Date().toISOString();
  const line = offset => markdown.slice(0,offset).split(/\r\n|\r|\n/).length - 1;
  return {id:'ir-' + Date.now().toString(36) + '-' + newId().slice(0, 12), selectedText:text, sourceFormat:'virtual',
    renderMode:'virtual_decoration', protectedKind:null, markKind:'highlight', originalText:text, currentText:text,
    type:'highlight', commentMarkdown:'', rewriteMarkdown:'', hasRewrite:false, rewriteApplied:false,
    orphaned:false, sourceOffset:start, range, virtualRanges:[{...range}], lineRange:{startLine:line(start), endLine:line(end)},
    anchor:null, fragments:[{index:0,text}], scope:'selection', headingPath:[], expandedText:text,
    expandedAnswerText:text, subtreeRange:null, createdAt:now, updatedAt:now, archived:false};
}

// Preserve Local IR records, including unknown fields and disjoint fragments. When the source changes,
// only relocate an intact original quote. Ambiguous or edited fragments stay available in the annotation list.
function adjustMarks(before, after, marks) {
  if (before === after) return marks;
  let prefix = 0, suffix = 0;
  while (prefix < Math.min(before.length, after.length) && before[prefix] === after[prefix]) prefix++;
  while (suffix < Math.min(before.length, after.length)-prefix && before[before.length-1-suffix] === after[after.length-1-suffix]) suffix++;
  const delta = after.length-before.length;
  return marks.map(mark => {
    const spans = spansOf(mark);
    if (mark.renderMode !== 'virtual_decoration' || !spans.length) return mark;
    const updated = spans.map(span => {
      if (!validSpan(span, before)) return null;
      const quote = before.slice(span.start,span.end);
      let start;
      if (span.end <= prefix) start = span.start;
      else if (span.start >= before.length-suffix) start = span.start + delta;
      else {
        start = after.indexOf(quote);
        if (start < 0 || after.indexOf(quote,start+1) >= 0) return null;
      }
      return {...span, start, end:start + quote.length};
    });
    if (updated.some(span => !span)) return {...mark, orphaned:true, updatedAt:new Date().toISOString()};
    if (updated.every((span,i) => span.start === spans[i].start)) return mark;
    const first = updated[0], last = updated[updated.length-1];
    const line = offset => after.slice(0,offset).split(/\r\n|\r|\n/).length-1;
    return {...mark, virtualRanges:updated, range:{...mark.range,...first}, sourceOffset:first.start,
      lineRange:{...mark.lineRange,startLine:line(first.start),endLine:line(last.end)},
      anchor:mark.anchor ? {...mark.anchor,sourceOffset:first.start,contextBefore:after.slice(Math.max(0,first.start-120),first.start).trim(),
        contextAfter:after.slice(last.end,last.end+120).trim()} : null, updatedAt:new Date().toISOString()};
  });
}


export async function personalDocumentReader({id, preview, request, live, signal, refresh, articleHref, readerHref}) {
  const doc = await request(byId(id), {fresh:true, signal});
  const panel = node('section', 'readingDocumentEditor');
  if (!live()) return {};
  panel.dataset.contentActions = '';
  preview.dataset.contentActions = '';
  const status = statusNode();
  const actions = node('div', 'readingQueueActions');
  const raw = node('pre', 'readingDocumentSource');
  raw.tabIndex = 0;
  const editor = node('div', 'readingDocumentFields');
  const filePath = node('input');
  filePath.type = 'text'; filePath.value = doc.path;
  const markdown = node('textarea', 'readingDocumentMarkdown');
  markdown.value = doc.markdown;
  markdown.spellcheck = false;
  editor.append(field(tx('文稿相对路径','Document path'), filePath), field('Markdown', markdown));
  const notes = node('div', 'readingDocumentNotes');
  const conflict = node('div', 'readingDocumentConflict');
  const save = button(tx('保存更改', 'Save changes'), () => void commit(), true);
  const add = button(tx('高亮选区', 'Highlight selection'), capture);
  add.addEventListener('pointerdown', event => event.preventDefault());
  let mode = 'read', dirty = false, busy = false, selection, latest;
  let marks = structuredClone(doc.annotations), source = doc.markdown;
  const initialInput = markdown.value;
  const inputText = () => markdown.value === initialInput ? doc.markdown :
    (doc.markdown.includes('\r\n') && !/(^|[^\r])\n/.test(doc.markdown) ? markdown.value.replace(/\n/g,'\r\n') : markdown.value);
  function changed() {
    dirty = true;
    save.disabled = false;
    status.textContent = tx('有未保存的更改。', 'Unsaved changes.');
  }
  for (const el of [filePath, markdown]) el.addEventListener('input', changed);
  function syncSource() {
    const next = inputText();
    if (source === next) return;
    marks = adjustMarks(source, next, marks);
    source = next;
  }
  const readTab = button(tx('阅读','Read'), () => switchMode('read'));
  const rawTab = button(tx('原文与标注','Source and annotations'), () => switchMode('raw'));
  const editTab = button(tx('编辑文稿','Edit document'), () => switchMode('edit'));
  function switchMode(next) {
    syncSource();
    // The formatted version comes from the server renderer and applies to the last saved text.
    mode = next === 'read' && source !== doc.markdown ? 'raw' : next;
    preview.hidden = mode !== 'read';
    raw.hidden = mode !== 'raw';
    editor.hidden = mode !== 'edit';
    add.hidden = mode === 'edit';
    for (const [key, tab] of [['read',readTab],['raw',rawTab],['edit',editTab]]) {
      tab.setAttribute('aria-pressed',String(key === mode));
    }
    if (mode === 'raw') paintSource(raw, source, marks);
    if (mode === 'raw' && next === 'read') status.textContent = tx('保存后可查看排版后的正文。','Save to view the formatted text.');
    selection = undefined;
    renderNotes();
  }
  function remember() {
    const selected = window.getSelection();
    if (!selected?.rangeCount || selected.isCollapsed || mode === 'edit') return;
    const range = selected.getRangeAt(0);
    const host = mode === 'raw' ? raw : preview;
    if (!host.contains(range.commonAncestorContainer)) { selection = undefined; return; }
    const exact = range.toString();
    if (!exact.trim()) { selection = undefined; return; }
    if (mode === 'raw') {
      const prefix = document.createRange();
      prefix.selectNodeContents(host);
      prefix.setEnd(range.startContainer,range.startOffset);
      const start = prefix.toString().length;
      selection = {start,end:start + exact.length,exact};
    } else {
      const start = source.indexOf(exact);
      selection = start >= 0 && source.indexOf(exact,start+1) === -1 ? {start,end:start+exact.length,exact} : {ambiguous:true};
    }
  }
  document.addEventListener('selectionchange', remember, {signal});
  function capture() {
    remember();
    if (!selection || selection.ambiguous || source.slice(selection.start,selection.end) !== selection.exact) {
      status.textContent = selection?.ambiguous
        ? tx('请在「原文与标注」中选取这段文字，以定位重复文字或 Markdown 格式。','Select this passage in Source and annotations to locate repeated or formatted text.')
        : tx('请先选取正文中的文字。','Select some text in the document first.');
      return;
    }
    const added = newMark(source,selection.start,selection.end);
    marks.push(added);
    window.getSelection()?.removeAllRanges();
    switchMode('raw');
    changed();
    renderNotes(added.id);
  }
  function renderNotes(openId) {
    const list = document.createDocumentFragment();
    if (marks.length) list.append(node('h2','trainingSectionTitle',tx('标注与评论','Annotations and comments')));
    for (const mark of marks) {
      const details = node('details', 'readingDocumentNote');
      const quote = String(mark.currentText || mark.selectedText || mark.originalText || '');
      const title = node('summary', '', quote.slice(0,120) || String(mark.type || tx('标注','Annotation')));
      if (mark.orphaned) title.append(node('span','inputHint',tx('（原文已变更）',' (source changed)')));
      if (mark.commentMarkdown) title.append(node('span', 'inputHint', ' · '+mark.commentMarkdown.slice(0,80)));
      const comment = node('textarea');
      comment.rows = 3;
      comment.value = mark.commentMarkdown || '';
      comment.addEventListener('input', () => {
        mark.commentMarkdown = comment.value;
        if (mark.type === 'highlight' || mark.type === 'comment') mark.type = comment.value ? 'comment' : 'highlight';
        mark.updatedAt = new Date().toISOString();
        changed();
      });
      details.append(title);
      if (quote) details.append(node('blockquote', '', quote));
      if (mark.rewriteMarkdown) details.append(node('p', '', mark.rewriteMarkdown));
      details.append(field(tx('评论','Comment'),comment), button(tx('删除这条标注','Remove annotation'), () => {
        marks = marks.filter(item => item.id !== mark.id);
        if (mode === 'raw') paintSource(raw,source,marks);
        renderNotes();
        changed();
      }));
      details.open = mark.id === openId;
      list.append(details);
    }
    notes.replaceChildren(list);
  }
  async function readConflict() {
    try {
      const remote = await request(byId(id), {fresh:true,signal});
      if (!live()) return;
      latest = remote;
      const info = node('details', 'readingDocumentNote');
      info.open = true;
      info.append(node('summary','',tx('云端版本 ', 'Cloud revision ') + remote.revision + ' · ' + remote.path),
        node('pre','readingDocumentSource',remote.markdown));
      for (const mark of remote.annotations) {
        info.append(node('blockquote','',[mark.currentText || mark.selectedText, mark.commentMarkdown].filter(Boolean).join('\n')));
      }
      conflict.replaceChildren(info, button(tx('采用云端版本，放弃本页更改','Use cloud version and discard these edits'), () => void refresh().catch(showError)),
        button(tx('将草稿另存为个人文稿','Save draft as a separate document'), () => void commit(true)));
      status.textContent = tx('本页草稿已保留。另存时请使用新的相对路径。', 'Your draft is still here. Choose a new path to save a separate copy.');
    } catch (error) { if (live()) showError(error); }
  }
  function showError(error) { status.textContent = translateMessage(error.message); }
  async function commit(copy = false) {
    if (busy || !dirty) return;
    busy = true;
    panel.inert = true;
    let written = false;
    try {
      syncSource();
      const path = normalizePath(filePath.value);
      checkPath(path);
      if (new TextEncoder().encode(source).length > maxBytes) throw Error(tx('文稿超过 2 MiB。','Document exceeds 2 MiB.'));
      if (copy && (!latest || path.toLowerCase() === latest.path.toLowerCase())) {
        switchMode('edit'); filePath.select();
        throw Error(tx('请先为副本填写新的相对路径。','Enter a different relative path for your copy first.'));
      }
      const draft = {...doc,path,markdown:source,annotations:marks};
      if (copy) draft.id = newId();
      await send(request, draft, copy ? 0 : doc.revision);
      written = true;
      if (!live()) return;
      if (copy) location.hash = readerHref(articleHref(draft.id));
      else await refresh();
    } catch (error) {
      if (!live()) return;
      if (error.status === 409 && !copy) {
        status.textContent = tx('文稿或路径发生冲突，本页草稿已保留。', 'The document or path conflicts with a cloud change. Your draft is still here.');
        conflict.replaceChildren(button(tx('查看云端版本','Compare cloud version'), () => void readConflict()));
      } else if (written) {
        status.textContent = tx('已保存，重新载入文稿失败。','Changes saved. Reloading the document failed.');
        conflict.replaceChildren(button(tx('重新载入','Reload'), () => void refresh().catch(showError)));
      } else showError(error);
    } finally { panel.inert = false; busy = false; }
  }
  save.disabled = true;
  const tabs = node('div','readingQueueActions');
  tabs.append(readTab,rawTab,editTab);
  actions.append(add,save);
  notes.dataset.contentActions = '';
  panel.append(tabs,editor,raw,actions,status,conflict);
  switchMode('read');
  return {panel,notes};
}
