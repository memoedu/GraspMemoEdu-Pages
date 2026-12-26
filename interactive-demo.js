const players = {
  easyVibe: './vendor/easy-vibe/index.html',
  erudia: './vendor/erudia/index.html',
};
const erudiaDemos = new Set(['ErudiaBinaryEntropy', 'ErudiaSourceHistogram', 'ErudiaMLLineLab', 'ErudiaMLDescentLab']);
const version = new URL(import.meta.url).searchParams.get('v');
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
      } else if (frame.dataset.demoProvider === 'easyVibe' && data.type === 'graspmemoedu:demo-topic'
          && typeof data.route === 'string' && topicRoute.test(data.route)) {
        window.location.hash = data.route;
      }
    });
  }
  for (const placeholder of placeholders) {
    const id = demoIdentifier(placeholder.dataset.interactiveDemo);
    if (!id || placeholder.querySelector(frameSelector)) continue;
    const frame = document.createElement('iframe');
    const provider = erudiaDemos.has(id) ? 'erudia' : 'easyVibe';
    const url = new URL(players[provider], import.meta.url);
    if (version) url.searchParams.set('v', version);
    url.searchParams.set('demo', id);
    if (provider === 'erudia' && placeholder.dataset.interactiveConfig) {
      url.hash = encodeURIComponent(placeholder.dataset.interactiveConfig);
    }
    frame.className = 'interactiveDemoFrame';
    frame.dataset.demoProvider = provider;
    frame.title = `交互演示 · ${id}`;
    frame.loading = 'lazy';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.referrerPolicy = 'no-referrer';
    frame.src = url;
    placeholder.append(frame);
  }
}

