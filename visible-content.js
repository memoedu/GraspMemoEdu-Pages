export function createVisibleContent(signal, {rootMargin = '240px 0px'} = {}) {
  const pending = new Map();
  function run(node) {
    const render = pending.get(node);
    pending.delete(node);
    if (!signal.aborted && node.isConnected) render?.();
  }

  const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      run(target);
    }
  }, {rootMargin}) : null;

  signal.addEventListener('abort', () => {
    observer?.disconnect();
    pending.clear();
  }, {once: true});

  return (node, render) => {
    if (signal.aborted) return;
    pending.set(node, render);
    if (observer) observer.observe(node);
    else requestAnimationFrame(() => run(node));
  };
}
