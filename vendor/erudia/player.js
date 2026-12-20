// Specs and histogram sampler are from Erudia's frozen Information course.
// The original probes are delivered through the native Lesson question controls.
const demos = {
  ErudiaBinaryEntropy: {
    kind: 'plot', title: 'H(p) for a biased coin', exprs: ['-x*log(x,2) - (1-x)*log(1-x,2)'],
    xRange: [0, 1], yRange: [0, 1.1],
  },
  ErudiaSourceHistogram: {
    kind: 'histogram', title: 'lopsided 4-symbol source', xRange: [-.5, 3.5], bins: 4, n: 500,
    samples: () => {
      const draw = Math.random();
      return draw < .7 ? 0 : draw < .85 ? 1 : draw < .95 ? 2 : 3;
    },
  },
};

const mount = document.querySelector('#demo');
const id = new URLSearchParams(location.search).get('demo');
const spec = Object.hasOwn(demos, id) ? demos[id] : null;
window.NUM.escHtml = text => {
  const element = document.createElement('span');
  element.textContent = text;
  return element.innerHTML;
};

if (spec) window.NUM.visual(mount, spec);
if (mount.querySelector('svg')) {
  mount.dataset.ready = id;
} else {
  mount.setAttribute('role', 'status');
  mount.textContent = '互动演示暂时无法显示。';
}
if (spec?.kind === 'histogram') {
  const scale = [...mount.querySelectorAll('button')].find(button => button.textContent === '10× more');
  let increases = 0;
  scale?.addEventListener('click', () => {
    if (++increases === 2) scale.disabled = true;
  });
}
const reportHeight = () => parent.postMessage({type: 'graspmemoedu:demo-height', height: mount.offsetHeight}, '*');
new ResizeObserver(reportHeight).observe(mount);
reportHeight();