// Supplemental diagrams depend only on the block the reader has already received.
// Fingerprints are lookup keys, never authorization. No course catalogue is bundled.
const placements = new Map([
  ['44d8bef4f57f866db6b63171cc2dc18d', [-1, '布洛赫球面与拉比进动']],
  ['3052ecd8324a0bc33eebe3b8aa0df886', [0, '拉格朗日对偶的几何解释']],
  ['a536910a56ce980e9b83845c99b6064e', [1, 'Hahn 回波与静态失谐']],
  ['e0d5c34af91a01b8dff17f77d913f48b', [2, 'PCA 与投影方差']],
  ['f7027266df993de95532891ea2553c33', [2, 'PCA 与投影方差', true]],
  ['73fc4837cc9d40cf75874e8ffa707847', [3, 'Curie–Weiss 平均场分岔']],
  ['4bb678929d0fe6f1da4eac519bbc1a82', [4, 'Lasso 与 Ridge 的几何区别']],
  ['1bfaa5096c47fd999e1b366f714d6cc1', [5, '二维奇异值分解']],
  ['1be5aba748801e9ffee328181096ed5e', [6, '显式 Euler 步长与稳定性']],
  ['030f421bb69f209e2e0fae820ed3ed1d', [7, '双环、刚杆与速度投影']],
  ['5c694309af96d268c2ff21340e2662be', [7, '双环、刚杆与速度投影']],
  ['c49c085b11bd62efa64f3eeb4086cc5c', [8, '税负归宿与供需弹性']],
  ['86052fd02685aa83a55457c42bcef1f9', [9, '元音构形与语谱图']],
  ['baad340a5588829a7034b8e33d711e31', [10, '任意子换基与编织次序']],
  ['80961ddcc577d352e8bbf8c0313f8306', [11, 'Rabi 扫频与 Ramsey 条纹']],
  ['c90ef1db9c63fb17d8dab2f3427241d1', [12, 'XY4 与脉冲误差']],
  ['a2f264833edee36ceae6737d9c40ee08', [13, '单比特门与旋转次序']],
  ['fc4119206e28cbcbb534ddff050bbdbe', [14, '纵向调制与边带']],
  ['c67639fa3fdcf45033da4afb999d7e2d', [15, '自旋玻璃的几何阻挫']],
  ['40d434fceb8ed2f8e00b6cb577e35032', [16, '驻作用量与路径变分']],
  ['d6b6d5488984f766b14e87a4453b7f70', [17, '开普勒轨道与中心势']],
  ['3d6dbf94229b0c4ed803dad960b76be5', [18, '简正模式与拍振']],
  ['0400348deedead6a8aa9fad9def89363', [19, '受迫振动与阻尼']],
  ['1bd1189112028a11f87c668ab002dfe5', [20, '刚体进动与章动']],
  ['5cead3e21e83812a9a6d5c3f55fde05e', [21, '勒让德变换的几何意义']],
  ['92b7ad3923b09e67ba6793fe64a9b759', [22, '相空间演化与刘维尔定理']],
  ['1e2de552d140576d00d5b097f5943bbe', [23, '洛伦兹变换与同时性']],
  ['be6c0ebbf511ed5d70189d7c763110d8', [24, '平行移动与曲率']],
  ['79205c4aa98eff1c8986c9788df25f49', [25, '潮汐力与测地偏离']],
  ['f90ddf698af1302fa2fee64b00646156', [26, '不等式约束与 KKT 条件']],
  ['009556d87b34e65e3cd40ad5c5a996b1', [27, '梯度下降与动量']],
  ['701caecccedb226027bc88b2c71ea2ef', [28, '特征向量和特征值']],
  ['6c94d3ae99dc3624044498c20080f03c', [29, '投影与 Gram–Schmidt 正交化']],
  ['208141272e1d4551f81b2cabe1684140', [30, '二次型与主轴']],
  ['af042dd066cadaffde48b7e3ac1ba7d3', [31, '样本均值的抽样分布']],
  ['902a101414d108778078fec543ab0d96', [32, '条件概率与参照总体']],
  ['05bc1450fdc22c12531e12152858fc02', [33, '联合分布、边缘与条件分布']],
  ['e92289f087e377acab9bbd9c35a89654', [33, '联合分布、边缘与条件分布', true]],
  ['d7b42a26aec04f88363e24bff8826deb', [34, '等值分数']],
  ['e07d341a640ae5eee7ef1fcd9c9d82a9', [35, '绝对值与距离']],
  ['4cdaaa4585c7357895ec29df7ea4932b', [36, '定积分换元']],
  ['e7b9a42957121ab26dbf566281f8024d', [37, '欧几里得算法']],
  ['58470229f5247f841dac0112fe3509f1', [38, '群作用与轨道分解']],
  ['9e5409bafd2e7fc98da914a45e3d16c2', [39, '纤维积与笛卡尔方块']],
  ['ab9ccd5ac7b231c850dcf6aee5f32166', [39, '纤维积与笛卡尔方块']],
  ['7789abac1627e52f0826b994063a44e1', [40, '层的局部相容与胶合']],
  ['5cdbf7cfa92e6cefd36ea3869b5748ab', [41, 'K-Means 的分配与更新']],
  ['541273492753246e98afe1a3a50ec8c9', [42, '支持向量与最大间隔']],
  ['1d6c11b6ef20714feb018d592fdbb26d', [42, '支持向量与最大间隔', true]],
  ['979d684964ba7ef97f8c39b39f7df156', [43, 'K 近邻的局部投票']],
  ['e4bf0a4dd2fb563eeed29c293fb96f98', [44, '分类阈值、ROC 与 PR']],
  ['2354e57bda61f506e80c25f48a9c5908', [45, '高斯混合模型与 EM']],
  ['dca5974222ef398202e2c6ae2a8f3b57', [46, '决策树连续特征切分']],
  ['c1281e80d91680c6cce0acc286f3a330', [47, '两层网络的反向传播']],
  ['78bf3cfbbe8fcb7ecfb3550e406a842b', [48, '自注意力与因果掩码']],
  ['8ddbbbd760663e6daec1d56abaab2817', [49, '液态神经元的有效时间常数']],
  ['4c24c2bef65efec8459935ad8f5f52ed', [50, 'BFS、DFS 与 Dijkstra']],
  ['61a24333e2817eacbe973b2579f4b122', [51, '最小生成树的两种构造']],
  ['596b9743502103d05e44cddaf4d6024e', [52, 'Git 合并与变基']],
  ['27daaaa0ca80cd1a6ee9b0a20d2bff41', [53, '递归与调用栈']],
  ['ca639d17ae0f0f676564b66f30d6d8f7', [54, '最高限价与短缺']],
  ['44597ad1a9cd853e3e6bbaecdd355452', [55, '收入效应与替代效应']],
  ['9759740d46f19855b1b7f3498d4827bd', [56, '需求冲击与供给冲击']],
  ['e8ab6b999e60ac8afe48381308a32c3c', [57, '辅音的发音部位与方式']],
  ['afff3b85c0e6e1f9a93feba5cd70bdaa', [58, '句法成分与替换检验']],
  ['5deb2a936cee4b92018a726a918b8032', [59, '语言谱系与波浪扩散']],
  ['5792ae54451d8fd4645a074b429524a8', [60, '日语自他动词与格助词']],
]);

