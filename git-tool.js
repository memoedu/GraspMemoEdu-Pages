import {toolbarExtension, toolbarExtensionItem} from './question-tools.js?v=dabe0db2070b93bc';
import {createToolSidebar} from './tool-sidebar.js?v=dabe0db2070b93bc';
import {getLanguage} from './i18n.js?v=dabe0db2070b93bc';

const tx = (zh,en) => getLanguage() === 'en' ? en : zh;

// Only inspect rendered, open instructional blocks, never answer keys, form
// drafts, folded explanations or the sandbox's own transcript.
function pageCode() {
  const lines = [];
  for (const node of document.querySelectorAll('[data-learning-page] pre, .readerView pre, .sourceReading pre')) {
    if (node.closest('[hidden],[inert],dialog,.toolSidebarDock,[data-content-actions]') ||
        !node.getClientRects().length || getComputedStyle(node).visibility !== 'visible') continue;
    for (const line of node.innerText.split(/\r?\n/)) {
      if (/^\s*(?:\$\s+)?git\s+/.test(line)) lines.push(line.trim());
    }
  }
  return lines.join('\n').slice(0,8000);
}

export function installGitTool(button, context) {
  let current, sidebar, panel, ticket = 0;
  const ext = toolbarExtension(button, (menu,hide) => {
    const open = toolbarExtensionItem(tx('Git 图形沙盒','Git graph lab'), () => {
      hide(true);
      void show();
    });
    open.dataset.gitLabOpen = '';
    menu.replaceChildren(open);
  }, {preserveSelection:false, openOnFocus:false, clickToOpen:false});
  button.addEventListener('click', () => ext.hide(true));
  function close(focus = true) {
    ticket++;
    sidebar?.remove();
    sidebar = panel = current = undefined;
    if (focus && !button.hidden) button.focus({preventScroll:true});
  }
  function refresh() {
    if (ext.item.hidden !== button.hidden) ext.item.hidden = button.hidden;
    if (button.hidden) ext.hide();
    if (current && (button.hidden || current !== context())) close(false);
  }
  async function show() {
    if (button.hidden) return;
    if (sidebar) { close(); return; }
    const request = ++ticket;
    current = context();
    const title = tx('Git 图形沙盒','Git graph lab');
    panel = document.createElement('section');
    panel.className = 'gitSidebar';
    panel.setAttribute('aria-label',title);
    const header = document.createElement('div');
    header.className = 'gitHeader';
    const heading = document.createElement('strong');
    heading.textContent = title;
    const content = document.createElement('div');
    content.className = 'gitBody';
    content.textContent = tx('加载中…','Loading…');
    panel.append(header,content);
    sidebar = createToolSidebar({panel, local:tx, preference:{width:40}, compact:true, onDismiss:()=>close(false)});
    header.append(heading,sidebar.swap,toolbarExtensionItem(tx('关闭','Close'),()=>close()));
    panel.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    sidebar.show(true);
    try {
      const {mountGitLab} = await import('./git-lab.js?v=dabe0db2070b93bc');
      if (request !== ticket || current !== context()) return;
      mountGitLab(content,{tx,pageCode});
      content.querySelector('textarea').focus({preventScroll:true});
    } catch {
      if (request === ticket) content.textContent = tx('无法加载，请关闭后重试。','Unable to load. Close and retry.');
    }
  }
  new MutationObserver(refresh).observe(button,{attributes:true,attributeFilter:['hidden']});
  addEventListener('hashchange',refresh);
  refresh();
  return {item:ext.item, refresh};
}
