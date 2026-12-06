import {t} from './i18n.js?v=de86766610c4ff9f';

export function codeEditor(source, {rows = 16, maxLength, disabled = false} = {}) {
  const editor = document.createElement('textarea');
  editor.className = 'answerInput hyperskillCodeEditor';
  editor.rows = rows;
  editor.spellcheck = false;
  editor.autocomplete = 'off';
  editor.autocapitalize = 'off';
  editor.setAttribute('aria-label', t('code.editor'));
  editor.value = source;
  editor.disabled = disabled;
  if (maxLength) editor.maxLength = maxLength;
  return editor;
}

export function codeDate(item) {
  return new Date(item.saved_at).toLocaleString();
}

export async function mountCodeLibrary({root, request, node, control, link, isCurrent}) {
  const status = node('p', 'inputHint');
  status.setAttribute('role', 'status');
  const list = node('div', 'personalCodeLibrary');
  const topics = new Map();
  const more = control(t('code.moreVersions'), 'textButton', () => void load());
  let before;
  async function load() {
    more.disabled = true;
    status.textContent = t('code.loadingVersions');
    try {
      const data = await request('personal-code' + (before ? '?before=' + before : ''), {fresh: true});
      if (!isCurrent()) return;
      for (const item of data.items) {
        const key = item.topic_id || 'bank:' + item.bank_id;
        if (!topics.has(key)) {
          const group = node('section', 'courseChoice personalCodeGroup');
          group.append(node('h2', '', item.title));
          list.append(group);
          topics.set(key, {group, languages: new Map()});
        }
        const {group, languages} = topics.get(key);
        if (!languages.has(item.language)) {
          const section = node('section', 'personalCodeLanguage');
          section.append(node('h3', '', item.language));
          group.append(section);
          languages.set(item.language, section);
        }
        const details = node('details', 'personalCodeEntry');
        details.append(node('summary', '', [item.question_title, codeDate(item)].filter(Boolean).join(' · ')),
          node('pre', 'codeOutput', item.source));
        const subject = '#/subjects/' + encodeURIComponent(item.subject_id);
        const href = item.kind === 'topic' ? subject + '/topic/' + encodeURIComponent(item.topic_id)
          : subject + '/banks/' + [item.bank_id, item.group_id].map(encodeURIComponent).join('/')
            + '?question=' + encodeURIComponent(item.question_id);
        details.append(link(t(item.kind === 'topic' ? 'code.openTopic' : 'code.openPractice'), href, 'textButton'));
        languages.get(item.language).append(details);
      }
      before = data.before;
      more.hidden = !before;
      status.textContent = topics.size ? '' : t('code.noSavedCode');
    } catch {
      if (!isCurrent()) return;
      status.textContent = t('code.versionsUnavailable');
      more.hidden = false;
    } finally { more.disabled = false; }
  }
  root.append(status, list, more);
  await load();
}
