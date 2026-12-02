import {t} from './i18n.js?v=e1ba8dedd14024e1';

const storageKey = 'graspmemoedu:terminal-binding';
const endpoint = 'http://127.0.0.1:43168';
const actions = new WeakMap();

function node(tag, text) {
  const element = document.createElement(tag);
  if (text) element.textContent = t(text);
  return element;
}

function button(text, callback) {
  const control = node('button', text);
  control.className = 'sourceCodeAction';
  control.type = 'button';
  control.addEventListener('click', callback);
  return control;
}

function binding() {
  try { return localStorage.getItem(storageKey); }
  catch { return null; }
}

async function request(path, token, body = {}) {
  const response = await fetch(endpoint + path, {
    method: 'POST', headers: {'Content-Type': 'application/json', Authorization: `Bearer ${token}`},
    body: JSON.stringify(body), credentials: 'omit', redirect: 'error', cache: 'no-store',
    targetAddressSpace: 'loopback', signal: AbortSignal.timeout(5000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.reason || 'unavailable');
  return data;
}

function errorText(error) {
  const known = new Set(['binding', 'session', 'busy', 'shell', 'invalid', 'opening']);
  return t(known.has(error.message) ? `code.terminalError.${error.message}` : 'code.terminalUnavailable');
}

export function openTerminalSettings(block, shell) {
  const old = block.querySelector(':scope > dialog');
  if (old) return;
  const dialog = node('dialog');
  dialog.className = 'sourceCodeDialog';
  dialog.addEventListener('close', () => dialog.remove(), {once: true});
  const title = node('h2', 'code.terminalSettings');
  const hint = node('p', 'code.terminalBindHint');
  const input = node('input');
  input.type = 'password';
  input.autocomplete = 'off';
  input.setAttribute('aria-label', t('code.terminalCode'));
  input.placeholder = t('code.terminalCode');
  const status = node('p');
  status.setAttribute('role', 'status');
  const shellChoice = node('select');
  shellChoice.setAttribute('aria-label', 'Shell');
  for (const [value, name] of [['powershell', 'PowerShell'], ['cmd', 'CMD'], ['bash', 'WSL Bash']]) {
    const option = node('option');
    option.value = value;
    option.textContent = name;
    option.selected = value === shell;
    shellChoice.append(option);
  }
  const controls = node('div');
  controls.className = 'sourceCodeActions';

  let token = binding();
  const pair = button('code.terminalBind', async () => {
    const candidate = input.value.trim();
    if (!/^[A-Za-z0-9_-]{43}$/.test(candidate)) {
      status.textContent = t('code.terminalError.binding');
      return;
    }
    try {
      await request('/status', candidate);
      localStorage.setItem(storageKey, candidate);
      token = candidate;
      status.textContent = t('code.terminalBound');
      refresh();
    } catch (error) { status.textContent = errorText(error); }
  });
  const newTab = button('code.terminalNew', async () => {
    newTab.disabled = true;
    try {
      await request('/session', token, {shell: shellChoice.value});
      status.textContent = t('code.terminalStarting');
      for (let attempt = 0; attempt < 30 && dialog.open; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 750));
        const state = await request('/status', token);
        if (!state.opening) {
          status.textContent = t(state.session ? 'code.terminalReady' : 'code.terminalUnavailable');
          break;
        }
      }
    } catch (error) { status.textContent = errorText(error); }
    finally { newTab.disabled = false; }
  });
  const unlink = button('code.terminalUnbind', () => {
    localStorage.removeItem(storageKey);
    token = null;
    status.textContent = t('code.terminalUnbound');
    refresh();
  });
  const close = button('code.close', () => dialog.close());
  function refresh() {
    input.hidden = pair.hidden = hint.hidden = Boolean(token);
    newTab.hidden = unlink.hidden = shellChoice.hidden = !token;
    if (token) input.value = '';
  }
  refresh();
  controls.append(pair, newTab, unlink, close);
  dialog.append(title, hint, input, shellChoice, status, controls);
  block.append(dialog);
  dialog.showModal();
}

export async function sendToTerminal(block, shell, source, status) {
  const token = binding();
  if (!token) {
    openTerminalSettings(block, shell);
    return;
  }
  if (actions.has(block)) return;
  actions.set(block, true);
  try {
    const state = await request('/status', token);
    if (state.opening) throw new Error('opening');
    if (!state.session) {
      openTerminalSettings(block, shell);
      return;
    }
    if (state.shell !== shell) throw new Error('shell');
    await request('/run', token, {session: state.session, source, shell});
    status.textContent = t('code.terminalSent', {terminal: state.terminal === 'warp' ? 'Warp' : 'Windows Terminal'});
  } catch (error) {
    status.textContent = errorText(error);
  } finally { actions.delete(block); }
}