const visualFrames = new WeakSet();
let listeningForSize = false;

export async function visualKey(topic, kind, id) {
  const bytes = new TextEncoder().encode(JSON.stringify([topic, kind, id]));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest, 0, 16), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function visualForBlock(topic, block, reading = false) {
  if (!topic || !block?.html || block.unlocked === false || !globalThis.crypto?.subtle) return;
  const kind = block.kind;
  if (!['introduction', 'question'].includes(kind)) return;
  const ids = block.introduction_ids?.length ? block.introduction_ids
    : [block.introduction_id || block.id || ''];
  for (const raw of ids) {
    const id = reading ? raw.replace(/^(introduction|question):/, '') : raw;
    const key = await visualKey(topic, kind, id);
    const found = placements.get(key);
    if (found && (!found[2] || reading)) return found;
  }
}

function listenForLabHeight() {
  if (listeningForSize) return;
  listeningForSize = true;
  window.addEventListener('message', event => {
    if (event.origin !== 'null' || event.data?.type !== 'graspmemoedu:lab-size'
        || !Number.isFinite(event.data.height)) return;
    for (const frame of document.querySelectorAll('iframe.courseVisualFrame')) {
      if (visualFrames.has(frame) && event.source === frame.contentWindow) {
        frame.style.height = Math.max(260, Math.min(1800, Math.ceil(event.data.height))) + 'px';
        break;
      }
    }
  });
}

export async function mountCourseVisual(target, topic, block, reading = false) {
  if (!block?.html || !['introduction', 'question'].includes(block.kind)) return;
  const anchor = document.createComment('visual');
  target.append(anchor);
  const match = await visualForBlock(topic, block, reading);
  if (!anchor.parentNode) return;
  if (!match || target.querySelector(':scope > details.courseVisual')) { anchor.remove(); return; }
  const [id, name] = match;
  const section = document.createElement('details');
  section.className = 'courseVisual';
  const title = document.createElement('summary');
  title.textContent = '交互演示 · ' + name;
  section.append(title);
  anchor.replaceWith(section);
  let pending = false;
  section.addEventListener('toggle', async () => {
    if (!section.open) {
      section.querySelector('iframe')?.remove();
      return;
    }
    if (pending || section.querySelector('iframe')) return;
    pending = true;
    try {
      const {visualDocument} = await import('./visual-labs.js?v=6c64f167610f9f47');
      if (!section.open || !section.isConnected) return;
      listenForLabHeight();
      const frame = document.createElement('iframe');
      visualFrames.add(frame);
      frame.className = 'courseVisualFrame';
      frame.title = name;
      frame.referrerPolicy = 'no-referrer';
      frame.setAttribute('sandbox', 'allow-scripts');
      frame.srcdoc = visualDocument(id, getComputedStyle(section).colorScheme === 'dark');
      section.append(frame);
      title.textContent = '交互演示 · ' + name;
    } catch {
      title.textContent = '交互演示 · 加载失败，收起后重试';
    } finally {
      pending = false;
    }
  });
}
