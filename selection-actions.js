const surfaces = new Map();

export function selectionActions(name, order, className = 'clipperActions', canShow = () => true) {
  const element = document.createElement('div');
  element.className = className;
  element.dataset.selectionActions = name;
  element.setAttribute('role', 'group');
  element.hidden = true;
  element.addEventListener('pointerdown', event => event.preventDefault());
  document.body.append(element);
  const surface = {element, order, canShow};
  surfaces.set(element, surface);
  return {
    element,
    place(rect, alignRight = false) {
      surface.rect = rect;
      surface.alignRight = alignRight;
      layout();
    },
  };
}

function layout() {
  const visible = [...surfaces.values()].filter(({element, rect, canShow}) => {
    element.hidden = !element.childElementCount || !rect || !canShow() || rect.bottom <= 0 ||
      rect.top >= innerHeight || (!rect.width && !rect.height);
    return !element.hidden;
  }).sort((a, b) => a.order - b.order);
  if (!visible.length) return;
  const {rect, alignRight} = visible[0];
  const gap = 5;
  const height = visible.reduce((sum, {element}) => sum + element.offsetHeight, 0) + gap * (visible.length - 1);
  const width = document.documentElement.clientWidth;
  let top = Math.max(6, Math.min(innerHeight - height - 6,
    rect.bottom + height + 12 <= innerHeight ? rect.bottom + 6 : rect.top - height - 6));
  for (const {element} of visible) {
    const anchor = alignRight ? rect.right - element.offsetWidth : rect.left;
    element.style.left = Math.max(8, Math.min(anchor, width - element.offsetWidth - 8)) + 'px';
    element.style.top = top + 'px';
    top += element.offsetHeight + gap;
  }
}
