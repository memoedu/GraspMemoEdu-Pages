import {copySelection} from './clipper-selection.js?v=5c5437d7e0ea05f0';
import {askAboutReading} from './code-assistant.js?v=5c5437d7e0ea05f0';
import {selectionActions} from './selection-actions.js?v=5c5437d7e0ea05f0';
import {getLanguage} from './i18n.js?v=5c5437d7e0ea05f0';

let surface;
const localized = (zh, en) => getLanguage() === 'en' ? en : zh;

export async function offerProjectReader(tasks, course, bridge, readerPath) {
  const user = bridge.getAccess();
  if (user?.purpose !== 'test' || !user.is_advanced_learner || !user.is_student) return;
  const doc = await bridge.request('clipper/project-reader?summary=1', {fresh:true}).catch(() => null);
  if (!doc || doc.course_id !== course || !tasks.isConnected ||
      user.learner_id !== bridge.getAccess()?.learner_id) return;
  const link = document.createElement('a');
  link.href = readerPath;
  link.textContent = doc.title;
  link.className = 'textButton projectReaderLink';
  tasks.prepend(link);
}

function excerpt(range, doc, background) {
  const selected = doc.getSelection().toString().trim().slice(0, 3000);
  const start = range.startContainer;
  const element = start.nodeType === 1 ? start : start.parentElement;
  const section = element.closest('section') || doc.getElementById(element.closest('nav a')?.hash.slice(1)) ||
    element.closest('main') || doc.body;
  if (!selected || !section) return null;
  const steps = [...section.querySelectorAll('article')];
  const current = steps.findIndex(step => range.intersectsNode(step));
  // A figure between steps needs its neighbours, not the first two steps of the chapter.
  const following = steps.findIndex(step => range.comparePoint(step, 0) > 0);
  const boundary = following < 0 ? steps.length : following;
  const nearby = current < 0 ? steps.slice(Math.max(0, boundary - 1), boundary + 1)
    : steps.slice(Math.max(0, current - 1), current + 2);
  const codeOf = step => [...step.querySelectorAll('.row code')].map(line => line.textContent).join('\n');
  const step = steps[current];
  const file = step?.querySelector('small')?.textContent || '';
  const title = section.querySelector('h2,h1')?.textContent || '';
  const context = {
    selected, projectBackground:background, chapter:title,
    step:step?.querySelector('h3')?.textContent,
    code:(step ? codeOf(step) : selected).slice(0, 12000),
    language:file.includes('.java') ? 'Java' : file.includes('.ps1') ? 'PowerShell' : file.includes('.xml') ? 'XML' : 'text',
    nearby:nearby.map(item => ({
      location:item.querySelector('small')?.textContent,
      title:item.querySelector('h3')?.textContent, explanation:item.querySelector('p')?.textContent,
      code:item === step ? undefined : codeOf(item),
    })),
    passage:element.closest('figure,p,details,pre')?.innerText.slice(0, 1500),
  };
  return {name:[title, file].filter(Boolean).join(' · '), context};
}

