import {t, translateMessage} from './i18n.js?v=854e8f415e99e70b';
import {actionHint, learningHint} from './beginner-hints.js?v=854e8f415e99e70b';

export function trainingNotebook(state, {access, setEnrolled, disabled = false}) {
  const actions = document.createElement('div');
  actions.className = 'trainingNotebookActions';
  actions.dataset.helpAction = 'notebook';
  const controls = document.createElement('div');
  controls.className = 'trainingNotebookControls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'textButton trainingNotebookButton';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'trainingNotebookRemove';
  remove.title = t('training.removeFromNotebook');
  remove.setAttribute('aria-label', remove.title);
  remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
  const icon = document.createElement('span');
  icon.className = 'trainingNotebookIcon';
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '⊕';
  const label = document.createTextNode('');
  toggle.append(icon, label);
  controls.append(toggle, remove);
  actions.append(controls);

  let enrolled = Boolean(state.in_error_notebook), busy = false;
  function refresh() {
    label.textContent = t(enrolled ? 'training.notebookAdded' : 'training.addToNotebook');
    toggle.classList.toggle('isAdded', enrolled);
    toggle.disabled = remove.disabled = disabled || busy;
    remove.hidden = !enrolled || !access?.is_advanced_learner;
  }
  async function change(wanted) {
    if (disabled || busy) return;
    const focus = controls.contains(document.activeElement);
    busy = true;
    refresh();
    actions.querySelector('.fieldError')?.remove();
    try {
      const next = await setEnrolled(wanted);
      if (!next) return;
      enrolled = next.in_error_notebook;
      if (enrolled) learningHint(access, t('beginner.notebook'), null, 'success');
      else actionHint(t('training.notebookRemoved'), 'success');
    } catch (failure) {
      if (!actions.isConnected) return;
      const message = document.createElement('p');
      message.className = 'fieldError';
      message.textContent = translateMessage(failure.message);
      message.setAttribute('role', 'alert');
      actions.append(message);
    } finally {
      busy = false;
      refresh();
      if (focus && document.activeElement === document.body && !toggle.disabled) {
        const visibleToggle = actions.isConnected ? toggle : document.querySelector('.trainingNotebookButton');
        visibleToggle?.focus({preventScroll: true});
      }
    }
  }
  toggle.addEventListener('click', () => change(!enrolled));
  remove.addEventListener('click', () => change(false));
  refresh();
  return actions;
}
