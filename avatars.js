import {t} from './i18n.js?v=080462606425a442';

// The order here matches the two sprite sheets. Only the original animals seed guest defaults.
const animals = ['cat', 'rabbit', 'bear', 'penguin', 'fox', 'frog', 'duck', 'panda', 'lamb', 'dog'];
const zine = [
  'bus-dog', 'fishbone-cat', 'overtime', 'antenna', 'goldfish', 'crab',
  'hotline', 'breeze', 'milk', 'seal', 'drizzle', 'alien',
  'noodles', 'gum', 'laundry', 'night-owl', 'roller', 'pause',
];
const endpoint = 'profile/avatar';
const element = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text) el.textContent = text;
  return el;
};

function picture(value) {
  if (value.photo) {
    const img = element('img', 'avatarPhoto');
    img.alt = '';
    img.src = 'data:image/jpeg;base64,' + value.photo;
    return img;
  }
  const illustrated = zine.includes(value.preset);
  const sheet = illustrated ? zine : animals;
  const columns = illustrated ? 6 : 5;
  const index = Math.max(0, sheet.indexOf(value.preset));
  const tile = element('span', illustrated ? 'avatarTile avatarZine' : 'avatarTile');
  const x = (index % columns) * 100 / (columns - 1);
  const y = Math.floor(index / columns) * 100 / (sheet.length / columns - 1);
  tile.style.backgroundPosition = x + '% ' + y + '%';
  tile.dataset.preset = value.preset;
  return tile;
}

function guestAvatar(key, id) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (animals.includes(value?.preset) || zine.includes(value?.preset)) return {preset: value.preset};
    if (typeof value?.photo === 'string' && value.photo.length <= 64000 && value.photo.startsWith('/9j/'))
      return {photo: value.photo};
  } catch { /* Storage may be disabled. The random guest UUID is stable for this session. */ }
  return {preset: animals[parseInt(id.slice(-8), 16) % animals.length] || animals[0]};
}

// Keep the original bitmap local. Only the square shown in the preview is encoded.
function cropPhoto(bitmap, preview, controls) {
  const canvas = element('canvas');
  canvas.width = canvas.height = 256;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', t('avatar.drag'));
  const ctx = canvas.getContext('2d');
  const zoom = element('input');
  zoom.type = 'range'; zoom.min = '1'; zoom.max = '3'; zoom.step = '0.01'; zoom.value = '1';
  zoom.setAttribute('aria-label', t('avatar.zoom'));
  const label = element('label', 'avatarZoom', t('avatar.zoom'));
  label.append(zoom);
  let x = 0, y = 0, drag;
  function draw(dx = 0, dy = 0) {
    const scale = 256 * Number(zoom.value) / Math.min(bitmap.width, bitmap.height);
    const width = bitmap.width * scale, height = bitmap.height * scale;
    const clamp = (n, size) => Math.max((256 - size) / 2, Math.min((size - 256) / 2, n));
    x = clamp(x + dx, width); y = clamp(y + dy, height);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(bitmap, (256 - width) / 2 + x, (256 - height) / 2 + y, width, height);
  }
  zoom.oninput = () => draw();
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  };
  canvas.onpointermove = e => {
    if (drag?.pointerId !== e.pointerId) return;
    const scale = 256 / canvas.clientWidth;
    draw((e.clientX - drag.clientX) * scale, (e.clientY - drag.clientY) * scale);
    drag = e;
  };
  canvas.onlostpointercapture = () => { drag = null; };
  canvas.onkeydown = e => {
    const delta = {ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6]}[e.key];
    if (delta) { e.preventDefault(); draw(...delta); }
  };
  draw();
  preview.replaceChildren(canvas);
  controls.replaceChildren(label);
  return () => {
    for (const quality of [.91, .8, .65]) {
      const photo = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (photo && photo.length <= 64000) return {photo};
    }
    throw Error('avatar_size');
  };
}