function bindDocument(frame, doc, background, signal) {
  doc.addEventListener('copy', copySelection, {capture:true, signal});
  const menu = doc.querySelector('#menu');
  const narrow = () => frame.clientWidth <= 900;
  const nav = [...doc.querySelectorAll('nav a')];
  const chapters = [...doc.querySelectorAll('section')];
  const updateNav = () => {
    const chapter = chapters.findLast(item => item.getBoundingClientRect().top < 120) || chapters[0];
    for (const a of nav) {
      if (a.hash === '#' + chapter?.id) {
        if (!a.hasAttribute('aria-current')) {
          a.setAttribute('aria-current','location');
          if (!narrow()) a.closest('aside').scrollTop = Math.max(0, a.offsetTop - frame.clientHeight / 2);
        }
      } else a.removeAttribute('aria-current');
    }
  };
  const resize = () => { if (menu) menu.open = !narrow(); };
  resize();
  updateNav();
  frame.contentWindow.addEventListener('resize', resize, {signal});
  doc.addEventListener('scroll', updateNav, {signal});
  doc.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link) {
      event.preventDefault();
      const href = link.getAttribute('href') || '';
      if (href.startsWith('#')) {
        if (narrow() && menu) menu.open = false;
        doc.getElementById(href.slice(1))?.scrollIntoView();
      } else if (href.startsWith('https://memoedu.github.io/GraspMemoEdu-Pages/#/subjects/')) {
        window.open(link.hash, '_blank', 'noopener,noreferrer');
      }
    }
    const button = event.target.closest('.demo button');
    if (!button) return;
    const group = button.closest('.demo');
    const buttons = [...group.querySelectorAll('button')];
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    group.querySelectorAll('.scene').forEach((scene, i) => { scene.hidden = buttons[i] !== button; });
  }, {signal});

  surface ??= selectionActions('project-reader', 1);
  const ask = document.createElement('button');
  ask.type = 'button';
  ask.textContent = localized('问', 'Ask');
  surface.element.replaceChildren(ask);
  let picked;
  const clear = () => { picked = null; surface.clear(); };
  const place = () => {
    if (!picked || signal.aborted) return;
    const rect = [...picked.range.getClientRects()].at(-1);
    if (!rect || rect.bottom <= 0 || rect.top >= frame.clientHeight) return surface.clear();
    const box = frame.getBoundingClientRect();
    surface.place(new DOMRect(box.left + rect.left, box.top + rect.top, rect.width, rect.height));
  };
  doc.addEventListener('selectionchange', () => {
    const selection = doc.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return clear();
    const range = selection.getRangeAt(0).cloneRange();
    const info = excerpt(range, doc, background);
    if (!info) return clear();
    picked = {...info, range};
    place();
  }, {signal});
  doc.addEventListener('scroll', place, {capture:true, signal});
  window.addEventListener('scroll', place, {signal});
  window.addEventListener('resize', place, {signal});
  doc.addEventListener('keydown', event => {
    if (event.key === 'Escape') { doc.getSelection().removeAllRanges(); clear(); }
    if (event.altKey && event.shiftKey && event.code === 'KeyC' && picked) ask.focus();
  }, {signal});
  ask.addEventListener('click', () => {
    if (!picked) return;
    const {name, context} = picked;
    clear();
    void askAboutReading(frame, ask, name, context);
  }, {signal});
  signal.addEventListener('abort', () => { clear(); ask.remove(); }, {once:true});
}

function bindProgress(doc, guide, request, signal) {
  if (!Array.isArray(guide.completed)) return;
  const done = new Set(guide.completed);
  const boxes = [...doc.querySelectorAll('article[id] input[data-step-done]')];
  function refresh() {
    for (const counter of doc.querySelectorAll('[data-step-count]')) {
      const scope = counter.closest('section') || doc;
      const steps = scope.querySelectorAll('input[data-step-done]');
      const count = [...steps].filter(box => done.has(box.closest('article').id)).length;
      counter.textContent = localized('已学完 ', 'Completed ') + count + ' / ' + steps.length;
    }
  }
  for (const box of boxes) {
    const article = box.closest('article');
    const step = article.id;
    const status = article.querySelector('[data-step-status]');
    box.checked = done.has(step);
    box.disabled = false;
    box.addEventListener('change', async () => {
      const completed = box.checked;
      box.disabled = true;
      if (status) status.textContent = localized('正在保存…', 'Saving…');
      try {
        const saved = await request('clipper/project-reader', {method:'POST',
          body:{course_id:guide.course_id, step_id:step, completed}});
        if (signal.aborted) return;
        if (saved.step_id !== step || saved.completed !== completed) throw new Error('step_mismatch');
        if (completed) done.add(step);
        else done.delete(step);
        if (status) status.textContent = '';
        refresh();
      } catch {
        if (signal.aborted) return;
        box.checked = done.has(step);
        if (status) status.textContent = localized('未确认保存，请重试或刷新。', 'Save unconfirmed. Retry or reload.');
      } finally {
        box.disabled = false;
      }
    }, {signal});
  }
  refresh();
}

export function mountProjectReader(root, documentData, request) {
  const controller = new AbortController();
  const frame = document.createElement('iframe');
  frame.className = 'projectReader';
  frame.title = documentData.title;
  // Keep the site's code assistant outside the document. Only the host runs JS.
  frame.setAttribute('sandbox', 'allow-same-origin');
  frame.addEventListener('load', () => {
    if (frame.contentDocument?.querySelector('main')) {
      bindDocument(frame, frame.contentDocument, documentData.background, controller.signal);
      bindProgress(frame.contentDocument, documentData, request, controller.signal);
    }
  }, {once:true, signal:controller.signal});
  frame.srcdoc = '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' + documentData.html;
  root.replaceChildren(frame);
  return () => { controller.abort(); frame.remove(); };
}
