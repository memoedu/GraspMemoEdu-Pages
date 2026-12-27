const narrowDock = globalThis.matchMedia?.('(width < 1100px)');
const docked = new Set();
let sidebarId = 0;

function layoutDock() {
  for (const side of ['left', 'right']) {
    const sidebar = [...docked].find(item => item.side === side);
    const width = sidebar ? `calc(${sidebar.width}% + var(--tool-sidebar-gutter) + 12px)` : '0px';
    document.body.style.setProperty(`--tool-sidebar-${side}-space`, width);
  }
  const active = docked.values().next().value;
  document.body.style.setProperty('--tool-sidebar-visible-height', active?.mobileHeight || '0px');
  document.body.classList.toggle('toolSidebarDockOpen', docked.size > 0);
}

narrowDock?.addEventListener('change', () => {
  if (narrowDock.matches && docked.size > 1) docked.values().next().value.dismiss();
  for (const sidebar of docked) sidebar.render();
});

export function bindSplitDivider(divider, {position, bounds, span, resize, onResize}) {
  const stacked = () => divider.getAttribute('aria-orientation') === 'horizontal';
  const coordinate = event => stacked() ? event.clientY : event.clientX;
  let drag;
  function flush() {
    drag.frame = 0;
    if (drag.stacked === stacked() && drag.length > 0 && drag.latest !== undefined)
      resize(drag.position + 100 * (drag.latest - drag.start) / drag.length);
  }
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.frame) {
      cancelAnimationFrame(drag.frame);
      flush();
    }
    drag = undefined;
    divider.classList.remove('dragging');
    onResize?.();
  }
  divider.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    divider.focus({preventScroll: true});
    divider.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, start: coordinate(event), position: position(), stacked: stacked(), length: span()};
    divider.classList.add('dragging');
  });
  divider.addEventListener('pointermove', event => {
    if (!drag || drag.stacked !== stacked() || !divider.hasPointerCapture(event.pointerId)) return;
    drag.latest = coordinate(event);
    drag.frame ||= requestAnimationFrame(flush);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    divider.addEventListener(type, finish);
  divider.addEventListener('keydown', event => {
    const [min, max] = bounds();
    const previous = stacked() ? 'ArrowUp' : 'ArrowLeft';
    const next = stacked() ? 'ArrowDown' : 'ArrowRight';
    const value = {[previous]: position() - 2, [next]: position() + 2, Home: min, End: max}[event.key];
    if (typeof value !== 'number') return;
    event.preventDefault();
    resize(value);
    onResize?.();
  });
}

export function createToolSidebar({panel, local, workspace, dockParent = document.body,
  preference = {}, onDismiss, compact = false, onResize}) {
  const divider = document.createElement('div');
  divider.className = 'toolSidebarDivider';
  divider.tabIndex = 0;
  divider.setAttribute('role', 'separator');
  panel.id ||= 'toolSidebarPanel-' + ++sidebarId;
  divider.setAttribute('aria-controls', panel.id);

  const swap = document.createElement('button');
  swap.type = 'button';
  swap.className = 'secondaryButton toolSidebarSwap';
  swap.setAttribute('aria-controls', panel.id);

  const host = workspace || document.createElement('div');
  if (!workspace) {
    host.className = 'toolSidebarDock';
    host.hidden = true;
    host.append(divider, panel);
    dockParent.append(host);
  }
  let vertical, mobileClearance = 0;
  const sidebar = {
    get side() { return preference.side || 'right'; },
    set side(value) { preference.side = value; },
    get width() { return Math.min(preference.width ?? (workspace ? 45 : 30), maxWidth()); },
    get mobileHeight() {
      return `max(0px, min(${preference.height ?? 72}dvh, calc(100dvh - max(var(--site-header-height, 50px), ${mobileClearance}px) - 16px)))`;
    },
    dismiss: onDismiss,
    render,
  };
  const opposite = () => sidebar.side === 'left' ? 'right' : 'left';
  const other = () => [...docked].find(item => item !== sidebar);
  const maxWidth = () => !workspace && docked.size > 1 ? 40 : 70;
  const reversed = () => vertical ? !workspace || sidebar.side === 'right' : sidebar.side === 'right';
  const maxHeight = () => !workspace && mobileClearance
    ? Math.max(30, Math.min(85, Math.floor(100 * (innerHeight - mobileClearance - 16) / innerHeight))) : 85;
  const bounds = () => vertical ? [30, maxHeight()] : [30, maxWidth()];
  const positionBounds = () => {
    const [min, max] = bounds();
    return reversed() ? [100 - max, 100 - min] : [min, max];
  };
  const share = () => vertical ? Math.min(preference.height ?? (workspace ? 66 : 72), maxHeight()) : sidebar.width;
  const position = () => reversed() ? 100 - share() : share();

  function render() {
    if (!workspace) vertical = narrowDock.matches;
    const [min, max] = positionBounds();
    divider.setAttribute('aria-orientation', vertical ? 'horizontal' : 'vertical');
    divider.setAttribute('aria-valuemin', String(min));
    divider.setAttribute('aria-valuemax', String(max));
    divider.setAttribute('aria-valuenow', String(position()));
    host.style.setProperty('--tool-sidebar-height', (preference.height ?? (workspace ? 66 : 72)) + 'dvh');
    if (workspace) {
      const left = sidebar.side === 'left' ? sidebar.width : 100 - sidebar.width;
      host.style.setProperty('--tool-sidebar-left', left + 'fr');
      host.style.setProperty('--tool-sidebar-right', (100 - left) + 'fr');
      host.classList.toggle('whiteboardFirst', sidebar.side === 'left');
      host.classList.toggle('toolSidebarStacked', vertical);
    } else {
      host.style.setProperty('--tool-sidebar-size', sidebar.width + '%');
      host.dataset.side = sidebar.side;
      layoutDock();
    }
  }

  function resize(value) {
    const [min, max] = bounds();
    const size = Math.min(max, Math.max(min, Math.round((reversed() ? 100 - value : value) * 100) / 100));
    if (share() === size) return;
    preference[vertical ? 'height' : 'width'] = size;
    render();
  }
  function refreshLabels() {
    divider.setAttribute('aria-label', local('调整侧栏比例', 'Resize sidebar'));
    const name = local('交换位置', 'Swap sides');
    swap.setAttribute('aria-label', name);
    swap.title = name;
    if (!swap.classList.contains('inkTool')) swap.textContent = compact ? '⇄' : name;
  }
  refreshLabels();
  swap.addEventListener('click', () => {
    if (!workspace && other()) other().side = sidebar.side;
    sidebar.side = opposite();
    if (!workspace) other()?.render();
    render();
  });
  bindSplitDivider(divider, {position, bounds: positionBounds, resize,
    span: () => vertical ? innerHeight : (workspace || document.body).clientWidth,
    onResize: () => onResize?.(preference)});
  const observer = workspace && new ResizeObserver(([entry]) => {
    vertical = entry.contentRect.width <= 760;
    render();
  });
  return {
    divider, swap, refreshLabels,
    show(visible) {
      if (workspace) {
        vertical = workspace.clientWidth <= 760;
        if (visible) observer.observe(workspace);
        else observer.disconnect();
        divider.hidden = panel.hidden = !visible;
        render();
        return;
      }
      if (visible && !docked.has(sidebar)) {
        const peer = other();
        const sameSide = [...docked].find(item => item.side === sidebar.side);
        if (narrowDock.matches) peer?.dismiss();
        else if (sameSide && docked.size > 1) sameSide.dismiss();
        else if (sameSide) sidebar.side = opposite();
        docked.add(sidebar);
      } else if (!visible) docked.delete(sidebar);
      host.hidden = !visible;
      other()?.render();
      render();
    },
    remove() {
      if (workspace) {
        observer.disconnect();
        divider.remove();
        return;
      }
      docked.delete(sidebar);
      host.remove();
      other()?.render();
      layoutDock();
    },
    setMobileClearance(value) {
      mobileClearance = value;
      render();
    },
  };
}