function openEditor(initial, guest, save, onClose) {
  const dialog = element('dialog', 'avatarDialog');
  const title = element('h2', '', t('avatar.change'));
  title.id = 'avatarTitle';
  dialog.setAttribute('aria-labelledby', title.id);
  const info = element('p', '', t(guest ? 'avatar.guest' : 'avatar.account'));
  const preview = element('div', 'avatarPreview');
  const upload = element('button', '', t('avatar.upload'));
  const file = element('input');
  file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; file.hidden = true;
  const hint = element('p', '', t('avatar.types'));
  const row = element('div', 'avatarPreviewRow'), tools = element('div'), controls = element('div');
  tools.append(upload, file, hint);
  row.append(preview, tools);
  const error = element('p', 'avatarError');
  error.setAttribute('role', 'alert');
  const gallery = element('div', 'avatarGallery');
  const options = new Map();
  const cancel = element('button', '', t('avatar.cancel'));
  const submit = element('button', 'avatarSave', t('avatar.save'));
  const actions = element('div', 'avatarActions');
  actions.append(cancel, submit);
  dialog.append(title, info, row, controls, error, gallery, actions);

  let bitmap, pending = 0, value, encode, saving = false;
  function mark(preset) {
    for (const [key, button] of options)
      button.setAttribute('aria-pressed', String(key === preset));
  }
  function select(next) {
    pending++;
    bitmap?.close(); bitmap = encode = null;
    value = next;
    controls.replaceChildren();
    hint.textContent = t('avatar.types');
    error.textContent = '';
    preview.replaceChildren(picture(next));
    mark(next.preset);
    submit.disabled = next.preset === initial.preset;
  }
  for (const [label, group] of [['avatar.animals', animals], ['avatar.zine', zine]]) {
    const heading = element('strong', 'avatarGroup', t(label));
    heading.append(element('span', '', String(group.length)));
    const grid = element('div', group === zine ? 'avatarGrid avatarZineGrid' : 'avatarGrid');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', t(label));
    for (const preset of group) {
      const button = element('button', 'avatarOption');
      button.title = t('avatar.' + preset);
      button.setAttribute('aria-label', button.title);
      button.append(picture({preset}));
      button.onclick = () => select({preset});
      options.set(preset, button);
      grid.append(button);
    }
    gallery.append(heading, grid);
  }
  select(initial);
  upload.onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    const ticket = ++pending;
    submit.disabled = true;
    error.textContent = '';
    try {
      if (!file.accept.split(',').includes(selected.type) || selected.size > 10 * 1024 * 1024) throw Error('format');
      const next = await createImageBitmap(selected);
      if (ticket !== pending || !dialog.open) { next.close(); return; }
      bitmap?.close(); bitmap = next;
      encode = cropPhoto(bitmap, preview, controls);
      hint.textContent = t('avatar.drag');
      mark(null);
      submit.disabled = false;
    } catch {
      if (ticket !== pending || !dialog.open) return;
      select(initial);
      error.textContent = t('avatar.invalid');
    }
  };
  dialog.oncancel = e => { if (saving) e.preventDefault(); };
  dialog.onclose = () => { pending++; bitmap?.close(); dialog.remove(); onClose(); };
  cancel.onclick = () => dialog.close();
  submit.onclick = async () => {
    if (saving) return;
    saving = true;
    dialog.inert = true;
    submit.textContent = t('avatar.saving');
    try {
      await save(encode ? encode() : value);
      dialog.close();
    } catch {
      error.textContent = t('avatar.failed');
    } finally {
      saving = false;
      dialog.inert = false;
      submit.textContent = t('avatar.save');
    }
  };
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function createAvatarMenu(bridge, hideMenu) {
  const button = document.getElementById('userMenuButton');
  const change = document.getElementById('changeAvatar');
  let session = null, editor;
  function render(owner, value) {
    if (owner !== session || (owner.value && owner.value.preset === value.preset && owner.value.photo === value.photo)) return;
    owner.value = value;
    button.replaceChildren(picture(value));
  }
  async function load(owner) {
    if (owner.guest) return render(owner, guestAvatar(owner.key, owner.id));
    const previous = owner.value;
    owner.loading ??= bridge.request(endpoint).then(value => {
      if (owner.value === previous) render(owner, value);
    })
      .finally(() => { owner.loading = null; });
    await owner.loading;
  }
  change.addEventListener('click', async () => {
    const owner = session;
    if (!owner || editor) return;
    hideMenu();
    try {
      if (!owner.value) await load(owner);
    } catch {
      if (session === owner) window.alert(t('avatar.readFailed'));
      return;
    }
    if (owner !== session || editor) return;
    editor = openEditor(owner.value, owner.guest, async value => {
      if (owner !== session || owner.id !== bridge.getAccess()?.learner_id) throw Error('identity_changed');
      if (owner.guest) localStorage.setItem(owner.key, JSON.stringify(value));
      else value = await bridge.request(endpoint, {method: 'POST', body: value});
      render(owner, value);
    }, () => { editor = null; hideMenu(); });
  });
  return {
    display(access, fallback, picture) {
      const id = access?.learner_id;
      const key = id && 'avatar:' + (bridge.getApiOrigin?.() || location.origin) + ':' + id;
      if (session && key === session.key) {
        if (!session.guest && picture) render(session, picture);
        return;
      }
      editor?.close();
      button.textContent = fallback;
      change.hidden = !id;
      session = id ? {key, id, guest: access.role === 'guest'} : null;
      // Loading a picture never blocks a lesson. Opening the menu retries a failed read.
      if (session && !session.guest && picture) render(session, picture);
      else if (session) void load(session).catch(() => {});
    }
  };
}
