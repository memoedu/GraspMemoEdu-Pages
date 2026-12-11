import {getLanguage} from './i18n.js?v=9c8a0c9743d75a90';

const tx = (zh, en) => getLanguage() === 'en' ? en : zh;
const download = 'https://github.com/memoedu/GraspMemoEdu-Pages/releases/download/reading-sync-v1.1.0/graspmemoedu-reading-sync.zip';

export function readingSyncSettings({node, link, access, challenge, request, active}) {
  const page = node('section', 'settingsPage');
  page.append(link(tx('返回设置', 'Back to settings'), '#/settings', 'textButton'),
    node('h1', 'portalPageTitle', tx('Obsidian 阅读同步', 'Obsidian reading sync')));
  const section = node('section', 'profileForm');
  const notice = node('p', 'profileStatus');
  notice.setAttribute('role', 'status');
  function action(text, endpoint, body, finished) {
    const button = node('button', 'secondaryButton', text);
    button.type = 'button';
    button.addEventListener('click', async () => {
      if (button.disabled || !active()) return;
      button.disabled = true;
      try {
        await request('clipper/desktop-' + endpoint, {method:'POST', body});
        if (active()) notice.textContent = finished;
      } catch (error) {
        if (active()) { button.disabled = false; notice.textContent = error.message; }
      }
    });
    section.append(button);
  }
  if (challenge !== null) {
    if (!/^[a-f0-9]{64}$/.test(challenge)) {
      section.append(node('p', '', tx('配对链接无效。请从 Obsidian 重新开始配对。',
        'This pairing link is invalid. Start pairing again from Obsidian.')));
    } else if (!access.progressive_reading_enabled) {
      section.append(node('p', '', tx('请先在设置中开启渐进学习并保存，然后从插件再次打开配对链接。',
        'Enable progressive reading in settings and save, then reopen the pairing link from the plugin.')));
    } else {
      section.append(node('p', '', tx('当前账号', 'Current account') + ' · ' + access.display_name),
        node('p', '', tx('请核对插件中的配对码', 'Match this code in the plugin') + ' · ' + challenge.slice(0, 8).toUpperCase()),
        node('p', '', tx('此设备将能读取和修改本账号的个人 Markdown 文稿、阅读标注、评分和队列状态。',
          'This device will be able to read and edit your personal Markdown documents, annotations, ratings, and reading queue state.')));
      action(tx('授权此设备同步', 'Authorize this device'), 'authorize',
        {challenge, learner_id:access.learner_id, scope:'reading-sync'},
        tx('已授权，请返回 Obsidian 继续。', 'Authorized. Return to Obsidian to continue.'));
    }
  } else {
    const installer = node('a', 'secondaryButton', tx('下载阅读同步插件', 'Download the reading sync plugin'));
    installer.href = download;
    section.append(installer,
      node('p', 'fieldHint', tx('将压缩包解压到 Obsidian 笔记库的 .obsidian/plugins/，启用「渐进阅读 Local IR」和「GraspMemoEdu 阅读同步」。配对账号并选择阅读目录后，可在「选择同步文件」中逐篇勾选。',
        'Extract the ZIP into .obsidian/plugins/ in your vault and enable Local IR and GraspMemoEdu Reading Sync. Pair your account, choose a reading folder, then open the file picker to select individual documents.')));
    action(tx('解除本账号的阅读同步授权', 'Disconnect reading sync devices'), 'revoke', {scope:'reading-sync'},
      tx('已解除本账号的阅读同步授权。', 'Reading sync devices have been disconnected.'));
  }
  section.append(notice);
  page.append(section);
  return page;
}
