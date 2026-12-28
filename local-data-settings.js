import {collectLocalData, importLocalData, validateLocalData, entryCount, storageEntries} from './local-data.js?v=8858effc8e487159';
import {archiveBackupLimit, archiveFiles, exportWhiteboardArchive, importWhiteboardArchive,
  validateWhiteboardArchive, whiteboardArchiveLocation} from './whiteboard-archive.js?v=8858effc8e487159';
import {getLanguage} from './i18n.js?v=8858effc8e487159';

function download(blob, filename) {
  const href = URL.createObjectURL(blob), link = document.createElement('a');
  link.href = href; link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

export function localDataSettings({node, link, access, origin, active}) {
  const say = (zh, en) => getLanguage() === 'en' ? en : zh;
  const scope = {origin, learner: access?.learner_id, role: access?.role};
  const page = node('section', 'settingsPage localDataPage');
  const title = say('数据', 'Data');
  page.append(link(say('返回设置', 'Back to Settings'), '#/settings', 'textButton'), node('h1', 'portalPageTitle', title));
  const status = node('p', 'profileStatus'); status.setAttribute('role', 'status');
  const storageOrigin = node('p', 'fieldHint', new URL('.', import.meta.url).origin);
  const description = node('p', '', say('这些数据保存在当前设备的浏览器存储空间内。学习进度、已提交作答、卡片、课程和账号资料保存在服务器，随登录账号同步。',
    'These data are stored in this device’s browser storage. Learning progress, submitted answers, cards, courses and account profiles stay on the server and sync with your account.'));
  page.append(description);
  const browser = node('section', 'profileForm localDataSection');
  browser.append(node('h2', '', say('浏览器数据', 'Browser data')), storageOrigin,
    node('p', '', say('本地设置和草稿 · Local Storage / 当前标签页的 Session Storage', 'Preferences and drafts · Local Storage / this tab’s Session Storage')),
    node('p', '', say('白板原稿、页面批注和代码助手对话 · IndexedDB', 'Whiteboard drawings, page annotations and code assistant conversations · IndexedDB')),
    node('p', 'fieldHint', say('浏览器管理内部文件路径。可通过浏览器的开发者工具 → 应用（Application）或存储（Storage）查看。同一浏览器的不同用户配置、独立应用或设备可能拥有各自的存储。',
      'The browser manages its internal file paths. Inspect them in Developer Tools → Application or Storage. Browser profiles, standalone apps and devices may have separate storage.')),
    node('p', 'fieldHint', say('导出包含此身份的草稿、原稿和对话及本机偏好。导入使用同一学习身份；设备偏好会恢复，已有身份级设置、草稿与原稿保留。重新打开相关页面后沿用原同步流程。登录凭据、待提交请求和可重新获取的缓存不进入备份。',
      'Backups contain this identity’s drafts, drawings and conversations plus device preferences. Restore with the same learning identity; device preferences are restored and existing identity-specific settings, drafts and drawings are preserved. Reopen the relevant pages to use the usual sync flow. Sign-in credentials, pending requests and rebuildable caches are excluded.')));
  const size = node('p', 'fieldHint');
  try {
    const count = storageEntries(localStorage, 'local', scope).length, sessionCount = storageEntries(sessionStorage, 'session', scope).length;
    browser.append(node('p', 'fieldHint', say(`当前可备份的网页存储项目：本地 ${count} 项，当前标签页 ${sessionCount} 项。`,
      `Backup-ready web storage entries: ${count} local, ${sessionCount} in this tab.`)));
  } catch { browser.append(node('p', 'fieldHint', say('浏览器未允许读取网页存储。', 'Web storage is unavailable.'))); }
  browser.append(size);
  const archive = node('section', 'profileForm localDataSection');
  archive.append(node('h2', '', say('白板归档文件夹', 'Whiteboard archive folder')),
    node('p', '', say('白板保存的 PNG 和原稿文件独立于浏览器中的实时绘图草稿。此归档属于当前设备，可能包含此设备上多个学习身份的白板文件。',
      'Saved whiteboard PNGs and drawing files are separate from live drawing drafts. This archive belongs to this device and may include drawings from multiple learning identities.')));
  const archiveLocation = node('p', 'fieldHint', say('正在读取位置…', 'Reading location…'));
  archive.append(archiveLocation);
  const chooser = node('select'); chooser.setAttribute('aria-label', say('白板归档位置', 'Whiteboard archive location'));
  let selectedDirectory;
  const internal = node('option', '', say('浏览器内部文件系统（OPFS）', 'Browser private file system (OPFS)')); internal.value = 'internal'; chooser.append(internal);
  const listing = node('div', 'localDataFiles'); listing.hidden = true;
  archive.append(chooser);
  page.append(browser, archive, status);
  const buttons = [];
  function button(label, fn) {
    const control = node('button', 'secondaryButton', label); control.type = 'button';
    control.onclick = fn; buttons.push(control); return control;
  }
  let busy = false;
  function controls(disabled) { busy = disabled; for (const control of buttons) control.disabled = disabled; chooser.disabled = disabled; }
  async function run(work) {
    if (busy || !active()) return;
    controls(true); status.textContent = say('正在处理…', 'Working…');
    try { await work(); }
    catch (error) {
      if (!active()) return;
      const messages = {
        scope: say('备份与当前学习身份或服务不一致。', 'The backup belongs to another learning identity or service.'),
        invalid: say('备份格式无效或包含不支持的数据。', 'Invalid backup format or unsupported data.'),
        too_large: say('文件超过 96 MB，请分开保存归档文件。', 'The file exceeds 96 MB. Save archive files separately.'),
        unavailable: say('此浏览器不支持此存储位置，或文件夹访问未获授权。', 'This browser does not support this location, or folder access was not granted.'),
      };
      status.textContent = messages[error.message] || say('操作未完成。已保存的内容可以保留，请检查访问权限、存储空间或文件格式后重试。',
        'Operation incomplete. Saved content is preserved. Check access, storage space or the file format and retry.');
    } finally { if (active()) controls(false); }
  }
  function saveJSON(data, name) {
    if (!active()) return;
    const blob = new Blob([JSON.stringify(data)], {type: 'application/json'});
    if (blob.size > archiveBackupLimit) throw Error('too_large');
    download(blob, `${name}-${new Date().toISOString().slice(0, 10)}.json`);
    status.textContent = say('备份文件已生成。请在浏览器下载记录中查看。', 'Backup created. Find it in your browser’s downloads.');
  }
  function filePicker(callback) {
    const input = node('input'); input.type = 'file'; input.accept = '.json,application/json';
    input.onchange = () => { const file = input.files?.[0]; if (file) void run(() => callback(file)); };
    input.click();
  }
  async function readBackup(file) {
    if (file.size > archiveBackupLimit) throw Error('too_large');
    try { return JSON.parse(await file.text()); } catch { throw Error('invalid'); }
  }
  function imported({imported, skipped}) {
    status.textContent = say(`已导入 ${imported} 项，保留 ${skipped} 项已有内容。重新打开页面后使用恢复的数据。`,
      `Imported ${imported} items; kept ${skipped} existing items. Reopen the page to use restored data.`);
  }
  const browserActions = node('div', 'localDataActions');
  browserActions.append(button(say('导出浏览器数据', 'Export browser data'), () => run(async () => {
    if (!scope.learner) throw Error('scope');
    saveJSON(await collectLocalData(scope), 'GraspMemoEdu-local-data');
  })), button(say('导入浏览器数据', 'Import browser data'), () => filePicker(async file => {
    const data = validateLocalData(await readBackup(file), scope);
    if (!active() || !confirm(say(`导入 ${entryCount(data)} 项本地数据？已有草稿与原稿将保留。`,
      `Restore ${entryCount(data)} local items? Existing drafts and drawings will be kept.`))) { status.textContent = ''; return; }
    imported(await importLocalData(data, scope, {active}));
    document.dispatchEvent(new Event('local-data-restored'));
  })));
  browser.append(browserActions);
  async function root(mode = 'read') {
    if (chooser.value === 'external') {
      if (!selectedDirectory || await selectedDirectory.requestPermission({mode}) !== 'granted') throw Error('unavailable');
      return selectedDirectory;
    }
    const directory = await navigator.storage?.getDirectory?.();
    if (!directory) throw Error('unavailable');
    return directory;
  }
  const archiveActions = node('div', 'localDataActions');
  let pendingArchive, systemFolderButton;
  const confirmArchive = button(say('确认导入到所选文件夹', 'Confirm import into selected folder'), () => run(async () => {
    if (!pendingArchive) return;
    const questions = pendingArchive;
    imported(await importWhiteboardArchive(await root('readwrite'), questions, active));
    pendingArchive = null; confirmArchive.hidden = true; listing.hidden = true;
  }));
  confirmArchive.hidden = true;
  archiveActions.append(button(say('打开文件夹', 'Open folder'), () => run(async () => {
    const files = await archiveFiles(await root());
    if (!active()) return;
    listing.hidden = false; listing.replaceChildren();
    if (!files.length) listing.append(node('p', 'fieldHint', say('此处还没有白板归档。', 'There are no archived whiteboards here yet.')));
    for (const {path, file} of files) {
      const row = node('div', 'localDataFile'); row.append(node('span', '', path));
      const get = node('button', 'textButton', say('下载', 'Download')); get.type = 'button'; get.onclick = () => download(file, file.name);
      row.append(get); listing.append(row);
    }
    status.textContent = say(`共 ${files.length} 个文件。`, `${files.length} files.`);
  })), button(say('导出归档', 'Export archive'), () => run(async () => {
    saveJSON(await exportWhiteboardArchive(await root()), 'GraspMemoEdu-whiteboard-archive');
  })), button(say('导入归档', 'Import archive'), () => filePicker(async file => {
    const questions = validateWhiteboardArchive(await readBackup(file));
    if (!active()) return;
    // A system-directory permission prompt requires a fresh user activation.
    // Let the user choose the file first, then explicitly restore to that folder.
    if (chooser.value === 'external') {
      pendingArchive = questions; confirmArchive.hidden = false;
      status.textContent = say('备份已验证。点击确认导入，为目标文件夹授予写入权限。',
        'Backup validated. Confirm import to grant write access to the destination folder.');
      return;
    }
    if (!confirm(say('恢复归档文件到所选位置？已有白板归档将保留。', 'Restore files to the selected location? Existing archives will be kept.'))) {status.textContent = ''; return;}
    imported(await importWhiteboardArchive(await root('readwrite'), questions, active));
    listing.hidden = true;
  })), confirmArchive);
  archive.append(archiveActions, listing);
  chooser.onchange = () => {
    listing.hidden = true; status.textContent = ''; pendingArchive = null; confirmArchive.hidden = true;
    if (systemFolderButton) systemFolderButton.hidden = chooser.value !== 'external';
  };
  void whiteboardArchiveLocation().then(({directory, label}) => {
    if (!active()) return;
    selectedDirectory = directory;
    archiveLocation.textContent = say(`当前归档位置：${directory ? label : '浏览器内部文件系统（OPFS）'}/GraspMemoEdu-Whiteboards`, `Current archive location: ${label}/GraspMemoEdu-Whiteboards`);
    if (directory) {
      const external = node('option', '', `${label}/GraspMemoEdu-Whiteboards`); external.value = 'external'; chooser.append(external); chooser.value = 'external';
      if (window.showDirectoryPicker) {
        systemFolderButton = button(say('在系统文件夹选择器中查看', 'View in system folder picker'), () => run(async () => {
          try { await window.showDirectoryPicker({startIn: selectedDirectory, mode: 'read'}); }
          catch (error) { if (error.name !== 'AbortError') throw error; }
          status.textContent = '';
        }));
        archiveActions.append(systemFolderButton);
      }
    }
  }).catch(() => { archiveLocation.textContent = say('无法读取归档位置。', 'Could not read the archive location.'); });
  void navigator.storage?.estimate?.().then(({usage, quota}) => {
    if (active() && Number.isFinite(usage)) size.textContent = say(`当前网站来源的浏览器存储约 ${(usage / 1048576).toFixed(1)} MB（含缓存）。`,
      `Browser storage for this origin: about ${(usage / 1048576).toFixed(1)} MB (including caches).`);
  }).catch(() => {});
  return page;
}
