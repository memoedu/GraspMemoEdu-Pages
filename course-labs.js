import {notebookEditor} from './notebook-editor.js?v=733834914f11945b';
import {getLanguage} from './i18n.js?v=733834914f11945b';

const label = (zh, en) => getLanguage() === 'en' ? en : zh;
const node = (tag, text = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
};

export async function mountLab(root, request, live) {
  const key = {topic:root.dataset.courseLab, block:root.dataset.lab};
  const call = (action, data = {}) => request('notebooks/run', {
    method:'POST', timeout:35000, body:{...key, action, ...data}
  });
  const status = node('p', label('正在读取…', 'Loading…'));
  status.setAttribute('role', 'status');
  root.replaceChildren(status);
  let state;
  try { state = await call('read'); }
  catch (error) { status.textContent = error.message; return; }
  if (!live()) return;
  const editors = [], buttons = [], tasks = [], cells = [], files = new Map();
  const input = node('textarea'), output = node('pre'), image = node('img');
  const progress = node('strong'), actions = node('div');
  let dirty = false, busy = false, edits = 0;
  const change = () => {
    dirty = true; edits++;
    output.textContent = ''; image.hidden = true;
    status.textContent = label('有未保存的修改', 'Unsaved changes');
    refresh();
  };
  function button(title, action, index = 0) {
    const b = node('button', title);
    b.type = 'button';
    b.addEventListener('click', () => void submit(action, index));
    buttons.push(b);
    return b;
  }
  function editor(source, language) {
    const view = notebookEditor(source, {language, theme:document.documentElement.dataset.theme, maxLength:80000});
    view.input.addEventListener('input', change);
    editors.push(view);
    root.append(view.element);
    return view;
  }
  function refresh() {
    for (const b of buttons) b.disabled = busy;
    progress.textContent = (dirty ? '—' : state.done.length) + ' / ' + tasks.length;
    tasks.forEach(({b, task}, i) => {
      const manual = task.evidence === 'manual', done = state.done.includes(i);
      b.textContent = manual ? (done ? label('撤销', 'Undo') : label('标为完成', 'Mark complete'))
        : done && !dirty ? label('已通过', 'Passed') : label('提交检查', 'Check work');
      b.disabled = busy || (state.kind === 'lesson' && (dirty || i !== state.done.length));
    });
  }
  async function submit(action, index) {
    if (busy || !live()) return;
    const initial = edits;
    busy = true;
    refresh();
    output.textContent = ''; image.hidden = true;
    status.textContent = label('处理中…', 'Working…');
    try {
      const work = {cells:cells.map(e => e.value), files:Object.fromEntries([...files].map(([k,e]) => [k,e.value])), stdin:input.value};
      if (dirty || action === 'save') {
        Object.assign(state, await call('save', {work, version:state.version, revision:state.revision}));
        if (!live() || initial !== edits) return;
        dirty = false;
      }
      if (action !== 'save') {
        const result = await call(action, {index, version:state.version, revision:state.revision});
        state.revision = result.revision;
        state.done = result.done;
        if (!live() || initial !== edits) return;
        if (result.output) {
          const {stdout, stderr, value, image:png} = result.output;
          output.textContent = [stdout, value, stderr].filter(Boolean).join('\n');
          if (png) { image.src = 'data:image/png;base64,' + png; image.hidden = false; }
        }
        status.textContent = result.output?.failed ? label('运行失败，请修改后重试', 'Run failed. Edit and retry.')
          : result.passed === false ? label('未通过，实际值 ', 'Check failed. Actual ') + result.field + ' = ' + result.actual
          : label('已完成', 'Done');
      } else status.textContent = label('已保存', 'Saved');
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; refresh(); }
  }
  root.replaceChildren(progress);
  state.tasks.forEach((task, i) => {
    const line = node('div');
    const b = button('', task.evidence === 'manual' ? 'toggle' : 'check', i);
    const evidence = task.evidence === 'local' ? label('自建检查', 'Local check') :
      task.evidence === 'manual' ? label('项目自查', 'Self-check') : label('来源检查', 'Source check');
    line.append(node('span', (i+1) + '. ' + task.text + ' · ' + evidence + ' · #' + task.through), b);
    if (task.hint) {
      const details = node('details');
      details.append(node('summary', label('提示', 'Hint')), node('p', task.hint));
      line.append(details);
    }
    tasks.push({task,b});
    root.append(line);
  });
  for (const [name, source] of Object.entries(state.work.files)) {
    const title = node('h4', name);
    title.className = 'labFile';
    root.append(title);
    files.set(name, editor(source, name.endsWith('.py') ? 'python' : 'plaintext'));
  }
  state.work.cells.forEach((source, i) => {
    if (state.notes[i]) root.append(node('p', state.notes[i]));
    root.append(node('h4', '#' + (i+1)));
    cells.push(editor(source, 'python'));
    root.append(button(label('运行至此', 'Run through here'), 'run', i));
  });
  if (state.notes[cells.length]) root.append(node('p', state.notes[cells.length]));
  input.value = state.work.stdin;
  input.addEventListener('input', change);
  const stdin = node('label', label('标准输入', 'Standard input'));
  stdin.append(input);
  actions.append(button(label('保存', 'Save'), 'save'), button(label('运行全部', 'Run all'), 'run', cells.length-1));
  image.alt = label('运行图表', 'Plot'); image.hidden = true;
  root.append(stdin, actions, status, output, image);
  status.textContent = '';
  refresh();
  return () => editors.forEach(e => e.destroy());
}
