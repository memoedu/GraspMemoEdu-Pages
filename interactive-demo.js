const player = new URL('./vendor/easy-vibe/index.html', import.meta.url);
const version = new URL(import.meta.url).searchParams.get('v');
if (version) player.searchParams.set('v', version);
const frameSelector = 'iframe.interactiveDemoFrame';
const topicRoute = /^#\/subjects\/cs\/topic\/easy-vibe-[a-z0-9-]+$/;
let listening = false;

export function demoIdentifier(source) {
  const identifier = source.trim();
  return /^[A-Za-z][A-Za-z0-9-]{0,119}$/.test(identifier) ? identifier : null;
}

export function mountInteractiveDemos(root) {
  const placeholders = root.querySelectorAll('div[data-interactive-demo]');
  if (!placeholders.length) return;
  if (!listening) {
    listening = true;
    window.addEventListener('message', ({origin, source, data}) => {
      if (origin !== 'null' || !data || typeof data.type !== 'string') return;
      const frame = [...document.querySelectorAll(frameSelector)].find(item => item.contentWindow === source);
      if (!frame) return;
      if (data.type === 'graspmemoedu:demo-height' && Number.isFinite(data.height)) {
        frame.style.height = `${Math.max(48, Math.min(12000, Math.ceil(data.height)))}px`;
      } else if (data.type === 'graspmemoedu:demo-topic' && typeof data.route === 'string' && topicRoute.test(data.route)) {
        window.location.hash = data.route;
      }
    });
  }
  for (const placeholder of placeholders) {
    const id = demoIdentifier(placeholder.dataset.interactiveDemo);
    if (!id || placeholder.querySelector(frameSelector)) continue;
    const frame = document.createElement('iframe');
    const url = new URL(player);
    url.searchParams.set('demo', id);
    frame.className = 'interactiveDemoFrame';
    frame.title = `交互演示 · ${id}`;
    frame.loading = 'lazy';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.src = url;
    placeholder.append(frame);
  }
}
