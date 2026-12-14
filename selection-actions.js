const layer = document.createElement('div');
layer.className = 'selectionActionStack';
layer.hidden = true;
const surfaces = [];

export function selectionActions(name, order, className = 'clipperActions', canShow = () => true) {
  const element = document.createElement('div');
  element.className = className;
  element.dataset.selectionActions = name;
  element.setAttribute('role', 'group');
  element.hidden = true;
  element.addEventListener('pointerdown', event => event.preventDefault());
  if (!layer.isConnected) document.body.append(layer);
  const surface = {element, order, canShow};
  surfaces.push(surface);
  surfaces.sort((a, b) => a.order - b.order);
  const next = surfaces[surfaces.indexOf(surface) + 1];
  layer.insertBefore(element, next?.element ?? null);
  return {
    element,
    clear() {
      surface.rect = null;
      layout();
    },
    place(rect, alignRight = false) {
      surface.rect = rect;
      surface.alignRight = alignRight;
      layout();
    },
  };
}

function layout() {
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
  const width = Math.min(viewport?.width ?? innerWidth, document.documentElement.clientWidth);
  const height = Math.min(viewport?.height ?? innerHeight, document.documentElement.clientHeight);
  const right = left + width, bottom = top + height;
  const visible = surfaces.filter(({element, rect, canShow}) => {
    element.hidden = !element.childElementCount || !rect || !canShow() || rect.bottom <= top ||
      rect.top >= bottom || rect.right <= left || rect.left >= right || (!rect.width && !rect.height);
    return !element.hidden;
  });
  layer.hidden = !visible.length;
  if (!visible.length) return;

  const sideInset = 8, edgeInset = 6;
  const {rect, alignRight} = visible[0];
  layer.style.alignItems = alignRight ? 'flex-end' : 'flex-start';
  layer.style.maxWidth = Math.max(0, width - 2 * sideInset) + 'px';
  layer.style.maxHeight = Math.max(0, height - 2 * edgeInset) + 'px';
  const size = layer.getBoundingClientRect();
  const above = rect.top - edgeInset - size.height;
  const below = rect.bottom + edgeInset;
  const y = below + size.height <= bottom - edgeInset || rect.top - top < bottom - rect.bottom ? below : above;
  const x = alignRight ? rect.right - size.width : rect.left;
  layer.style.left = Math.max(left + sideInset, Math.min(x, right - sideInset - size.width)) + 'px';
  layer.style.top = Math.max(top + edgeInset, Math.min(y, bottom - edgeInset - size.height)) + 'px';
  layer.style.overflowY = layer.scrollHeight > layer.clientHeight ? 'auto' : '';
}

window.visualViewport?.addEventListener('resize', layout);
window.visualViewport?.addEventListener('scroll', layout);
