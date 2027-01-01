// Corresponding GPLv3 source: https://github.com/Rowan-memoedu/AnnotationCapture/tree/dfb0cd63b5b0141fefa6f0d8e0230f84fae134c3
// node_modules/.pnpm/@noble+hashes@2.2.0/node_modules/@noble/hashes/utils.js
function isBytes(a) {
  return a instanceof Uint8Array || ArrayBuffer.isView(a) && a.constructor.name === "Uint8Array" && "BYTES_PER_ELEMENT" in a && a.BYTES_PER_ELEMENT === 1;
}
function abytes(value, length, title = "") {
  const bytes = isBytes(value);
  const len = value?.length;
  const needsLen = length !== void 0;
  if (!bytes || needsLen && len !== length) {
    const prefix = title && `"${title}" `;
    const ofLen = needsLen ? ` of length ${length}` : "";
    const got = bytes ? `length=${len}` : `type=${typeof value}`;
    const message2 = prefix + "expected Uint8Array" + ofLen + ", got " + got;
    if (!bytes)
      throw new TypeError(message2);
    throw new RangeError(message2);
  }
  return value;
}
function aexists(instance, checkFinished = true) {
  if (instance.destroyed)
    throw new Error("Hash instance has been destroyed");
  if (checkFinished && instance.finished)
    throw new Error("Hash#digest() has already been called");
}
function aoutput(out, instance) {
  abytes(out, void 0, "digestInto() output");
  const min = instance.outputLen;
  if (out.length < min) {
    throw new RangeError('"digestInto() output" expected to be of length >=' + min);
  }
}
function clean(...arrays) {
  for (let i = 0; i < arrays.length; i++) {
    arrays[i].fill(0);
  }
}
function createView(arr) {
  return new DataView(arr.buffer, arr.byteOffset, arr.byteLength);
}
function rotr(word, shift) {
  return word << 32 - shift | word >>> shift;
}
var hasHexBuiltin = /* @__PURE__ */ (() => (
  // @ts-ignore
  typeof Uint8Array.from([]).toHex === "function" && typeof Uint8Array.fromHex === "function"
))();
var hexes = /* @__PURE__ */ Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, "0"));
function bytesToHex(bytes) {
  abytes(bytes);
  if (hasHexBuiltin)
    return bytes.toHex();
  let hex = "";
  for (let i = 0; i < bytes.length; i++) {
    hex += hexes[bytes[i]];
  }
  return hex;
}
function createHasher(hashCons, info = {}) {
  const hashC = (msg, opts) => hashCons(opts).update(msg).digest();
  const tmp = hashCons(void 0);
  hashC.outputLen = tmp.outputLen;
  hashC.blockLen = tmp.blockLen;
  hashC.canXOF = tmp.canXOF;
  hashC.create = (opts) => hashCons(opts);
  Object.assign(hashC, info);
  return Object.freeze(hashC);
}
var oidNist = (suffix) => ({
  // Current NIST hashAlgs suffixes used here fit in one DER subidentifier octet.
  // Larger suffix values would need base-128 OID encoding and a different length byte.
  oid: Uint8Array.from([6, 9, 96, 134, 72, 1, 101, 3, 4, 2, suffix])
});

// node_modules/.pnpm/@noble+hashes@2.2.0/node_modules/@noble/hashes/_md.js
function Chi(a, b, c) {
  return a & b ^ ~a & c;
}
function Maj(a, b, c) {
  return a & b ^ a & c ^ b & c;
}
var HashMD = class {
  blockLen;
  outputLen;
  canXOF = false;
  padOffset;
  isLE;
  // For partial updates less than block size
  buffer;
  view;
  finished = false;
  length = 0;
  pos = 0;
  destroyed = false;
  constructor(blockLen, outputLen, padOffset, isLE) {
    this.blockLen = blockLen;
    this.outputLen = outputLen;
    this.padOffset = padOffset;
    this.isLE = isLE;
    this.buffer = new Uint8Array(blockLen);
    this.view = createView(this.buffer);
  }
  update(data) {
    aexists(this);
    abytes(data);
    const { view, buffer, blockLen } = this;
    const len = data.length;
    for (let pos = 0; pos < len; ) {
      const take = Math.min(blockLen - this.pos, len - pos);
      if (take === blockLen) {
        const dataView = createView(data);
        for (; blockLen <= len - pos; pos += blockLen)
          this.process(dataView, pos);
        continue;
      }
      buffer.set(data.subarray(pos, pos + take), this.pos);
      this.pos += take;
      pos += take;
      if (this.pos === blockLen) {
        this.process(view, 0);
        this.pos = 0;
      }
    }
    this.length += data.length;
    this.roundClean();
    return this;
  }
  digestInto(out) {
    aexists(this);
    aoutput(out, this);
    this.finished = true;
    const { buffer, view, blockLen, isLE } = this;
    let { pos } = this;
    buffer[pos++] = 128;
    clean(this.buffer.subarray(pos));
    if (this.padOffset > blockLen - pos) {
      this.process(view, 0);
      pos = 0;
    }
    for (let i = pos; i < blockLen; i++)
      buffer[i] = 0;
    view.setBigUint64(blockLen - 8, BigInt(this.length * 8), isLE);
    this.process(view, 0);
    const oview = createView(out);
    const len = this.outputLen;
    if (len % 4)
      throw new Error("_sha2: outputLen must be aligned to 32bit");
    const outLen = len / 4;
    const state = this.get();
    if (outLen > state.length)
      throw new Error("_sha2: outputLen bigger than state");
    for (let i = 0; i < outLen; i++)
      oview.setUint32(4 * i, state[i], isLE);
  }
  digest() {
    const { buffer, outputLen } = this;
    this.digestInto(buffer);
    const res = buffer.slice(0, outputLen);
    this.destroy();
    return res;
  }
  _cloneInto(to) {
    to ||= new this.constructor();
    to.set(...this.get());
    const { blockLen, buffer, length, finished, destroyed, pos } = this;
    to.destroyed = destroyed;
    to.finished = finished;
    to.length = length;
    to.pos = pos;
    if (length % blockLen)
      to.buffer.set(buffer);
    return to;
  }
  clone() {
    return this._cloneInto();
  }
};
var SHA256_IV = /* @__PURE__ */ Uint32Array.from([
  1779033703,
  3144134277,
  1013904242,
  2773480762,
  1359893119,
  2600822924,
  528734635,
  1541459225
]);

// node_modules/.pnpm/@noble+hashes@2.2.0/node_modules/@noble/hashes/sha2.js
var SHA256_K = /* @__PURE__ */ Uint32Array.from([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
var SHA256_W = /* @__PURE__ */ new Uint32Array(64);
var SHA2_32B = class extends HashMD {
  constructor(outputLen) {
    super(64, outputLen, 8, false);
  }
  get() {
    const { A, B, C, D, E, F, G, H } = this;
    return [A, B, C, D, E, F, G, H];
  }
  // prettier-ignore
  set(A, B, C, D, E, F, G, H) {
    this.A = A | 0;
    this.B = B | 0;
    this.C = C | 0;
    this.D = D | 0;
    this.E = E | 0;
    this.F = F | 0;
    this.G = G | 0;
    this.H = H | 0;
  }
  process(view, offset) {
    for (let i = 0; i < 16; i++, offset += 4)
      SHA256_W[i] = view.getUint32(offset, false);
    for (let i = 16; i < 64; i++) {
      const W15 = SHA256_W[i - 15];
      const W2 = SHA256_W[i - 2];
      const s0 = rotr(W15, 7) ^ rotr(W15, 18) ^ W15 >>> 3;
      const s1 = rotr(W2, 17) ^ rotr(W2, 19) ^ W2 >>> 10;
      SHA256_W[i] = s1 + SHA256_W[i - 7] + s0 + SHA256_W[i - 16] | 0;
    }
    let { A, B, C, D, E, F, G, H } = this;
    for (let i = 0; i < 64; i++) {
      const sigma1 = rotr(E, 6) ^ rotr(E, 11) ^ rotr(E, 25);
      const T1 = H + sigma1 + Chi(E, F, G) + SHA256_K[i] + SHA256_W[i] | 0;
      const sigma0 = rotr(A, 2) ^ rotr(A, 13) ^ rotr(A, 22);
      const T2 = sigma0 + Maj(A, B, C) | 0;
      H = G;
      G = F;
      F = E;
      E = D + T1 | 0;
      D = C;
      C = B;
      B = A;
      A = T1 + T2 | 0;
    }
    A = A + this.A | 0;
    B = B + this.B | 0;
    C = C + this.C | 0;
    D = D + this.D | 0;
    E = E + this.E | 0;
    F = F + this.F | 0;
    G = G + this.G | 0;
    H = H + this.H | 0;
    this.set(A, B, C, D, E, F, G, H);
  }
  roundClean() {
    clean(SHA256_W);
  }
  destroy() {
    this.destroyed = true;
    this.set(0, 0, 0, 0, 0, 0, 0, 0);
    clean(this.buffer);
  }
};
var _SHA256 = class extends SHA2_32B {
  // We cannot use array here since array allows indexing by variable
  // which means optimizer/compiler cannot use registers.
  A = SHA256_IV[0] | 0;
  B = SHA256_IV[1] | 0;
  C = SHA256_IV[2] | 0;
  D = SHA256_IV[3] | 0;
  E = SHA256_IV[4] | 0;
  F = SHA256_IV[5] | 0;
  G = SHA256_IV[6] | 0;
  H = SHA256_IV[7] | 0;
  constructor() {
    super(32);
  }
};
var sha256 = /* @__PURE__ */ createHasher(
  () => new _SHA256(),
  /* @__PURE__ */ oidNist(1)
);

// src/browser/anchors.js
var candidates = "p,li,h1,h2,h3,h4,h5,h6,pre,td,blockquote,figure,img,[data-question-id],[id^='step-'],[id^='question-'],.questionWidget";
var normalized = (node) => (node.tagName === "IMG" ? node.currentSrc : node.textContent || "").replace(/\s+/gu, " ").trim().slice(0, 500);
var academy = () => /^(?:www\.)?mathacademy\.com$/.test(location.hostname);
var digest = (value) => bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(value))));
function staticQuote(node) {
  if (!node.id || !academy() || !node.querySelector(".selectListFrame")) return;
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  let text = "";
  for (let child = walker.nextNode(); child; child = walker.nextNode()) {
    if (!child.parentElement.closest(".selectListFrame")) text += child.data;
    if (text.length >= 1e3) break;
  }
  return text.replace(/\s+/gu, " ").trim().slice(0, 500) || void 0;
}
function scrollParent(node) {
  for (let parent = node; parent && parent !== document.body; parent = parent.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return document.scrollingElement;
}
function under(x, y, host) {
  return document.elementsFromPoint(x, y).find((node) => node !== host && !host.contains(node));
}
function wheel({ x, y, dx, dy }, host) {
  const target = scrollParent(under(x, y, host));
  const before = target.scrollTop;
  target.scrollBy(dx, dy);
  if (dy && target.scrollTop === before && target !== document.scrollingElement) window.scrollBy(dx, dy);
}
function geometry(node) {
  const rect = node.getBoundingClientRect();
  const zoom = rect.width / (node.offsetWidth || rect.width || 1);
  return { x: rect.x, y: rect.y, zoom: zoom || 1 };
}
function anchorOf(node) {
  const quote = normalized(node), fixed = staticQuote(node);
  if (academy()) return {
    tag: node.tagName,
    idHash: node.id ? digest(node.id) : void 0,
    quoteHash: digest(quote),
    staticQuoteHash: fixed ? digest(fixed) : void 0,
    ...geometry(node)
  };
  return { tag: node.tagName, id: node.id, quote, staticQuote: fixed, ...geometry(node) };
}
function locate(bounds2, scale, host) {
  const hit = under((bounds2.left + bounds2.right) / (2 * scale), (bounds2.top + bounds2.bottom) / (2 * scale), host);
  const block = hit?.closest(candidates);
  const parent = scrollParent(hit);
  const nested = parent !== document.scrollingElement;
  const anchor = { scale, x: window.scrollX, y: window.scrollY };
  if (block && (!nested || !block.contains(parent)) && normalized(block)) return { ...anchor, block: anchorOf(block) };
  if (nested) return { ...anchor, parent: anchorOf(parent), sx: parent.scrollLeft, sy: parent.scrollTop };
  return anchor;
}
function sameBlock(node, anchor, quote = normalized(node)) {
  if (node.tagName !== anchor.tag) return false;
  if (anchor.quoteHash) {
    if (digest(quote) === anchor.quoteHash) return true;
    if (!anchor.idHash || !node.id || digest(node.id) !== anchor.idHash || !academy()) return false;
    const fixed = staticQuote(node);
    return (/^step-q\d+$/.test(node.id) || anchor.staticQuoteHash && fixed && digest(fixed) === anchor.staticQuoteHash) && document.querySelectorAll("#" + CSS.escape(node.id)).length === 1;
  }
  if (quote === anchor.quote) return true;
  return node.id === anchor.id && academy() && (/^step-q\d+$/.test(node.id) || anchor.staticQuote && staticQuote(node) === anchor.staticQuote) && document.querySelectorAll("#" + CSS.escape(node.id)).length === 1;
}
function resolve(anchor) {
  if (anchor.quoteHash) {
    if (!/^[A-Z][A-Z0-9-]*$/.test(anchor.tag)) return;
    const elements = Array.from(document.getElementsByTagName(anchor.tag));
    const direct2 = anchor.idHash && elements.find((node) => node.id && digest(node.id) === anchor.idHash);
    if (direct2 && sameBlock(direct2, anchor)) return direct2;
    const matches2 = elements.filter((node) => node.getClientRects().length && digest(normalized(node)) === anchor.quoteHash);
    return matches2.length === 1 ? matches2[0] : void 0;
  }
  const direct = anchor.id && document.getElementById(anchor.id);
  if (direct && sameBlock(direct, anchor)) return direct;
  if (!anchor.quote || !/^[A-Z][A-Z0-9-]*$/.test(anchor.tag)) return;
  const matches = Array.from(document.getElementsByTagName(anchor.tag)).filter((node) => normalized(node) === anchor.quote && node.getClientRects().length);
  if (matches.length === 1) return matches[0];
}
function project(objects, scale, cache2) {
  const duplicate = /* @__PURE__ */ new Map(), measured = /* @__PURE__ */ new Map();
  function measure(node) {
    if (!measured.has(node)) {
      const visible2 = node.getClientRects().length;
      const parent = visible2 && academy() && scrollParent(node);
      let clip;
      if (parent && parent !== document.scrollingElement) {
        const box = parent.getBoundingClientRect();
        clip = {
          x: (box.left + parent.clientLeft) * scale,
          y: (box.top + parent.clientTop) * scale,
          width: parent.clientWidth * scale,
          height: parent.clientHeight * scale
        };
      }
      measured.set(node, { quote: normalized(node), pos: visible2 ? geometry(node) : null, clip, checks: /* @__PURE__ */ new Map() });
    }
    return measured.get(node);
  }
  function matches(node, wanted) {
    const { quote, checks } = measure(node);
    if (node.tagName === wanted.tag && quote === wanted.quote) return true;
    const key2 = JSON.stringify([wanted.id, wanted.tag, wanted.staticQuote, wanted.idHash, wanted.quoteHash, wanted.staticQuoteHash]);
    if (!checks.has(key2)) checks.set(key2, sameBlock(node, wanted, quote));
    return checks.get(key2);
  }
  return objects.map(({ key: key2, anchor }) => {
    if (!anchor) return [key2, { x: 0, y: 0, scale: 1 }];
    let dx = anchor.x - scrollX, dy = anchor.y - scrollY, zoom = 1, clip;
    const wanted = anchor.block || anchor.parent;
    if (wanted) {
      let node = cache2.get(key2);
      if (!node?.isConnected || !matches(node, wanted)) {
        const name = JSON.stringify([wanted.tag, wanted.id, wanted.quote, wanted.staticQuote, wanted.idHash, wanted.quoteHash, wanted.staticQuoteHash]);
        if (!duplicate.has(name)) duplicate.set(name, resolve(wanted));
        node = duplicate.get(name);
      }
      if (!node || !measure(node).pos) return [key2, { hidden: true }];
      cache2.set(key2, node);
      const pos = measure(node).pos;
      clip = measure(node).clip;
      zoom = pos.zoom / wanted.zoom;
      dx = pos.x - wanted.x * zoom + (anchor.parent ? anchor.sx * zoom - node.scrollLeft : 0);
      dy = pos.y - wanted.y * zoom + (anchor.parent ? anchor.sy * zoom - node.scrollTop : 0);
    }
    return [key2, { x: dx * scale, y: dy * scale, scale: scale / anchor.scale * zoom, clip }];
  });
}

// src/browser/journal.js
function inkJournal({ layer, host, persist, message: message2, missing, transform: transform2 }) {
  let records = [], revision = 0, scale = 2, history = /* @__PURE__ */ new Map(), last = "", error;
  const nodes = /* @__PURE__ */ new Map();
  let queue = Promise.resolve();
  function view(force = false) {
    if (!layer || !records.length) return;
    const positions = project(records, scale, nodes);
    const key2 = JSON.stringify(positions);
    if (!force && key2 === last) return;
    last = key2;
    missing(positions.filter(([, pos]) => pos.hidden).length);
    transform2(positions);
  }
  function change({ keys, added, scale: unit }) {
    for (const row of added) {
      if (layer) {
        row.anchor = history.get(row.key)?.anchor || locate(row.bounds, unit, host);
        scale = unit;
      }
      history.set(row.key, row);
    }
    records = keys.map((key2) => history.get(key2));
    const snapshot = records;
    queue = queue.then(async () => {
      if (error) return;
      revision = await persist({ keys, added, expected: revision }, snapshot);
    }).catch((reason) => {
      error = reason;
      message2(reason.message);
    });
  }
  return {
    change,
    view,
    scale(value) {
      scale = value;
    },
    async flush() {
      await queue;
      if (error) throw error;
    },
    scene(draft) {
      if (draft && draft.version !== 1) throw Error("请升级后再打开此原稿");
      revision = draft?.revision || 0;
      records = draft?.objects || [];
      history = new Map(records.map((row) => [row.key, row]));
      nodes.clear();
      last = "";
      return { version: 1, keys: records.map((row) => row.key), items: records.map((row) => row.item) };
    },
    objects: () => records,
    relocate() {
      const positions = project(records, scale, nodes);
      const added = [];
      for (const [index, row] of records.entries()) {
        if (!positions[index][1].hidden) continue;
        const next = { ...row, anchor: { x: window.scrollX, y: window.scrollY, scale } };
        history.set(row.key, next);
        added.push(next);
      }
      if (added.length) change({ keys: records.map((row) => row.key), added, scale });
      view();
    }
  };
}

// src/browser/edge-tools.js
function edgeTab(edge, label) {
  const tab = document.createElement("button");
  tab.type = "button";
  tab.className = "inkEdgeTab";
  tab.title = label;
  tab.setAttribute("aria-label", label);
  tab.setAttribute("aria-expanded", "false");
  tab.dataset.edge = edge;
  return tab;
}
function edgeTray(tray, edge, label) {
  const tab = edgeTab(edge, label);
  tray.classList.add("inkEdgeTray");
  tray.dataset.edge = edge;
  tray.before(tab);
  const hint = document.createElement("div");
  hint.className = "inkHoverLabel";
  hint.hidden = true;
  hint.setAttribute("aria-hidden", "true");
  tray.after(hint);
  let hoverTimer, described, savedTitle;
  function clearHint() {
    clearTimeout(hoverTimer);
    if (described && !described.title && savedTitle) described.title = savedTitle;
    described = void 0;
    hint.hidden = true;
  }
  function describe(event) {
    const button = event.target.closest?.("button.inkTool");
    if (!button || button === described || event.pointerType === "touch") return;
    clearHint();
    described = button;
    savedTitle = button.title;
    button.removeAttribute("title");
    hoverTimer = setTimeout(() => {
      if (!button.getClientRects().length || !tray.hasAttribute("data-revealed") || !button.matches(":hover,:focus-visible")) return clearHint();
      const box = button.getBoundingClientRect(), pos = tray.getBoundingClientRect();
      hint.textContent = savedTitle || button.getAttribute("aria-label");
      hint.hidden = false;
      const w = hint.offsetWidth, h = hint.offsetHeight;
      hint.style.left = Math.max(5, Math.min(innerWidth - w - 5, box.left + (box.width - w) / 2)) + "px";
      const flyout = tray.querySelector(".inkFlyout:not([hidden]) .inkPreferences:not([hidden])") || tray.querySelector(".inkFlyout:not([hidden])");
      hint.style.top = Math.max(4, Math.min(innerHeight - h - 4, edge === "top" ? (flyout?.getBoundingClientRect().bottom ?? pos.bottom) + 6 : Math.min(pos.top, box.top, tray.querySelector(".inkShelf:not([hidden]),.whiteboardShapeOptions:not([hidden])")?.getBoundingClientRect().top ?? Infinity) - h - 6)) + "px";
    }, event.type === "focusin" ? 0 : 320);
  }
  tray.addEventListener("pointerover", describe);
  tray.addEventListener("focusin", describe);
  tray.addEventListener("pointerout", (e) => {
    if (!(e.relatedTarget instanceof Node) || !described?.contains(e.relatedTarget)) clearHint();
  });
  tray.addEventListener("focusout", clearHint);
  tray.addEventListener("pointerdown", clearHint);
  let timer, canvasAway = false, keyboard = false;
  function set(open) {
    clearTimeout(timer);
    timer = void 0;
    canvasAway = false;
    if (!open) {
      clearHint();
      if (tray.hasAttribute("data-revealed")) tray.dispatchEvent(new Event("inktrayhide"));
    }
    tray.toggleAttribute("data-revealed", open);
    tab.setAttribute("aria-expanded", String(open));
  }
  function near(value, inCanvas = false) {
    if (value) set(true);
    else {
      canvasAway ||= inCanvas;
      if (timer || !tray.hasAttribute("data-revealed")) return;
      timer = setTimeout(() => {
        timer = void 0;
        const editing = tray.querySelector("textarea:focus, input:focus:not([type=color],[type=range]), select:focus");
        const overTools = !canvasAway && (tab.matches(":hover") || tray.matches(":hover"));
        if (!overTools && !editing && !(keyboard && !canvasAway && tray.matches(":focus-within"))) set(false);
        canvasAway = false;
      }, 180);
    }
  }
  tab.addEventListener("pointerenter", (e) => {
    if (!e.buttons && e.pointerType !== "touch") near(true);
  });
  tab.addEventListener("pointerleave", () => near(false));
  tab.addEventListener("click", () => {
    set(true);
    tray.querySelector("button:enabled")?.focus({ preventScroll: true });
  });
  tray.addEventListener("pointerenter", () => near(true));
  tray.addEventListener("pointermove", () => {
    clearTimeout(timer);
    timer = void 0;
    canvasAway = false;
  });
  tray.addEventListener("pointerleave", (e) => {
    if (e.pointerType !== "touch") near(false);
  });
  tray.addEventListener("pointerdown", () => {
    keyboard = false;
  });
  tray.addEventListener("keydown", () => {
    keyboard = true;
  });
  tray.addEventListener("focusin", (e) => {
    keyboard = e.target.matches(":focus-visible");
    near(true);
  });
  tray.addEventListener("focusout", () => near(false));
  set(false);
  return { near, hide: () => set(false) };
}
function watchInkEdges(bottom, top2) {
  const move = (e) => {
    if (e.buttons || e.pointerType === "touch") return;
    const edge = e.target.closest?.(".inkEdgeTray,.inkEdgeTab")?.dataset.edge;
    const y = e.clientY;
    const next = edge || (y <= 32 ? "top" : y >= innerHeight - 32 ? "bottom" : "");
    bottom.near(next === "bottom", true);
    top2(next === "top", true);
  };
  const leave = () => {
    bottom.near(false);
    top2(false);
  };
  document.addEventListener("pointermove", move, true);
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);
}

// lib/annotation.ts
var inkCropPadding = 20;
var submitTools = {
  submit: ["ai_check", "提交"],
  region: ["rect_select", "区域选择"],
  decimal: ["number", "保留小数"],
  settings: ["setting", "设置"]
};
var outputFormats = [
  "auto",
  "text",
  "markdownText",
  "inlineMath",
  "calculator",
  "calculatorCas",
  "calculatorDecimal",
  "latex",
  "mathAcademy",
  "markdown",
  "mermaid"
];
var outputFormatLabels = {
  auto: "自动判断（公式用 $）",
  text: "普通文字",
  markdownText: "Markdown 文字",
  inlineMath: "公式（$…$）",
  calculator: "Calculator",
  calculatorCas: "Calculator（含 CAS）",
  calculatorDecimal: "Calculate（保留小数）",
  latex: "原始 LaTeX",
  mathAcademy: "Math Academy 公式",
  markdown: "Markdown 公式（RemNote / Obsidian）",
  mermaid: "Mermaid 图"
};
function usesMathAcademyFormat(result) {
  const format = result.outputFormat ?? "latex";
  return format === "mathAcademy" || format === "calculatorCas" || result.academyStudy === true && ([
    "inlineMath",
    "latex",
    "markdown",
    "calculator",
    "calculatorDecimal"
  ].includes(format) || format === "auto" && result.detectedType === "formula");
}
function selectedRect(a, b, width, height) {
  const x = Math.max(0, Math.floor(Math.min(a.x, b.x)));
  const y = Math.max(0, Math.floor(Math.min(a.y, b.y)));
  const right = Math.min(width, Math.ceil(Math.max(a.x, b.x)));
  const bottom = Math.min(height, Math.ceil(Math.max(a.y, b.y)));
  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y)
  };
}
function inkBounds(pixels, width, height) {
  let left = width;
  let top2 = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4 + 3;
    let first = 0;
    while (first < width && pixels[row + first * 4] <= 8) first++;
    if (first === width) continue;
    let last = width - 1;
    while (last > first && pixels[row + last * 4] <= 8) last--;
    left = Math.min(left, first);
    right = Math.max(right, last);
    top2 = Math.min(top2, y);
    bottom = y;
  }
  if (right < left) return null;
  return {
    x: left,
    y: top2,
    width: right - left + 1,
    height: bottom - top2 + 1
  };
}

// src/browser/capture-page.js
function pagePreview({ viewport, surface, ink, layer, frame, snapshot }) {
  const view = { width: innerWidth, height: innerHeight };
  const box = frame.getBoundingClientRect();
  const scale = Math.min(box.width / ink.naturalWidth, box.height / ink.naturalHeight);
  const width = ink.naturalWidth * scale, height = ink.naturalHeight * scale;
  const area = snapshot.overlay ? {
    x: box.left + snapshot.geometry.left,
    y: box.top + snapshot.geometry.top,
    width: snapshot.geometry.width,
    height: snapshot.geometry.height
  } : { x: box.left + (box.width - width) / 2, y: box.top + (box.height - height) / 2, width, height };
  const pct = (n) => n * 100 + "%";
  const hidden = layer.animate({ opacity: [0, 0] }, { duration: 1, fill: "both" });
  let effect;
  function restore() {
    effect?.cancel();
    effect = void 0;
  }
  function resize() {
    restore();
    if (!surface.hasAttribute("data-page")) return;
    const ratio = Math.min(viewport.clientWidth / view.width, viewport.clientHeight / view.height);
    surface.style.width = view.width * ratio + "px";
    surface.style.height = view.height * ratio + "px";
    if (surface.dataset.page !== "live") return;
    const { left, top: top2 } = surface.getBoundingClientRect();
    const x = left + (1 - ratio) * scrollX, y = top2 + (1 - ratio) * scrollY;
    const transform2 = "translate(" + x + "px," + y + "px) scale(" + ratio + ")";
    const key2 = { transformOrigin: "0 0", transform: transform2 };
    effect = document.documentElement.animate([key2, key2], { duration: 1, fill: "both" });
  }
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  function show(visible2, background) {
    restore();
    surface.querySelector(".inkPage")?.remove();
    if (!visible2) {
      delete surface.dataset.page;
      surface.style.width = surface.style.height = "";
      ink.style.cssText = "";
      return;
    }
    if (background) {
      background.className = "inkPage";
      background.alt = "";
      background.draggable = false;
      surface.prepend(background);
    }
    surface.dataset.page = background ? "included" : "live";
    Object.assign(ink.style, {
      left: pct(area.x / view.width),
      top: pct(area.y / view.height),
      width: pct(area.width / view.width),
      height: pct(area.height / view.height)
    });
    resize();
  }
  return {
    show,
    dispose() {
      observer.disconnect();
      restore();
      hidden.cancel();
    },
    draw(ctx, screen, x, y) {
      const sx = screen.naturalWidth / view.width, sy = screen.naturalHeight / view.height;
      ctx.drawImage(screen, -x, -y);
      ctx.drawImage(ink, area.x * sx - x, area.y * sy - y, area.width * sx, area.height * sy);
    }
  };
}
var capturing = false;
async function captureTab(signal, local) {
  const devices = navigator.mediaDevices;
  if (!devices?.getDisplayMedia || !devices.setCaptureHandleConfig || window !== top)
    throw Error(local("请使用支持当前标签页共享的桌面浏览器。", "Use a browser with current-tab sharing."));
  if (capturing) throw Error(local("请先完成上次截图。", "Finish the previous capture first."));
  capturing = true;
  const nonce = crypto.randomUUID();
  const video = document.createElement("video");
  const canvas = document.createElement("canvas");
  const stop = () => {
    video.srcObject?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };
  signal.addEventListener("abort", stop, { once: true });
  try {
    devices.setCaptureHandleConfig({ handle: nonce, permittedOrigins: [location.origin] });
    try {
      video.muted = true;
      video.srcObject = await devices.getDisplayMedia({
        audio: false,
        video: { displaySurface: "browser" },
        preferCurrentTab: true,
        selfBrowserSurface: "include",
        monitorTypeSurfaces: "exclude",
        surfaceSwitching: "exclude"
      });
      signal.throwIfAborted();
      const [track] = video.srcObject.getVideoTracks();
      const valid = () => track?.getSettings().displaySurface === "browser" && track.getCaptureHandle?.()?.handle === nonce;
      const wrongTab = local("请只共享当前标签页。", "Share this tab only.");
      if (!valid()) throw Error(wrongTab);
      await video.play();
      signal.throwIfAborted();
      if (!valid()) throw Error(wrongTab);
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0);
    } finally {
      stop();
      devices.setCaptureHandleConfig({});
    }
    signal.throwIfAborted();
    return await new Promise((resolve2, reject) => canvas.toBlob((blob) => blob ? resolve2(blob) : reject(Error(local("无法读取选区。", "Could not capture this region.")))));
  } finally {
    signal.removeEventListener("abort", stop);
    capturing = false;
  }
}

// src/renderer/annotation/shapeTools.ts
function bindToolHover(trigger, open, leave) {
  let pending;
  trigger.addEventListener("mouseenter", () => {
    pending = setTimeout(open, 100);
  });
  trigger.addEventListener("pointerleave", () => {
    clearTimeout(pending);
    leave();
  });
  trigger.addEventListener("click", () => clearTimeout(pending));
}

// src/renderer/annotation/toolStrip.ts
function toolStrip(root) {
  let current, origin;
  let cleanup;
  const hide = () => {
    if (!current) return false;
    cleanup?.();
    cleanup = void 0;
    current.hidden = true;
    origin?.setAttribute("aria-expanded", "false");
    current = origin = void 0;
    return true;
  };
  function extend(button, pane, click = false, shown) {
    pane.hidden = true;
    pane.classList.add("inkShelf");
    button.setAttribute("aria-expanded", "false");
    const open = () => {
      if (button.disabled || button.hidden || current === pane || shown && (!button.getClientRects().length || !pane.querySelector(":scope > :not([hidden])")))
        return;
      hide();
      current = pane;
      origin = button;
      button.setAttribute("aria-expanded", "true");
      pane.hidden = false;
      cleanup = shown?.();
    };
    bindToolHover(button, open, () => {
    });
    button.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowDown") return;
      e.preventDefault();
      open();
      pane.querySelector(
        "button:enabled:not([hidden]),select:enabled:not([hidden]),input:enabled:not([hidden])"
      )?.focus({ preventScroll: true });
    });
    if (click) button.addEventListener("click", open);
    else
      button.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "touch" || current === pane) return;
        open();
        button.addEventListener(
          "click",
          (event) => {
            if (event instanceof PointerEvent && event.pointerType === "touch") {
              event.preventDefault();
              event.stopImmediatePropagation();
            }
          },
          { once: true, capture: true }
        );
      });
    return open;
  }
  root.addEventListener("inktrayhide", hide);
  root.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !current || e.isComposing) return;
    e.stopPropagation();
    e.preventDefault();
    const button = origin;
    hide();
    button?.focus({ preventScroll: true });
  });
  root.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "touch") return;
    if (!current?.matches(":focus-within") || !current.querySelector(
      "input:focus,select:focus,textarea:focus,:focus-visible"
    ))
      hide();
  });
  root.addEventListener("focusout", (e) => {
    if (current && !root.contains(e.relatedTarget) && !root.matches(":hover"))
      hide();
  });
  return { extend, hide };
}

// src/renderer/annotation/recognitionControls.ts
function formatLabel(format, forSubmit) {
  return forSubmit && format === "latex" ? "普通数学公式" : forSubmit && format === "calculatorCas" ? "CAS 化简" : outputFormatLabels[format];
}
function bindDefaultFormat(outputFormat, saveDefault, status, savedFormat, save, t) {
  saveDefault.disabled = outputFormat.value === savedFormat;
  saveDefault.addEventListener("click", async () => {
    if (saveDefault.disabled) return;
    const format = outputFormat.value;
    saveDefault.disabled = true;
    saveDefault.setAttribute("aria-busy", "true");
    status.textContent = "";
    status.classList.remove("ac-error");
    try {
      savedFormat = await save(format);
      status.textContent = t("默认设置已保存");
    } catch (error) {
      status.textContent = String(error);
      status.classList.add("ac-error");
    } finally {
      saveDefault.removeAttribute("aria-busy");
      saveDefault.disabled = outputFormat.value === savedFormat;
    }
  });
  outputFormat.addEventListener("change", () => {
    saveDefault.disabled = saveDefault.hasAttribute("aria-busy") || outputFormat.value === savedFormat;
    status.textContent = "";
    status.classList.remove("ac-error");
  });
}

// src/renderer/assets/icons/ai_check.svg?raw
var ai_check_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="ai_check.svg"\n   version="1.1"\n   inkscape:version="1.4 (e7c3feb100, 2024-10-09)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="3.2417535"\n     inkscape:cx="125.54933"\n     inkscape:cy="95.627257"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 40,160 80,200 200,80"\n       id="path1" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="m 80,40 c 0,0 -5,15 -15,25 -10,10 -25.353553,14.646447 -25.353553,14.646447 0,0 16.766068,6.766068 25.353553,15.353553 10,10 15,25 15,25 0,0 5,-15 15,-25 10,-10 25,-15 25,-15 0,0 -15,-5 -25,-15 C 85,55 80,40 80,40 Z"\n       id="path2"\n       sodipodi:nodetypes="cscscscsc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/arrow.svg?raw
var arrow_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="arrow.svg"\n   version="1.1"\n   inkscape:version="1.2 (dc2aedaf03, 2022-05-15)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.8599697"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 40,200 200,40"\n       id="path195" />\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="m 120,60 80,-20 -20,80"\n       id="path197" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/browser.svg?raw
var browser_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="3.1257797"\n     inkscape:cx="195.47123"\n     inkscape:cy="155.00133"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <circle\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none"\n       id="path1"\n       cx="120"\n       cy="120"\n       r="80" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="m 50,80 140,0.352863"\n       id="path2"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="M 40,120 H 200"\n       id="path3"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="M 50,160 H 190"\n       id="path4"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="M 120,40 V 200"\n       id="path5"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="m 120,40 c 0,0 -40,30 -40,80 0,50 40,80 40,80"\n       id="path6"\n       sodipodi:nodetypes="czc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="m 120,40 c 0,0 40,30 40,80 0,50 -40,80 -40,80"\n       id="path7"\n       sodipodi:nodetypes="czc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/circle.svg?raw
var circle_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <circle\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="path1"\n       cx="120"\n       cy="120"\n       r="80" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/clear.svg?raw
var clear_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="8.8396171"\n     inkscape:cx="176.3651"\n     inkscape:cy="95.422685"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="M 40,70 H 200"\n       id="path1"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="M 70,70 V 200 H 170 V 70"\n       id="path2"\n       sodipodi:nodetypes="cccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="m 80,40 h 80"\n       id="path3" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/close.svg?raw
var close_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-dasharray:none"\n       d="M 40,40 200,200"\n       id="path1" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-dasharray:none"\n       d="M 200,40 40,200"\n       id="path2"\n       sodipodi:nodetypes="cc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/copy.svg?raw
var copy_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 80,160 H 40 V 40 h 120 v 40"\n       id="path1"\n       sodipodi:nodetypes="ccccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="m 80,80 v 120 h 60 l 60,-60 V 80 H 80"\n       id="path2"\n       sodipodi:nodetypes="cccccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="m 140,200 v -60 h 58.28557"\n       id="path3"\n       sodipodi:nodetypes="ccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/delete.svg?raw
var delete_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="delete.svg"\n   version="1.1"\n   inkscape:version="1.1.2 (0a00cf5339, 2022-02-04, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="10.112789"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="M 40,120 100,60 H 200 V 180 H 100 L 40,120"\n       id="path857"\n       sodipodi:nodetypes="cccccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 110,90 60,60"\n       id="path859"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="M 110,150 170,90"\n       id="path861"\n       sodipodi:nodetypes="cc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/ding.svg?raw
var ding_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="2.4125923"\n     inkscape:cx="31.915877"\n     inkscape:cy="72.328839"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 120,200 V 100"\n       id="path1" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="M 90,40 70,100 H 170 L 150,40 Z"\n       id="path2"\n       sodipodi:nodetypes="ccccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/down.svg?raw
var down_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="m 40,120 80,80 80,-80"\n       id="path1" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 120,40 V 200"\n       id="path2" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/draw.svg?raw
var draw_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="M 40,200 60,140 160,40 200,80 100,180 40,200"\n       id="path1"\n       sodipodi:nodetypes="cccccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/eraser.svg?raw
var eraser_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect1"\n       width="120"\n       height="160"\n       x="60"\n       y="40"\n       ry="40" />\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect2"\n       width="120"\n       height="120"\n       x="60"\n       y="80" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/file.svg?raw
var file_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="file.svg"\n   version="1.1"\n   inkscape:version="1.2.1 (9c6d41e410, 2022-07-14)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.8599697"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:butt;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="M 40,40 V 180 H 200 V 80 H 140 L 100,40 H 40"\n       id="path245"\n       sodipodi:nodetypes="ccccccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/formula.svg?raw
var formula_default = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">\n  <path d="M12 5c-3-1-4 1-4.5 4l-1 9c-.3 2-1.5 2.5-3 2M4 10h8M15 11l5 7m0-7-5 7"/>\n</svg>\n';

// src/renderer/assets/icons/free_select.svg?raw
var free_select_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="free_select.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1032"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-dasharray:15, 30;stroke-dashoffset:0;stroke-opacity:1"\n       d="M 48.485992,120 C 100,40 101.0766,120 150,60 c 42.39188,-51.9896983 50,20 50,80 0,60 10,90 -100,50 C -10,150 50,120 50,120"\n       id="path1"\n       sodipodi:nodetypes="csssc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/help.svg?raw
var help_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="help.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="3.9553874"\n     inkscape:cx="127.92679"\n     inkscape:cy="94.048942"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 80,80 c 0,0 0,-40 40,-40 40,0 40,40 40,40 0,20 -10,30 -20,40 -15.81139,15.81139 -20,40 -20,40"\n       id="path857"\n       sodipodi:nodetypes="csssc" />\n    <circle\n       style="fill:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="path881"\n       cx="120"\n       cy="190"\n       r="7.5" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/last.svg?raw
var last_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.4 (e7c3feb100, 2024-10-09)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="2.7964566"\n     inkscape:cx="77.5982"\n     inkscape:cy="105.49064"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-dasharray:none"\n       d="m 160,40 -80,80 80,80"\n       id="path1" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/line.svg?raw
var line_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shapes_line.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,200 200,40"\n       id="path890" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/next.svg?raw
var next_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="next.svg"\n   version="1.1"\n   inkscape:version="1.4 (e7c3feb100, 2024-10-09)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="2.7964566"\n     inkscape:cx="77.240605"\n     inkscape:cy="105.49064"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-opacity:1"\n       d="m 80,40 80,80 -80,80"\n       id="path1"\n       sodipodi:nodetypes="ccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/number.svg?raw
var number_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="number.svg"\n   version="1.1"\n   inkscape:version="1.2 (dc2aedaf03, 2022-05-15)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.8599697"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <circle\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="path184"\n       cx="120"\n       cy="120"\n       r="80" />\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="M 120,70 V 170"\n       id="path249"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="m 100,170 h 40"\n       id="path251"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-dasharray:none;stroke-opacity:1"\n       d="M 120,70 100,80"\n       id="path253"\n       sodipodi:nodetypes="cc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/ocr.svg?raw
var ocr_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="tool_ocr.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,80 V 40 h 160 v 40"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 200,160 v 40 H 40 v -40"\n       id="path859" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 80,80 h 80"\n       id="path861" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 120,160 V 80"\n       id="path863" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/open.svg?raw
var open_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="tool_open.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 80,120 H 40 v 80 h 160 v -80 h -40"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 120,160 V 40"\n       id="path859" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 80,80 40,-40 40,40"\n       id="path861" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/paste.svg?raw
var paste_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="main_paste.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;fill-opacity:0.991158;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect846"\n       width="120"\n       height="130"\n       x="60"\n       y="70" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 90,40 h 60"\n       id="path881" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/polygon.svg?raw
var polygon_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shapes_polygon.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       sodipodi:type="star"\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="path850"\n       inkscape:flatsided="true"\n       sodipodi:sides="5"\n       sodipodi:cx="120"\n       sodipodi:cy="120"\n       sodipodi:r1="80"\n       sodipodi:r2="64.721359"\n       sodipodi:arg1="3.1415927"\n       sodipodi:arg2="3.7699112"\n       inkscape:rounded="0"\n       inkscape:randomized="0"\n       d="m 40,120 55.278644,-76.084522 89.442716,29.061705 0,94.045637 -89.442723,29.0617 z"\n       inkscape:transform-center-x="7.6393202" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/polyline.svg?raw
var polyline_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shapes_polyline.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="M 40,200 160,160 80,80 200,40"\n       id="path857"\n       sodipodi:nodetypes="cccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/position.svg?raw
var position_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_position.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="18.96148"\n     inkscape:cy="112.50478"\n     inkscape:window-width="1497"\n     inkscape:window-height="784"\n     inkscape:window-x="37"\n     inkscape:window-y="160"\n     inkscape:window-maximized="0"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 60,40 H 180"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,80 H 200"\n       id="path859" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 60,120 H 180"\n       id="path861" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 80,160 h 80"\n       id="path863" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,200 H 200"\n       id="path865" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/rect.svg?raw
var rect_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shapes_rect.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect846"\n       width="160"\n       height="120"\n       x="40"\n       y="60" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/rect_select.svg?raw
var rect_select_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="rect_select.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="102.64481"\n     inkscape:cy="190.37326"\n     inkscape:window-width="1920"\n     inkscape:window-height="1032"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:15, 30;stroke-dashoffset:0;stroke-opacity:1"\n       id="rect1"\n       width="160"\n       height="160"\n       x="40"\n       y="40"\n       ry="0" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/regex.svg?raw
var regex_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="1temple.svg"\n   version="1.1"\n   inkscape:version="1.3.2 (091e20ef0f, 2023-11-25, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.57246"\n     inkscape:window-width="1920"\n     inkscape:window-height="1020"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true"\n     inkscape:deskcolor="#d1d1d1">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4"\n       originx="0"\n       originy="0"\n       units="px"\n       visible="true" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:#000000;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;fill-opacity:1"\n       id="rect1"\n       width="60"\n       height="60"\n       x="40"\n       y="140" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-dasharray:none"\n       d="m 160,40 v 80"\n       id="path1" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-dasharray:none"\n       d="m 130,60 60,40"\n       id="path2" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:miter;stroke-opacity:1;stroke-dasharray:none"\n       d="m 190,60 -60,40"\n       id="path3" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/save.svg?raw
var save_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="tool_save.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="39.692699"\n     inkscape:cy="139.80931"\n     inkscape:window-width="1497"\n     inkscape:window-height="784"\n     inkscape:window-x="124"\n     inkscape:window-y="92"\n     inkscape:window-maximized="0"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,40 V 200 H 200 V 80 L 160,40 Z"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 70,40 v 40 h 60 V 40"\n       id="path859"\n       sodipodi:nodetypes="cccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 70,200 v -40 h 100 v 40"\n       id="path861"\n       sodipodi:nodetypes="cccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/scan.svg?raw
var scan_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="tool_QR.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,80 V 40 h 160 v 40"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="m 200,160 v 40 H 40 v -40"\n       id="path859" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 40,120 H 200"\n       id="path861" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/screen.svg?raw
var screen_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="screen.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;fill-opacity:0.991158;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       id="rect846"\n       width="160"\n       height="100"\n       x="40"\n       y="40" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 120,140 v 60"\n       id="path881"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 60,200 H 180"\n       id="path883"\n       sodipodi:nodetypes="cc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/setting.svg?raw
var setting_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="setting.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 120,40 50,80 v 80 l 70,40 70,-40 V 80 L 120,40"\n       id="path857"\n       sodipodi:nodetypes="ccccccc" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/shapes.svg?raw
var shapes_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shape.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect846"\n       width="120"\n       height="100"\n       x="80"\n       y="100" />\n    <circle\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="path1184"\n       cx="100"\n       cy="100"\n       r="60" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/size.svg?raw
var size_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="ding_size.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 40,40 c 0,0 0,160 0,160 h 160"\n       id="path857" />\n    <rect\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round"\n       id="rect881"\n       width="120"\n       height="120"\n       x="80"\n       y="40" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/text.svg?raw
var text_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="draw_shapes_text.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="1.9776937"\n     inkscape:cx="9.60715"\n     inkscape:cy="118.31964"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 200,40 H 40"\n       id="path857" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-opacity:1;stroke-miterlimit:4;stroke-dasharray:none"\n       d="M 120,40 V 200"\n       id="path859" />\n  </g>\n</svg>\n';

// src/renderer/assets/icons/translate.svg?raw
var translate_default = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<!-- Created with Inkscape (http://www.inkscape.org/) -->\n\n<svg\n   width="240"\n   height="240"\n   id="svg5"\n   sodipodi:docname="main_translate.svg"\n   version="1.1"\n   inkscape:version="1.1.1 (3bf5ae0d25, 2021-09-20, custom)"\n   xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"\n   xmlns:sodipodi="http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"\n   xmlns="http://www.w3.org/2000/svg"\n   xmlns:svg="http://www.w3.org/2000/svg">\n  <sodipodi:namedview\n     id="namedview7"\n     pagecolor="#ffffff"\n     bordercolor="#111111"\n     borderopacity="1"\n     inkscape:pageshadow="0"\n     inkscape:pageopacity="0"\n     inkscape:pagecheckerboard="1"\n     inkscape:document-units="px"\n     showgrid="true"\n     units="px"\n     width="512px"\n     inkscape:zoom="2.7968813"\n     inkscape:cx="30.748534"\n     inkscape:cy="51.843459"\n     inkscape:window-width="1920"\n     inkscape:window-height="1031"\n     inkscape:window-x="0"\n     inkscape:window-y="0"\n     inkscape:window-maximized="1"\n     inkscape:current-layer="layer1"\n     inkscape:showpageshadow="false"\n     showborder="true">\n    <inkscape:grid\n       type="xygrid"\n       id="grid907"\n       spacingx="10"\n       spacingy="10"\n       empspacing="4" />\n  </sodipodi:namedview>\n  <defs\n     id="defs2">\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect1133"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n    <inkscape:path-effect\n       effect="bspline"\n       id="path-effect857"\n       is_visible="true"\n       lpeversion="1"\n       weight="33.333333"\n       steps="2"\n       helper_size="0"\n       apply_no_weight="true"\n       apply_with_weight="true"\n       only_selected="false" />\n  </defs>\n  <g\n     inkscape:label="图层 1"\n     inkscape:groupmode="layer"\n     id="layer1">\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 40,60 h 90"\n       id="path857"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 80,40 5,10"\n       id="path859"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 120,60 c -10,40 -80,80 -80,80"\n       id="path861"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 50,60 c 10,40 80,80 80,80"\n       id="path863"\n       sodipodi:nodetypes="cc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 130,200 30,-70 30,70"\n       id="path865"\n       sodipodi:nodetypes="ccc" />\n    <path\n       style="fill:none;stroke:#000000;stroke-width:15;stroke-linecap:round;stroke-linejoin:round;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"\n       d="m 140,180 h 40"\n       id="path867"\n       sodipodi:nodetypes="cc" />\n  </g>\n</svg>\n';

// src/renderer/annotation/toolIcons.ts
var artwork = {
  arrow: arrow_default,
  circle: circle_default,
  line: line_default,
  polyline: polyline_default,
  polygon: polygon_default,
  rect: rect_default,
  translate: translate_default,
  scan: scan_default,
  text: text_default,
  file: file_default,
  size: size_default,
  paste: paste_default,
  ding: ding_default,
  open: open_default,
  help: help_default,
  regex: regex_default,
  draw: draw_default,
  shapes: shapes_default,
  free_select: free_select_default,
  eraser: eraser_default,
  last: last_default,
  next: next_default,
  clear: clear_default,
  delete: delete_default,
  setting: setting_default,
  rect_select: rect_select_default,
  ai_check: ai_check_default,
  ocr: ocr_default,
  number: number_default,
  close: close_default,
  screen: screen_default,
  browser: browser_default,
  down: down_default,
  copy: copy_default,
  formula: formula_default,
  save: save_default,
  position: position_default
};
function toolIcon(element, name) {
  const label = element.textContent || element.title;
  if (!label) return;
  element.setAttribute("aria-label", label);
  if (!element.title.includes(label)) element.title = label;
  const icon = document.createElement("span");
  icon.className = "inkIcon";
  icon.setAttribute("aria-hidden", "true");
  const raw = artwork[name];
  icon.style.maskImage = `url("data:image/svg+xml,${encodeURIComponent(raw)}")`;
  element.classList.add("inkTool", "inkCompact");
  element.replaceChildren(icon);
}

// src/main/formulaProvider.ts
function normalizeRecognition(value, outputFormat = "latex", multipleFormulas = false, allowEmpty = false) {
  const formulas = multipleFormulas && Array.isArray(value.formulas) && value.formulas.length >= 1 && value.formulas.length <= 12 && value.formulas.every((entry) => typeof entry === "string") ? value.formulas.map(
    (entry) => normalizeOutput(entry, outputFormat)
  ) : void 0;
  if (multipleFormulas && value.formulas !== void 0 && !formulas)
    throw new Error("识别服务返回的公式列表无效");
  const parts = value.calculatorParts;
  const calculatorParts = outputFormat === "calculator" && value.calculatorSupported === false && Array.isArray(parts) && parts.length === formulas?.length && parts.every((entry) => entry === null || typeof entry === "string") ? parts.map(
    (entry) => entry === null ? null : normalizeOutput(entry, "calculator")
  ) : void 0;
  const source = value.sourceFormulas;
  const sourceFormulas = Array.isArray(source) && source.length === formulas?.length && source.every((entry) => typeof entry === "string") ? source.map((entry) => normalizeOutput(entry, "latex")) : (formulas?.length ?? 1) === 1 && typeof value.sourceLatex === "string" ? [normalizeOutput(value.sourceLatex, "latex")] : void 0;
  return {
    latex: formulas?.join("\n") ?? (allowEmpty && !value.latex ? "" : normalizeOutput(
      value.latex,
      outputFormat,
      value.detectedType
    )),
    ...formulas ? { formulas } : {},
    ...sourceFormulas ? { sourceFormulas } : {},
    ...calculatorParts ? { calculatorParts } : {},
    ...typeof value.recognitionWarning === "string" && value.recognitionWarning.trim() && value.recognitionWarning.length <= 400 ? { recognitionWarning: value.recognitionWarning } : {}
  };
}
function normalizeOutput(text, format = "latex", detectedType) {
  if (format === "auto") {
    const formats = {
      text: "text",
      markdown: "markdownText",
      mermaid: "mermaid",
      formula: "inlineMath"
    };
    if (!detectedType || !Object.hasOwn(formats, detectedType))
      throw new Error("未能判断内容类型，请选择输出格式后重试");
    return normalizeOutput(text, formats[detectedType]);
  }
  if (format === "text" || format === "markdownText") {
    const value = text.trim();
    if (!value || value === "UNREADABLE" || value.length > 1e4)
      throw new Error("未能识别选区内容，请重新框选");
    return value;
  }
  if (format !== "mermaid") {
    const latex = normalizeLatex(text);
    return format === "markdown" ? `$$
${latex}
$$` : format === "inlineMath" ? `$${latex}$` : latex;
  }
  const code = text.trim().replace(/^```(?:mermaid)?\s*/i, "").replace(/\s*```$/, "").trim();
  if (!code || code.length > 9900 || code.includes("```") || !/^(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|mindmap|timeline|gantt|pie|journey|gitGraph|quadrantChart|requirementDiagram|C4Context|sankey-beta|xychart-beta|block-beta|packet-beta|architecture-beta)\b/.test(
    code
  ))
    throw new Error("未能得到有效的 Mermaid 图，请检查选区后重试");
  return `\`\`\`mermaid
${code}
\`\`\``;
}
function unwrapLatex(text) {
  let value = text.trim().replace(/^```(?:latex|tex|math)?\s*/i, "").replace(/\s*```$/, "").trim();
  if (value.startsWith("\\[") && value.endsWith("\\]"))
    value = value.slice(2, -2).trim();
  if (value.startsWith("\\(") && value.endsWith("\\)"))
    value = value.slice(2, -2).trim();
  if (value.startsWith("$$") && value.endsWith("$$"))
    value = value.slice(2, -2).trim();
  else if (value.startsWith("$") && value.endsWith("$"))
    value = value.slice(1, -1).trim();
  return value;
}
function normalizeLatex(text) {
  const value = unwrapLatex(text);
  if (!value || value === "UNREADABLE" || value.length > 1e4)
    throw new Error("未能得到清晰公式，请检查选区后重试");
  return value;
}

// src/main/mathAcademy.ts
var symbols = new Set(
  "alpha beta gamma delta epsilon varepsilon zeta eta theta vartheta iota kappa lambda mu nu xi pi rho sigma tau upsilon phi varphi chi psi omega Gamma Delta Theta Lambda Xi Pi Sigma Upsilon Phi Psi Omega sin cos tan sec csc cot sinh cosh tanh ln log exp lim arcsin arccos arctan sum prod int infty pi cdot times div pm mp le leq ge geq ne neq lt gt approx equiv to rightarrow in notin subset supset subseteq supseteq cup cap emptyset land lor neg partial nabla degree".split(" ")
);
var wrappers = /* @__PURE__ */ new Set(["mathrm", "mathbf", "text", "operatorname"]);
function unsupported(detail) {
  throw new Error(
    `Math Academy 暂不支持此公式：${detail}。原始 LaTeX 已保留，请修改后重试或使用原始 LaTeX 输出`
  );
}
function normalizeAcademyLatex(source) {
  return normalizeLatex(source).replace(/\\(?:display|text|script|scriptscript)style\b/g, " ").replace(
    /\\(?:quad|qquad|enspace|thinspace|medspace|thickspace)\b|\\[,!;: ]/g,
    " "
  ).replace(/\\[dt]frac\b/g, "\\frac").replace(/−/g, "-").replace(/[×÷±≤≥≠π∞]/g, (symbol) => {
    const names = {
      "×": "times",
      "÷": "div",
      "±": "pm",
      "≤": "leq",
      "≥": "geq",
      "≠": "neq",
      π: "pi",
      "∞": "infty"
    };
    return `\\${names[symbol]} `;
  }).replace(/\s+/g, " ").replace(/ ([\^_])/g, "$1").trim();
}
function mathAcademyOutput(source) {
  const value = normalizeAcademyLatex(source).replace(/\\(?:lvert|rvert|vert)\b/g, "|").replace(/(\\(?:ln|log))\s*\|([^|]+)\|/g, "$1\\left|$2\\right|");
  if (/\\(?:ln|log)\s*\|/.test(value)) unsupported("对数绝对值未闭合");
  const tokens2 = value.match(/\\[A-Za-z]+|\\.|[^\s]/g) ?? [];
  let index = 0;
  let depth = 0;
  function delimiter() {
    const token = tokens2[index++];
    if (!token || !["(", ")", "[", "]", "|", ".", "\\{", "\\}"].includes(token))
      unsupported("括号格式");
  }
  function atom() {
    const token = tokens2[index++];
    if (!token) unsupported("缺少公式内容或参数");
    if (token === "{") {
      sequence("}");
    } else if (token === "\\left") {
      delimiter();
      sequence("\\right");
      delimiter();
    } else if (token === "\\frac" || token === "\\binom") {
      atom();
      atom();
    } else if (token === "\\sqrt") {
      if (tokens2[index] === "[") {
        index++;
        sequence("]");
      }
      atom();
    } else if (wrappers.has(token.slice(1)) && token.startsWith("\\")) {
      if (tokens2[index++] !== "{") unsupported(`${token} 缺少花括号`);
      sequence("}");
    } else if (token.startsWith("\\")) {
      if (!symbols.has(token.slice(1)) && !["\\{", "\\}", "\\%"].includes(token))
        unsupported(token);
    } else if (!/^[A-Za-z0-9.+\-*/=(),[\]|!:<>'%]$/.test(token)) {
      unsupported(token);
    }
    return !/^[+\-*/=,:<>]$/.test(token);
  }
  function sequence(end) {
    if (++depth > 64) unsupported("嵌套层数过多");
    const start = index;
    while (index < tokens2.length && tokens2[index] !== end) {
      const base = atom();
      const scripts = /* @__PURE__ */ new Set();
      while (tokens2[index] === "^" || tokens2[index] === "_") {
        const script = tokens2[index++];
        if (!base) unsupported("上下标缺少主体");
        if (scripts.has(script)) unsupported("同一位置的重复上下标");
        scripts.add(script);
        atom();
      }
    }
    if (index === start) unsupported("空参数");
    if (end && tokens2[index++] !== end) unsupported("括号或参数未闭合");
    depth--;
  }
  sequence();
  return value;
}
function mathAcademyResults(sources) {
  if (!sources.length || sources.length > 12)
    throw Error("Math Academy 公式数量无效");
  const parts = sources.map(mathAcademyOutput);
  return { parts, text: parts.join(", ") };
}
function mathAcademyRecognitionParts(source) {
  const value = normalizeLatex(source);
  const display = /^\\begin\{(gathered|gather\*?|aligned|align\*?)\}([\s\S]*?)\\end\{\1\}$/.exec(
    value
  );
  const parts = display && !/\\(?:begin|end)\{/.test(display[2]) ? display[2].split(/\\\\(?:\s*\[[\d.]+(?:pt|em|ex)\])?/).map((row) => row.replace(/&/g, "").trim()) : value.split(/\\\]\s*\\\[|\\\)\s*\\\(/);
  return mathAcademyResults(parts);
}

// src/main/formulaOutput.ts
function recognitionRequest(format) {
  const outputFormat = calculatorOutput(format) ? "calculator" : format === "mathAcademy" ? "latex" : format;
  return { outputFormat, multipleFormulas: multipleOutput(format) };
}
function multipleOutput(format) {
  return calculatorOutput(format) || format === "mathAcademy" || format === "latex" || format === "markdown" || format === "inlineMath";
}
function calculatorOutput(format) {
  return format === "calculator" || format === "calculatorCas" || format === "calculatorDecimal";
}
function displayPart(result, text) {
  const format = result.outputFormat ?? "latex";
  const math = format === "latex" || format === "inlineMath" || format === "markdown" || format === "mathAcademy" || format === "calculatorCas" || result.detectedType === "formula" || calculatorOutput(format) && /\\[a-zA-Z]/.test(text);
  return math ? { text, latex: unwrapLatex(text) } : { text };
}
function numericDisplay(text) {
  return /^[+-]?\d+(?:\.\d+)?(?: ± [+-]?\d+(?:\.\d+)?)?$/.test(text);
}
async function applyRecognition(result, recognized, decimalPlaces2, calculateWhiteboardResult) {
  const format = result.outputFormat ?? "latex";
  const separator = format === "markdown" ? "\n\n,\n\n" : ", ";
  result.latex = recognized.formulas?.join(separator) ?? recognized.latex;
  result.recognizedLatex = recognized.latex;
  result.detectedType = recognized.detectedType;
  result.model = recognized.model;
  result.recognitionWarning = recognized.recognitionWarning;
  result.displayParts = recognized.sourceFormulas?.map((text) => ({
    text,
    latex: text
  })) ?? (recognized.formulas ?? [recognized.latex]).map(
    (text) => displayPart(result, text)
  );
  if (calculatorOutput(format)) {
    const academy2 = usesMathAcademyFormat(result);
    const formulas = format === "calculatorDecimal" && recognized.calculatorParts ? recognized.calculatorParts : recognized.calculatorSupported === false ? void 0 : recognized.formulas ?? [recognized.latex];
    if (!formulas) {
      result.status = "review";
      result.message = "已识别原式，但计算器暂不支持这种写法";
      if (academy2) result.outputIssue = result.message;
      return false;
    }
    async function calculate(formula) {
      if (formula === null) throw Error("暂不支持这种公式写法");
      const { text, latex } = await calculateWhiteboardResult(
        formula,
        format !== "calculator",
        decimalPlaces2
      );
      if (academy2 && !latex) throw Error("公式格式不兼容");
      const output = academy2 && latex ? mathAcademyOutput(latex) : text;
      return {
        text: output,
        latex: numericDisplay(output) ? void 0 : academy2 ? output : latex
      };
    }
    try {
      const parts = format === "calculatorDecimal" ? await Promise.allSettled(formulas.map(calculate)) : (await Promise.all(formulas.map(calculate))).map(
        (value) => ({
          status: "fulfilled",
          value
        })
      );
      const failed = parts.flatMap(
        (part, index) => part.status === "rejected" ? [index] : []
      );
      if (failed.length < parts.length) {
        const originals = result.displayParts;
        result.displayParts = parts.map(
          (part, index) => part.status === "fulfilled" ? part.value : originals[index]
        );
        result.latex = result.displayParts.map(({ text }) => text).join(separator);
      }
      if (failed.length) {
        const first = parts[failed[0]];
        if (failed.length === parts.length && first.status === "rejected")
          throw first.reason;
        throw Error(
          `第 ${failed.map((index) => index + 1).join("、")} 条未能计算，已保留原式和可计算结果`
        );
      }
    } catch (error) {
      result.status = "review";
      result.message = error instanceof Error ? error.message : "计算未完成";
      if (academy2) result.outputIssue = result.message;
      return false;
    }
  } else if (usesMathAcademyFormat(result)) {
    try {
      const { parts, text } = mathAcademyResults(
        recognized.formulas ?? [recognized.latex]
      );
      result.latex = text;
      result.displayParts = parts.map((text2) => ({
        text: text2,
        latex: text2
      }));
    } catch (error) {
      result.status = "review";
      result.outputIssue = error instanceof Error ? error.message : "公式格式不兼容";
      result.message = result.outputIssue;
      return false;
    }
  }
  if (recognized.recognitionWarning) {
    result.status = "review";
    result.message = recognized.recognitionWarning;
    return false;
  }
  return true;
}

// src/renderer/annotation/renderResultPart.ts
function renderResultPart(entry, { text, latex }, typeset, t) {
  if (!latex) {
    entry.textContent = text;
    return;
  }
  entry.textContent = t("正在排版公式…");
  void typeset(latex).then((svg) => {
    const { documentElement: image } = new DOMParser().parseFromString(
      svg,
      "image/svg+xml"
    );
    if (!(image instanceof SVGSVGElement)) throw Error();
    const box = image.viewBox.baseVal;
    const width = box.width || Number(image.getAttribute("width"));
    const height = box.height || Number(image.getAttribute("height"));
    if (!(width > 0 && height > 0)) throw Error();
    entry.classList.add("ac-recognition-math");
    entry.setAttribute("role", "img");
    entry.setAttribute("aria-label", text);
    entry.style.width = `${width / 850}em`;
    entry.style.aspectRatio = `${width} / ${height}`;
    entry.style.maskImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    entry.textContent = "";
  }).catch(() => {
    entry.textContent = text;
    entry.title = t("公式无法排版");
  });
}

// src/browser/result-card.js
async function recognitionCard(value, format, calculate, decimals, academyStudy = false) {
  const { outputFormat, multipleFormulas } = recognitionRequest(format);
  const input = { ...value, latex: value.latex ?? value.answer };
  if (typeof input.latex !== "string") throw Error("识别服务返回无效数据");
  if (format === "auto" && !input.detectedType)
    input.detectedType = /^\s*(?:\$|\\[([])/.test(input.latex) ? "formula" : "text";
  const normalized2 = normalizeRecognition(input, outputFormat, multipleFormulas);
  if (!normalized2.formulas && format === "mathAcademy") {
    try {
      normalized2.formulas = mathAcademyRecognitionParts(input.latex).parts;
    } catch {
    }
  }
  const output = { outputFormat: format, academyStudy };
  const ok = await applyRecognition(output, {
    ...normalized2,
    detectedType: input.detectedType,
    calculatorSupported: input.calculatorSupported
  }, format === "calculatorDecimal" ? decimals : void 0, calculate);
  const displayParts = output.displayParts;
  const calculationSource = format.startsWith("calculator") && displayParts.length === 1 ? normalized2.calculatorParts?.[0] ?? (normalized2.calculatorSupported === false ? void 0 : normalized2.formulas?.[0] || normalized2.latex) : void 0;
  return {
    text: output.latex,
    displayParts,
    parts: displayParts.map((part) => part.text),
    calculationSource,
    outputFormat: format,
    warning: ok ? void 0 : output.message,
    review: !ok,
    ...normalized2.recognitionWarning && normalized2.sourceFormulas ? { sourceReadings: normalized2.sourceFormulas } : {}
  };
}
function inlineParts(text) {
  const tokens2 = [];
  let pos = 0;
  for (const match of text.matchAll(/(?<!\\)(\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\])/g)) {
    if (tokens2.length >= 24) return [{ text }];
    if (match.index > pos) tokens2.push({ text: text.slice(pos, match.index) });
    tokens2.push({ text: match[0], latex: unwrapLatex(match[0]) });
    pos = match.index + match[0].length;
  }
  if (pos < text.length) tokens2.push({ text: text.slice(pos) });
  return tokens2;
}
function resultPreview(part, typeset, translate) {
  const preview = document.createElement("span");
  preview.className = "inkPreview";
  const pieces = part.latex || !typeset ? [part] : inlineParts(part.text);
  for (const piece of pieces) {
    const entry = document.createElement("span");
    preview.append(entry);
    if (!typeset) entry.textContent = piece.text;
    else renderResultPart(entry, piece, typeset, translate);
  }
  return preview;
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/buffer_utils.js
var encoder = new TextEncoder();
var decoder = new TextDecoder();
var strictDecoder = new TextDecoder("utf-8", { fatal: true });
var UINT32_RANGE = 2 ** 32;
function concat(...buffers) {
  const size = buffers.reduce((acc, { length }) => acc + length, 0), buf = new Uint8Array(size);
  let i = 0;
  for (const buffer of buffers)
    buf.set(buffer, i), i += buffer.length;
  return buf;
}
function writeUInt32BE(buf, value, offset) {
  if (value < 0 || value >= UINT32_RANGE)
    throw new RangeError(`value must be >= 0 and <= ${UINT32_RANGE - 1}. Received ${value}`);
  buf.set([value >>> 24, value >>> 16, value >>> 8, value & 255], offset);
}
function uint64be(value) {
  const high = Math.floor(value / UINT32_RANGE), low = value % UINT32_RANGE, buf = new Uint8Array(8);
  return writeUInt32BE(buf, high, 0), writeUInt32BE(buf, low, 4), buf;
}
function uint32be(value) {
  const buf = new Uint8Array(4);
  return writeUInt32BE(buf, value), buf;
}
var NON_ASCII = /[^\x00-\x7f]/;
function encode(string) {
  if (typeof string == "string" && string.length >= 128) {
    if (NON_ASCII.test(string))
      throw new TypeError("non-ASCII string encountered in encode()");
    return encoder.encode(string);
  }
  const bytes = new Uint8Array(string.length);
  for (let i = 0; i < string.length; i++) {
    const code = string.charCodeAt(i);
    if (code > 127)
      throw new TypeError("non-ASCII string encountered in encode()");
    bytes[i] = code;
  }
  return bytes;
}
function encodeBase64(input, url = false) {
  if (Uint8Array.prototype.toBase64)
    return input.toBase64({ alphabet: url ? "base64url" : "base64", omitPadding: url });
  const CHUNK_SIZE = 32768, arr = [];
  for (let i = 0; i < input.length; i += CHUNK_SIZE)
    arr.push(String.fromCharCode.apply(null, input.subarray(i, i + CHUNK_SIZE)));
  const encoded = btoa(arr.join(""));
  return url ? encoded.replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_") : encoded;
}
function decodeBase64(encoded, url = false) {
  if (Uint8Array.fromBase64)
    return Uint8Array.fromBase64(encoded, { alphabet: url ? "base64url" : "base64" });
  if (url) {
    if (encoded.includes("+") || encoded.includes("/"))
      throw new TypeError("Invalid base64url");
    encoded = encoded.replace(/-/g, "+").replace(/_/g, "/");
  }
  const binary = atob(encoded), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++)
    bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function digest2(algorithm, data) {
  return new Uint8Array(await crypto.subtle.digest(algorithm, data));
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/util/errors.js
var JOSEError = class extends Error {
  static code = "ERR_JOSE_GENERIC";
  code = "ERR_JOSE_GENERIC";
  constructor(message2, options) {
    super(message2, options), this.name = this.constructor.name, Error.captureStackTrace?.(this, this.constructor);
  }
};
var JOSENotSupported = class extends JOSEError {
  static code = "ERR_JOSE_NOT_SUPPORTED";
  code = "ERR_JOSE_NOT_SUPPORTED";
};
var JWEInvalid = class extends JOSEError {
  static code = "ERR_JWE_INVALID";
  code = "ERR_JWE_INVALID";
};

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/util/base64url.js
var invalid = "The input to be decoded is not correctly encoded.";
function decode(input) {
  try {
    return decodeBase64(typeof input == "string" ? input : decoder.decode(input), true);
  } catch (cause) {
    throw new TypeError(invalid, { cause });
  }
}
function encode2(input) {
  return encodeBase64(typeof input == "string" ? encoder.encode(input) : input, true);
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/validate.js
function assertUint8Array(input, label) {
  if (!(input instanceof Uint8Array))
    throw new TypeError(`${label} must be an instance of Uint8Array`);
}
function isObject(input) {
  if (typeof input != "object" || input === null || Object.prototype.toString.call(input) !== "[object Object]")
    return false;
  const prototype = Object.getPrototypeOf(input);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}
function isDisjoint(...headers) {
  const parameters = /* @__PURE__ */ new Set();
  for (const header of headers)
    if (header)
      for (const parameter of Object.keys(header)) {
        if (parameters.has(parameter))
          return false;
        parameters.add(parameter);
      }
  return true;
}
function assertNotSet(value, name) {
  if (value !== void 0)
    throw new TypeError(`${name} can only be called once`);
}
function decodeBase64url(value, label, ErrorClass) {
  try {
    return decode(value);
  } catch (cause) {
    throw new ErrorClass(`Failed to base64url decode the ${label}`, { cause });
  }
}
var JWE_RECOGNIZED = { __proto__: null };
function validateCritDuplicates(Err, protectedHeader) {
  const { crit } = protectedHeader ?? {};
  if (Array.isArray(crit) && new Set(crit).size !== crit.length)
    throw new Err('"crit" (Critical) Header Parameter MUST NOT contain duplicate values');
}
function validateCrit(Err, recognizedDefault, recognizedOption, protectedHeader, joseHeader) {
  if (joseHeader.crit !== void 0 && protectedHeader?.crit === void 0)
    throw new Err('"crit" (Critical) Header Parameter MUST be integrity protected');
  if (!protectedHeader || protectedHeader.crit === void 0)
    return [];
  if (!Array.isArray(protectedHeader.crit) || protectedHeader.crit.length === 0 || protectedHeader.crit.some((input) => typeof input != "string" || input.length === 0))
    throw new Err('"crit" (Critical) Header Parameter MUST be an array of non-empty strings when present');
  const recognized = recognizedOption === void 0 ? recognizedDefault : { __proto__: null, ...recognizedOption, ...recognizedDefault };
  for (const parameter of protectedHeader.crit) {
    if (!(parameter in recognized))
      throw new JOSENotSupported(`Extension Header Parameter "${parameter}" is not recognized`);
    if (!Object.hasOwn(joseHeader, parameter) || joseHeader[parameter] === void 0)
      throw new Err(`Extension Header Parameter "${parameter}" is missing`);
    if (recognized[parameter] && (!Object.hasOwn(protectedHeader, parameter) || protectedHeader[parameter] === void 0))
      throw new Err(`Extension Header Parameter "${parameter}" MUST be integrity protected`);
  }
  return protectedHeader.crit;
}
function serializeJoseHeader(Err, header) {
  let serialized, parsed;
  try {
    serialized = JSON.stringify(header), parsed = JSON.parse(serialized);
  } catch (cause) {
    throw new Err("JOSE Header is not valid JSON", { cause });
  }
  if (!isObject(parsed))
    throw new Err("JOSE Header is not a JSON object");
  return [parsed, serialized];
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/key.js
var tag = (key2) => key2[Symbol.toStringTag];
var jwkMatchesOp = (entry, key2, usage) => {
  const { alg } = entry;
  if (key2.use !== void 0) {
    const expected = usage === "sign" || usage === "verify" ? "sig" : "enc";
    if (key2.use !== expected)
      throw new TypeError(`Invalid key for this operation, its "use" must be "${expected}" when present`);
  }
  if (key2.kty === "AKP" && key2.alg === void 0)
    throw new TypeError('missing "alg" (Algorithm) Parameter value');
  if (key2.alg !== void 0 && key2.alg !== alg)
    throw new TypeError(`Invalid key for this operation, its "alg" must be "${alg}" when present`);
  if (Array.isArray(key2.key_ops)) {
    const expectedKeyOp = usage === "encrypt" || usage === "decrypt" ? entry.ops?.[usage === "encrypt" ? 0 : 1] : usage;
    if (expectedKeyOp && !key2.key_ops.includes(expectedKeyOp))
      throw new TypeError(`Invalid key for this operation, its "key_ops" must include "${expectedKeyOp}" when present`);
  }
};
async function prepareKey(entry, key2, usage) {
  const { alg, secret } = entry, requiresPrivateKey = usage === "decrypt" || usage === "sign";
  if (secret && key2 instanceof Uint8Array)
    return key2;
  let normalized2, keyObject;
  if (isObject(key2)) {
    if (normalized2 = normalizeJwk(key2), typeof normalized2.kty != "string")
      throw invalidKeyType(alg, key2, secret);
    if (!(secret ? normalized2.kty === "oct" && typeof normalized2.k == "string" : normalized2.kty !== "oct" && (requiresPrivateKey ? normalized2.kty === "AKP" && typeof normalized2.priv == "string" || typeof normalized2.d == "string" : normalized2.d === void 0 && normalized2.priv === void 0)))
      throw new TypeError(secret ? 'JSON Web Key for symmetric algorithms must have JWK "kty" (Key Type) equal to "oct" and the JWK "k" (Key Value) present' : `JSON Web Key for this operation must be a ${requiresPrivateKey ? "private" : "public"} JWK`);
    if (jwkMatchesOp(entry, normalized2, usage), normalized2.kty === "oct")
      return decode(normalized2.k);
    if (!Object.isFrozen(key2)) {
      const { key_ops } = key2;
      Array.isArray(key_ops) && Object.freeze(key_ops), Object.freeze(key2);
    }
  } else {
    if (!isKeyLike(key2))
      throw invalidKeyType(alg, key2, secret);
    const expectedType = secret ? "secret" : requiresPrivateKey ? "private" : "public";
    if (key2.type !== expectedType && (secret || ["secret", "public", "private"].includes(key2.type)))
      throw new TypeError(`${tag(key2)} instances must be of type "${expectedType}" for the ${alg} algorithm`);
    if (isCryptoKey(key2))
      return key2;
    if (keyObject = key2, keyObject.type === "secret")
      return keyObject.export();
  }
  cache ||= /* @__PURE__ */ new WeakMap();
  const cacheKey = key2;
  let cached = cache.get(cacheKey);
  if (cached?.[alg])
    return cached[alg];
  if (cached || cache.set(cacheKey, cached = {}), keyObject && typeof keyObject.toCryptoKey == "function") {
    const isPublic = keyObject.type === "public", crv = nist[keyObject.asymmetricKeyDetails?.namedCurve], params = entry.resolve?.({ crv, asymmetricKeyType: keyObject.asymmetricKeyType }) ?? entry.subtle;
    return cached[alg] = keyObject.toCryptoKey(params, isPublic, entry.usages[isPublic ? 0 : 1]);
  }
  return normalized2 ??= keyObject.export({ format: "jwk" }), normalized2.alg = alg, cached[alg] = await jwkToKey(entry, normalized2);
}
var cache;
var nist = {
  __proto__: null,
  prime256v1: "P-256",
  secp384r1: "P-384",
  secp521r1: "P-521"
};
function assertCryptoKey(key2) {
  if (!isCryptoKey(key2))
    throw new Error("CryptoKey instance expected");
}
var isCryptoKey = (key2) => {
  if (key2?.[Symbol.toStringTag] === "CryptoKey")
    return true;
  try {
    return key2 instanceof CryptoKey;
  } catch {
    return false;
  }
};
var isKeyObject = (key2) => key2?.[Symbol.toStringTag] === "KeyObject";
var isKeyLike = (key2) => isCryptoKey(key2) || isKeyObject(key2);
function message(msg, actual, ...types) {
  if (types.length > 2) {
    const last = types.pop();
    msg += `one of type ${types.join(", ")}, or ${last}.`;
  } else types.length === 2 ? msg += `one of type ${types[0]} or ${types[1]}.` : msg += `of type ${types[0]}.`;
  return actual == null ? msg += ` Received ${actual}` : typeof actual == "function" && actual.name ? msg += ` Received function ${actual.name}` : typeof actual == "object" && actual != null && actual.constructor?.name && (msg += ` Received an instance of ${actual.constructor.name}`), msg;
}
var invalidKeyInput = (actual, ...types) => message("Key must be ", actual, ...types);
function invalidKeyType(alg, actual, secret) {
  const types = ["CryptoKey", "KeyObject", "JSON Web Key"];
  return secret && types.push("Uint8Array"), new TypeError(message(`Key for the ${alg} algorithm must be `, actual, ...types));
}
var unusable = (name, prop = "algorithm.name") => new TypeError(`CryptoKey does not support this operation, its ${prop} must be ${name}`);
function checkUsage(key2, usage) {
  if (usage && !key2.usages.includes(usage))
    throw new TypeError(`CryptoKey does not support this operation, its usages must include ${usage}.`);
}
function checkModulusLength(alg, key2) {
  const { modulusLength } = key2.algorithm;
  if (typeof modulusLength != "number" || modulusLength < 2048)
    throw new TypeError(`${alg} requires key modulusLength to be 2048 bits or larger`);
}
function checkCryptoKey(key2, expected, usage) {
  const algorithm = key2.algorithm;
  if (algorithm.name !== expected.name)
    throw unusable(expected.name);
  if (expected.hash && algorithm.hash?.name !== expected.hash)
    throw unusable(expected.hash, "algorithm.hash");
  if (expected.namedCurve && algorithm.namedCurve !== expected.namedCurve)
    throw unusable(expected.namedCurve, "algorithm.namedCurve");
  if (expected.length !== void 0 && algorithm.length !== expected.length)
    throw unusable(expected.length, "algorithm.length");
  checkUsage(key2, usage);
}
function snapshotJwk(jwk) {
  return { __proto__: null, ...jwk };
}
function normalizeJwk(jwk) {
  const normalized2 = snapshotJwk(jwk);
  if (normalized2.ext !== void 0 && typeof normalized2.ext != "boolean")
    throw new TypeError('"ext" (Extractable) Parameter must be a boolean');
  if (normalized2.key_ops !== void 0) {
    const value = normalized2.key_ops, keyOps = Array.isArray(value) ? [...value] : void 0;
    if (!keyOps || keyOps.some((operation) => typeof operation != "string") || new Set(keyOps).size !== keyOps.length)
      throw new TypeError('"key_ops" (Key Operations) Parameter must be an array of unique strings');
    normalized2.key_ops = keyOps;
  }
  return normalized2;
}
function validateExtractableOption(extractable) {
  if (extractable !== void 0 && typeof extractable != "boolean")
    throw new TypeError('"extractable" option must be a boolean');
  return extractable;
}
async function jwkToKey(entry, jwk, extractable) {
  if (!entry.kty.includes(jwk.kty))
    throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
  const algorithm = entry.resolve?.({ kty: jwk.kty, crv: jwk.crv }) ?? entry.subtle, isPrivate = !!(jwk.d || jwk.priv), keyData = { ...jwk, ext: extractable ?? jwk.ext };
  return keyData.kty !== "AKP" && delete keyData.alg, delete keyData.use, crypto.subtle.importKey("jwk", keyData, algorithm, keyData.ext ?? !isPrivate, jwk.key_ops ?? entry.usages[isPrivate ? 1 : 0]);
}
async function rawKey(key2, expected, usage, extractable = false) {
  return key2 instanceof Uint8Array && (key2 = await crypto.subtle.importKey("raw", key2, expected, extractable, [usage])), checkCryptoKey(key2, expected, usage), key2;
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/content_encryption.js
var generateCek = (enc) => crypto.getRandomValues(new Uint8Array(enc.cekBits >> 3));
function checkCekLength(cek, expected) {
  const actual = cek.byteLength << 3;
  if (actual !== expected)
    throw new JWEInvalid(`Invalid Content Encryption Key length. Expected ${expected} bits, got ${actual} bits`);
}
var generateIv = (enc) => crypto.getRandomValues(new Uint8Array(enc.ivBits >> 3));
function checkIvLength(enc, iv) {
  if (iv.length << 3 !== enc.ivBits)
    throw new JWEInvalid("Invalid Initialization Vector length");
}
async function cbcKeySetup(enc, cek, usage) {
  if (!(cek instanceof Uint8Array))
    throw new TypeError(invalidKeyInput(cek, "Uint8Array"));
  const keyLengthBits = enc.cekBits >> 1, encKey = await crypto.subtle.importKey("raw", cek.subarray(keyLengthBits >> 3), "AES-CBC", false, [usage]), macKey = await crypto.subtle.importKey("raw", cek.subarray(0, keyLengthBits >> 3), {
    hash: `SHA-${keyLengthBits << 1}`,
    name: "HMAC"
  }, false, ["sign"]);
  return [encKey, macKey, keyLengthBits];
}
async function cbcHmacTag(macKey, macData, keyLengthBits) {
  return new Uint8Array((await crypto.subtle.sign("HMAC", macKey, macData)).slice(0, keyLengthBits >> 3));
}
async function cbcEncrypt(enc, plaintext, cek, iv, aad) {
  const [encKey, macKey, keyLengthBits] = await cbcKeySetup(enc, cek, "encrypt"), ciphertext = new Uint8Array(await crypto.subtle.encrypt({
    iv,
    name: "AES-CBC"
  }, encKey, plaintext)), al = uint64be(aad.length * 8), macData = concat(aad, iv, ciphertext, al), tag2 = await cbcHmacTag(macKey, macData, keyLengthBits);
  return { ciphertext, tag: tag2, iv };
}
async function encrypt(enc, plaintext, cek, iv, aad) {
  if (!isCryptoKey(cek) && !(cek instanceof Uint8Array))
    throw new TypeError(invalidKeyInput(cek, "CryptoKey", "KeyObject", "Uint8Array", "JSON Web Key"));
  if (iv ? checkIvLength(enc, iv) : iv = generateIv(enc), cek instanceof Uint8Array && checkCekLength(cek, enc.cekBits), enc.cbc)
    return cbcEncrypt(enc, plaintext, cek, iv, aad);
  const encKey = await rawKey(cek, enc.subtle, "encrypt"), encrypted = new Uint8Array(await crypto.subtle.encrypt({
    additionalData: aad,
    iv,
    name: "AES-GCM",
    tagLength: 128
  }, encKey, plaintext));
  return { ciphertext: encrypted.subarray(0, -16), tag: encrypted.subarray(-16), iv };
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/key_descriptor.js
function table(entries) {
  const out = { __proto__: null };
  for (const alg in entries)
    out[alg] = { ...entries[alg], alg };
  return out;
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/jwe_algorithms.js
var wrap = [
  ["encrypt", "wrapKey"],
  ["decrypt", "unwrapKey"]
];
var derive = [[], ["deriveBits"]];
var none = [[], []];
function rsaes(bits) {
  return {
    kty: ["RSA"],
    mode: "key-encryption",
    subtle: { name: "RSA-OAEP", hash: `SHA-${bits}` },
    usages: wrap,
    ops: ["wrapKey", "unwrapKey"]
  };
}
function ecdh(mode) {
  return {
    kty: ["EC", "OKP"],
    rawKeyFormats: ["raw"],
    mode,
    subtle: { name: "ECDH" },
    resolve: ({ kty, crv, asymmetricKeyType }) => {
      if (crv === "X25519" || asymmetricKeyType === "x25519")
        return { name: "X25519" };
      if (kty === "OKP")
        throw new JOSENotSupported('Invalid or unsupported JWK "alg" (Algorithm) Parameter value');
      return { name: "ECDH", namedCurve: crv };
    },
    usages: derive,
    ops: [void 0, "deriveBits"]
  };
}
function aeskw(bits, gcm = false) {
  return {
    kty: ["oct"],
    mode: "key-wrapping",
    secret: true,
    subtle: { name: gcm ? "AES-GCM" : "AES-KW", length: bits },
    usages: none,
    ops: gcm ? ["encrypt", "decrypt"] : ["wrapKey", "unwrapKey"]
  };
}
function pbes2() {
  return {
    kty: ["oct"],
    mode: "key-wrapping",
    secret: true,
    subtle: { name: "PBKDF2" },
    usages: none,
    ops: ["deriveBits", "deriveBits"]
  };
}
var JWE = table({
  dir: {
    kty: ["oct"],
    mode: "direct-encryption",
    secret: true,
    subtle: { name: "AES-GCM" },
    usages: none,
    ops: ["encrypt", "decrypt"]
  },
  "RSA-OAEP": rsaes(1),
  "RSA-OAEP-256": rsaes(256),
  "RSA-OAEP-384": rsaes(384),
  "RSA-OAEP-512": rsaes(512),
  "ECDH-ES": ecdh("direct-key-agreement"),
  "ECDH-ES+A128KW": ecdh("key-agreement-with-key-wrapping"),
  "ECDH-ES+A192KW": ecdh("key-agreement-with-key-wrapping"),
  "ECDH-ES+A256KW": ecdh("key-agreement-with-key-wrapping"),
  A128KW: aeskw(128),
  A192KW: aeskw(192),
  A256KW: aeskw(256),
  A128GCMKW: aeskw(128, true),
  A192GCMKW: aeskw(192, true),
  A256GCMKW: aeskw(256, true),
  "PBES2-HS256+A128KW": pbes2(),
  "PBES2-HS384+A192KW": pbes2(),
  "PBES2-HS512+A256KW": pbes2()
});
var contentOps = ["encrypt", "decrypt"];
function contentEncryption(bits, cbc = false) {
  return {
    kty: ["oct"],
    secret: true,
    subtle: { name: cbc ? "AES-CBC" : "AES-GCM", length: bits },
    usages: none,
    ops: contentOps,
    cekBits: bits,
    ivBits: cbc ? 128 : 96,
    cbc
  };
}
var ENC = table({
  A128GCM: contentEncryption(128),
  A192GCM: contentEncryption(192),
  A256GCM: contentEncryption(256),
  "A128CBC-HS256": contentEncryption(256, true),
  "A192CBC-HS384": contentEncryption(384, true),
  "A256CBC-HS512": contentEncryption(512, true)
});
function unsupported2(parameter, name) {
  throw new JOSENotSupported(`Invalid or unsupported "${parameter}" (JWE ${name}) header value`);
}
function jweAlgorithm(alg) {
  return (typeof alg == "string" ? JWE[alg] : void 0) ?? unsupported2("alg", "Algorithm");
}
function isJWECEKTransport(algorithm) {
  return algorithm.mode === "key-wrapping" || algorithm.mode === "key-encryption" || algorithm.mode === "key-agreement-with-key-wrapping";
}
function jweEncryption(enc) {
  return (typeof enc == "string" ? ENC[enc] : void 0) ?? unsupported2("enc", "Encryption Algorithm");
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/key_management.js
function checkEcdhCryptoKey(key2, usage) {
  if (key2.algorithm.name !== "ECDH" && key2.algorithm.name !== "X25519")
    throw new TypeError("CryptoKey does not support this operation, its algorithm.name must be ECDH or X25519");
  checkUsage(key2, usage);
}
async function aeskwWrap(alg, key2, cek) {
  const cryptoKey = await rawKey(key2, jweAlgorithm(alg).subtle, "wrapKey", true), cryptoKeyCek = await crypto.subtle.importKey("raw", cek, { hash: "SHA-256", name: "HMAC" }, true, ["sign"]);
  return new Uint8Array(await crypto.subtle.wrapKey("raw", cryptoKeyCek, cryptoKey, "AES-KW"));
}
function checkRsaKey(alg, key2, usage) {
  checkCryptoKey(key2, jweAlgorithm(alg).subtle, usage), checkModulusLength(alg, key2);
}
async function deriveKey(p2s, alg, p2c, key2) {
  if (!(p2s instanceof Uint8Array) || p2s.length < 8)
    throw new JWEInvalid("PBES2 Salt Input must be 8 or more octets");
  if (!Number.isSafeInteger(p2c) || Math.sign(p2c) !== 1)
    throw new JWEInvalid("PBES2 Count Input must be a positive integer");
  const salt = concat(encode(alg), Uint8Array.of(0), p2s), keyLengthBits = parseInt(alg.slice(13, 16), 10), subtleAlg = {
    hash: `SHA-${alg.slice(8, 11)}`,
    iterations: p2c,
    name: "PBKDF2",
    salt
  }, cryptoKey = await rawKey(key2, jweAlgorithm(alg).subtle, "deriveBits");
  return new Uint8Array(await crypto.subtle.deriveBits(subtleAlg, cryptoKey, keyLengthBits));
}
function lengthAndInput(input) {
  return concat(uint32be(input.length), input);
}
async function concatKdf(Z, keyDataLength, OtherInfo) {
  const dkLen = keyDataLength >> 3, hashLen = 32, reps = Math.ceil(dkLen / hashLen), dk = new Uint8Array(reps * hashLen);
  for (let i = 1; i <= reps; i++) {
    const hashResult = await digest2("SHA-256", concat(uint32be(i), Z, OtherInfo));
    dk.set(hashResult, (i - 1) * hashLen);
  }
  return dk.slice(0, dkLen);
}
async function ecdhesDeriveKey(publicKey, privateKey, algorithmId, keyDataLength, apu = new Uint8Array(), apv = new Uint8Array()) {
  checkEcdhCryptoKey(publicKey), checkEcdhCryptoKey(privateKey, "deriveBits");
  const otherInfo = concat(lengthAndInput(encode(algorithmId)), lengthAndInput(apu), lengthAndInput(apv), uint32be(keyDataLength)), Z = new Uint8Array(await crypto.subtle.deriveBits({
    name: publicKey.algorithm.name,
    public: publicKey
  }, privateKey, publicKey.algorithm.name === "X25519" ? 256 : Math.ceil(parseInt(publicKey.algorithm.namedCurve.slice(-3), 10) / 8) << 3));
  return concatKdf(Z, keyDataLength, otherInfo);
}
function assertEcdhKey(key2) {
  assertCryptoKey(key2);
  const curve = key2.algorithm.namedCurve;
  if (curve !== "P-256" && curve !== "P-384" && curve !== "P-521" && key2.algorithm.name !== "X25519")
    throw new JOSENotSupported("ECDH with the provided key is not allowed or not supported by your javascript runtime");
}
function partyInfo(joseHeader, name) {
  const value = joseHeader[name];
  if (value !== void 0) {
    if (typeof value != "string")
      throw new JWEInvalid(`JOSE Header "${name}" (Agreement Party${name === "apu" ? "U" : "V"}Info) invalid`);
    return decodeBase64url(value, name, JWEInvalid);
  }
}
function checkPartyInfo(apu, apv) {
  if (!(apu === void 0 || apv === void 0 || apu.byteLength !== apv.byteLength)) {
    for (let i = 0; i < apu.byteLength; i++)
      if (apu[i] !== apv[i])
        return;
    throw new JWEInvalid('JOSE Header "apu" and "apv" values must be distinct');
  }
}
async function encryptKeyManagement(entry, enc, inputKey, joseHeader, providedCek, providedParameters = {}) {
  const { alg, mode } = entry, transport = isJWECEKTransport(entry);
  if (providedCek !== void 0 && !transport)
    throw new TypeError(`setContentEncryptionKey cannot be called with JWE "alg" (Algorithm) Header ${alg}`);
  let key2 = await prepareKey(mode === "direct-encryption" ? enc : entry, inputKey, "encrypt");
  if (mode === "direct-encryption")
    return [key2, void 0, void 0];
  const cek = transport ? providedCek ?? generateCek(enc) : void 0;
  cek && checkCekLength(cek, enc.cekBits);
  let encryptedKey, parameters;
  switch (entry.subtle.name) {
    case "ECDH": {
      assertEcdhKey(key2);
      const { apu: providedApu, apv: providedApv } = providedParameters;
      providedApu !== void 0 && assertUint8Array(providedApu, '"apu"'), providedApv !== void 0 && assertUint8Array(providedApv, '"apv"');
      const apu = providedApu ?? partyInfo(joseHeader, "apu"), apv = providedApv ?? partyInfo(joseHeader, "apv");
      checkPartyInfo(apu, apv);
      let ephemeralPrivateKey;
      providedParameters.epk !== void 0 ? ephemeralPrivateKey = await prepareKey(entry, providedParameters.epk, "decrypt") : ephemeralPrivateKey = (await crypto.subtle.generateKey(key2.algorithm, true, ["deriveBits"])).privateKey;
      const subtle = crypto.subtle;
      let exportableEpk = ephemeralPrivateKey;
      if (!exportableEpk.extractable) {
        if (typeof subtle.getPublicKey != "function")
          throw new TypeError('CryptoKey for "epk" must be extractable');
        exportableEpk = await subtle.getPublicKey(ephemeralPrivateKey, []);
      }
      const { x, y, crv, kty } = await subtle.exportKey("jwk", exportableEpk), direct = mode === "direct-key-agreement", derivedKey = await ecdhesDeriveKey(key2, ephemeralPrivateKey, direct ? enc.alg : alg, direct ? enc.cekBits : parseInt(alg.slice(-5, -2), 10), apu, apv), epk = { x, crv, kty };
      if (kty === "EC" && (epk.y = y), parameters = { epk }, providedApu !== void 0 && (parameters.apu = encode2(providedApu)), providedApv !== void 0 && (parameters.apv = encode2(providedApv)), direct)
        return [derivedKey, void 0, parameters];
      key2 = derivedKey;
      break;
    }
    case "RSA-OAEP": {
      assertCryptoKey(key2), checkRsaKey(alg, key2, "encrypt"), encryptedKey = new Uint8Array(await crypto.subtle.encrypt("RSA-OAEP", key2, cek));
      break;
    }
    case "PBKDF2": {
      const { p2c = 2048, p2s = crypto.getRandomValues(new Uint8Array(16)) } = providedParameters;
      key2 = await deriveKey(p2s, alg, p2c, key2), parameters = { p2c, p2s: encode2(p2s) };
      break;
    }
    case "AES-GCM": {
      const iv = providedParameters.iv === void 0 ? crypto.getRandomValues(new Uint8Array(12)) : providedParameters.iv;
      if (!(iv instanceof Uint8Array))
        throw new TypeError('"iv" must be an instance of Uint8Array');
      const wrapped = await encrypt(jweEncryption(alg.slice(0, -2)), cek, key2, iv, new Uint8Array());
      encryptedKey = wrapped.ciphertext, parameters = { iv: encode2(wrapped.iv), tag: encode2(wrapped.tag) };
    }
  }
  if (encryptedKey ??= await aeskwWrap(alg.slice(-6), key2, cek), !(encryptedKey instanceof Uint8Array) || !encryptedKey.byteLength)
    throw new TypeError("JWE key management algorithm did not produce an Encrypted Key");
  return [cek, encryptedKey, parameters];
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/deflate.js
function validateZip(joseHeader, protectedHeader) {
  if (joseHeader.zip !== void 0 && joseHeader.zip !== "DEF")
    throw new JOSENotSupported('Unsupported JWE "zip" (Compression Algorithm) Header Parameter value.');
  if (joseHeader.zip !== void 0 && !protectedHeader?.zip)
    throw new JWEInvalid('JWE "zip" (Compression Algorithm) Header Parameter MUST be in a protected header.');
}
function supported(name) {
  if (typeof globalThis[name] > "u")
    throw new JOSENotSupported(`JWE "zip" (Compression Algorithm) Header Parameter requires the ${name} API.`);
}
async function transform(stream, input, maxLength = 1 / 0) {
  const writer = stream.writable.getWriter();
  writer.write(input).catch(() => {
  }), writer.close().catch(() => {
  });
  const chunks = [];
  let length = 0;
  const reader = stream.readable.getReader();
  for (; ; ) {
    const { value, done } = await reader.read();
    if (done)
      break;
    if (chunks.push(value), length += value.byteLength, maxLength !== 1 / 0 && length > maxLength)
      throw await reader.cancel().catch(() => {
      }), new JWEInvalid("Decompressed plaintext exceeded the configured limit");
  }
  return concat(...chunks);
}
async function compress(input) {
  return supported("CompressionStream"), transform(new CompressionStream("deflate-raw"), input);
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/jwe_encrypt.js
function checkDisjoint(protectedHeader, unprotectedHeader, sharedUnprotectedHeader) {
  if (!isDisjoint(protectedHeader, unprotectedHeader, sharedUnprotectedHeader))
    throw new JWEInvalid("JWE Protected, JWE Shared Unprotected and JWE Per-Recipient Header Parameter names must be disjoint");
}
function checkEncryptHeaders(input, options, sharedHeadersNormalized = false) {
  if (!input[1] && !input[2] && !input[3])
    throw new JWEInvalid("either setProtectedHeader, setUnprotectedHeader, or sharedUnprotectedHeader must be called before #encrypt()");
  options !== void 0 && (input[8] = options?.crit);
  let [, protectedHeader, unprotectedHeader, sharedUnprotectedHeader, aad, cek, iv, keyManagementParameters, crit] = input;
  if (aad !== void 0 && assertUint8Array(aad, "JWE Additional Authenticated Data"), cek !== void 0 && assertUint8Array(cek, "JWE Content Encryption Key"), iv !== void 0 && assertUint8Array(iv, "JWE Initialization Vector"), !sharedHeadersNormalized && protectedHeader !== void 0 && (protectedHeader = serializeJoseHeader(JWEInvalid, protectedHeader)[0], input[1] = protectedHeader), unprotectedHeader !== void 0 && (unprotectedHeader = serializeJoseHeader(JWEInvalid, unprotectedHeader)[0], input[2] = unprotectedHeader), !sharedHeadersNormalized && sharedUnprotectedHeader !== void 0 && (sharedUnprotectedHeader = serializeJoseHeader(JWEInvalid, sharedUnprotectedHeader)[0], input[3] = sharedUnprotectedHeader), keyManagementParameters !== void 0 && !isObject(keyManagementParameters))
    throw new TypeError("JWE Key Management Parameters must be an object");
  checkDisjoint(protectedHeader, unprotectedHeader, sharedUnprotectedHeader);
  const joseHeader = {
    ...protectedHeader,
    ...unprotectedHeader,
    ...sharedUnprotectedHeader
  };
  validateCritDuplicates(JWEInvalid, protectedHeader), validateCrit(JWEInvalid, JWE_RECOGNIZED, crit, protectedHeader, joseHeader), validateZip(joseHeader, protectedHeader);
  const { alg, enc } = joseHeader;
  if (typeof alg != "string" || !alg)
    throw new JWEInvalid('JWE "alg" (Algorithm) Header Parameter missing or invalid');
  const algEntry = JWE[alg];
  if (algEntry?.mode === "integrated-encryption") {
    if (enc !== void 0)
      throw new JWEInvalid('JWE "enc" (Encryption Algorithm) Header Parameter must not be present for integrated encryption');
    if (cek !== void 0)
      throw new TypeError(`setContentEncryptionKey cannot be called with JWE "alg" (Algorithm) Header ${alg}`);
    if (iv !== void 0)
      throw new TypeError(`setInitializationVector cannot be called with JWE "alg" (Algorithm) Header ${alg}`);
    return [joseHeader, void 0, algEntry];
  }
  if (typeof enc != "string" || !enc)
    throw new JWEInvalid('JWE "enc" (Encryption Algorithm) Header Parameter missing or invalid');
  return [joseHeader, jweEncryption(enc), algEntry];
}
async function encryptJWE(input, checked, key2) {
  const [joseHeader, encEntry, selected] = checked, [inputPlaintext, inputProtectedHeader, inputUnprotectedHeader, sharedUnprotectedHeader, aad, providedCek, inputIv, keyManagementParameters, , unprotectedParameters] = input;
  let protectedHeader = inputProtectedHeader, unprotectedHeader = inputUnprotectedHeader;
  const algEntry = selected ?? jweAlgorithm(joseHeader.alg);
  let encryptedKey, parameters, cek;
  algEntry.mode === "integrated-encryption" ? cek = await prepareKey(algEntry, key2, "encrypt") : [cek, encryptedKey, parameters] = await encryptKeyManagement(algEntry, encEntry, key2, joseHeader, providedCek, keyManagementParameters), parameters && (unprotectedParameters ? unprotectedHeader = unprotectedHeader ? { ...unprotectedHeader, ...parameters } : parameters : protectedHeader = protectedHeader ? { ...protectedHeader, ...parameters } : parameters, checkDisjoint(protectedHeader, unprotectedHeader, sharedUnprotectedHeader));
  const encodedProtectedHeader = protectedHeader ? encode2(JSON.stringify(protectedHeader)) : "", encodedAad = aad?.byteLength ? encode2(aad) : void 0, additionalAuthenticatedData = encode(encodedAad ? `${encodedProtectedHeader}.${encodedAad}` : encodedProtectedHeader);
  let plaintext = inputPlaintext;
  joseHeader.zip === "DEF" && (plaintext = await compress(plaintext).catch((cause) => {
    throw cause instanceof JOSENotSupported ? cause : new JWEInvalid("Failed to compress plaintext", { cause });
  }));
  let ciphertext, tag2, iv;
  algEntry.mode === "integrated-encryption" ? [encryptedKey, ciphertext] = await algEntry.encrypt(cek, plaintext, additionalAuthenticatedData, protectedHeader, joseHeader, keyManagementParameters) : { ciphertext, tag: tag2, iv } = await encrypt(encEntry, plaintext, cek, inputIv, additionalAuthenticatedData);
  const jwe = {
    ciphertext: encode2(ciphertext)
  };
  return iv && (jwe.iv = encode2(iv)), tag2 && (jwe.tag = encode2(tag2)), encryptedKey?.byteLength && (jwe.encrypted_key = encode2(encryptedKey)), encodedAad && (jwe.aad = encodedAad), protectedHeader && (jwe.protected = encodedProtectedHeader), sharedUnprotectedHeader && (jwe.unprotected = sharedUnprotectedHeader), unprotectedHeader && (jwe.header = unprotectedHeader), jwe;
}
async function createJWE(input, key2, options) {
  return encryptJWE(input, checkEncryptHeaders(input, options), key2);
}
function compactJWE(jwe) {
  return [jwe.protected, jwe.encrypted_key, jwe.iv, jwe.ciphertext, jwe.tag].join(".");
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/jws_algorithms.js
var sig = [["verify"], ["sign"]];
function hmac(bits) {
  const subtle = { name: "HMAC", hash: `SHA-${bits}` };
  return { kty: ["oct"], secret: true, subtle, signing: subtle, usages: sig };
}
function rsa(bits, saltLength) {
  const subtle = { name: saltLength ? "RSA-PSS" : "RSASSA-PKCS1-v1_5", hash: `SHA-${bits}` };
  return {
    kty: ["RSA"],
    subtle,
    signing: saltLength ? { ...subtle, saltLength } : subtle,
    usages: sig,
    minRsaBits: 2048
  };
}
function ecdsa(crv, bits) {
  return {
    kty: ["EC"],
    crv,
    rawKeyFormats: ["raw"],
    subtle: { name: "ECDSA", namedCurve: crv },
    signing: { name: "ECDSA", hash: `SHA-${bits}` },
    usages: sig
  };
}
function eddsa() {
  const subtle = { name: "Ed25519" };
  return {
    kty: ["OKP"],
    crv: "Ed25519",
    rawKeyFormats: ["raw"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
function mldsa(parameterSet) {
  const subtle = { name: `ML-DSA-${parameterSet}` };
  return {
    kty: ["AKP"],
    rawKeyFormats: ["raw-public", "raw-seed"],
    subtle,
    signing: subtle,
    usages: sig
  };
}
var JWS = table({
  HS256: hmac(256),
  HS384: hmac(384),
  HS512: hmac(512),
  RS256: rsa(256),
  RS384: rsa(384),
  RS512: rsa(512),
  PS256: rsa(256, 32),
  PS384: rsa(384, 48),
  PS512: rsa(512, 64),
  ES256: ecdsa("P-256", 256),
  ES384: ecdsa("P-384", 384),
  ES512: ecdsa("P-521", 512),
  EdDSA: eddsa(),
  Ed25519: eddsa(),
  "ML-DSA-44": mldsa(44),
  "ML-DSA-65": mldsa(65),
  "ML-DSA-87": mldsa(87)
});

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/jwe/compact/encrypt.js
var CompactEncrypt = class {
  #input;
  constructor(plaintext) {
    assertUint8Array(plaintext, "plaintext"), this.#input = [plaintext];
  }
  setContentEncryptionKey(cek) {
    return assertNotSet(this.#input[5], "setContentEncryptionKey"), this.#input[5] = cek, this;
  }
  setInitializationVector(iv) {
    return assertNotSet(this.#input[6], "setInitializationVector"), this.#input[6] = iv, this;
  }
  setProtectedHeader(protectedHeader) {
    return assertNotSet(this.#input[1], "setProtectedHeader"), this.#input[1] = protectedHeader, this;
  }
  setKeyManagementParameters(parameters) {
    return assertNotSet(this.#input[7], "setKeyManagementParameters"), this.#input[7] = parameters, this;
  }
  async encrypt(key2, options) {
    return compactJWE(await createJWE([...this.#input], key2, options));
  }
};

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/key_algorithm.js
var algArgument = '"alg" (Algorithm)';
function unsupportedAlg(source = 'JWK "alg" (Algorithm) Parameter') {
  throw new JOSENotSupported(`Invalid or unsupported ${source} value`);
}
function keyAlgorithm(alg, source) {
  return (typeof alg == "string" ? JWS[alg] ?? JWE[alg] : void 0) ?? unsupportedAlg(source);
}

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/lib/asn1.js
var bytesEqual = (a, b) => {
  if (a.byteLength !== b.length)
    return false;
  for (let i = 0; i < a.byteLength; i++)
    if (a[i] !== b[i])
      return false;
  return true;
};
var createASN1State = (data) => ({ data, pos: 0 });
var readByte = (state) => {
  const byte = state.data[state.pos++];
  if (byte === void 0)
    throw new Error("Unexpected end of ASN.1 input");
  return byte;
};
var parseLength = (state) => {
  const first = readByte(state);
  if (first & 128) {
    const lengthOfLen = first & 127;
    let length = 0;
    for (let i = 0; i < lengthOfLen; i++)
      length = length << 8 | readByte(state);
    return length;
  }
  return first;
};
var expectTag = (state, expectedTag, errorMessage) => {
  if (readByte(state) !== expectedTag)
    throw new Error(errorMessage);
};
var getSubarray = (state, length) => {
  if (length < 0 || state.pos + length > state.data.length)
    throw new Error("Unexpected end of ASN.1 input");
  const result = state.data.subarray(state.pos, state.pos + length);
  return state.pos += length, result;
};
var parseAlgorithmOID = (state) => {
  expectTag(state, 6, "Expected algorithm OID");
  const oidLen = parseLength(state);
  return getSubarray(state, oidLen);
};
function parseKeyHeader(state, keyFormat) {
  if (expectTag(state, 48, `Invalid ${keyFormat === "spki" ? "SPKI" : "PKCS#8"} structure`), parseLength(state), keyFormat === "pkcs8") {
    expectTag(state, 2, "Expected version field");
    const length = parseLength(state);
    state.pos += length;
  }
  expectTag(state, 48, "Expected algorithm identifier"), parseLength(state);
}
var parseECAlgorithmIdentifier = (state) => {
  const algOid = parseAlgorithmOID(state);
  if (bytesEqual(algOid, [43, 101, 110]))
    return "X25519";
  if (!bytesEqual(algOid, [42, 134, 72, 206, 61, 2, 1]))
    throw new Error("Unsupported key algorithm");
  expectTag(state, 6, "Expected curve OID");
  const curveOidLen = parseLength(state), curveOid = getSubarray(state, curveOidLen);
  if (bytesEqual(curveOid, [42, 134, 72, 206, 61, 3, 1, 7]))
    return "P-256";
  if (bytesEqual(curveOid, [43, 129, 4, 0, 34]))
    return "P-384";
  if (bytesEqual(curveOid, [43, 129, 4, 0, 35]))
    return "P-521";
  throw new Error("Unsupported named curve");
};
var genericImport = async (keyFormat, keyData, alg, options) => {
  const extractable = validateExtractableOption(options?.extractable), entry = keyAlgorithm(alg, algArgument);
  entry.secret && unsupportedAlg(algArgument);
  const isPublic = keyFormat === "spki";
  let algorithm;
  if (entry.resolve)
    try {
      const state = createASN1State(keyData);
      parseKeyHeader(state, keyFormat), algorithm = entry.resolve({ crv: parseECAlgorithmIdentifier(state) });
    } catch (cause) {
      throw new JOSENotSupported("Invalid or unsupported key format", { cause });
    }
  else
    algorithm = entry.subtle;
  return crypto.subtle.importKey(keyFormat, keyData, algorithm, extractable ?? isPublic, entry.usages[isPublic ? 0 : 1]);
};
var processPEMData = (pem, pattern) => decodeBase64(pem.replace(pattern, ""));
var fromSPKI = (pem, alg, options) => {
  const keyData = processPEMData(pem, /(?:-----(?:BEGIN|END) PUBLIC KEY-----|\s)/g);
  return genericImport("spki", keyData, alg, options);
};

// node_modules/.pnpm/jose@6.3.1/node_modules/jose/dist/webapi/key/import.js
async function importSPKI(spki, alg, options) {
  if (typeof spki != "string" || spki.indexOf("-----BEGIN PUBLIC KEY-----") !== 0)
    throw new TypeError('"spki" must be SPKI formatted string');
  return fromSPKI(spki, alg, options);
}

// lib/diagnosticsPublicKey.ts
var diagnosticsPublicKey = `-----BEGIN PUBLIC KEY-----
MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAsbMdHpkIRUGGHDKXQMei
OfR6VgDkt8T6PETyvkSnY683L5ocm+Bw05vGL0/mL5KJt0Xd3kM50zUeY/9vkKLP
xIXjRNGtcMxoaN0JLlr+/H7N3njoQqZnjEpYVB+7UefSZw5LIn2PvVvIkqTO0ypH
5pZQKW2AjNTWEWLSXPibzrqRiXxNK5n2xKS0B0GbC6a0PiD667sY5wlk37Cdy2RU
kAWpr68eytmNG+akXJc6BgQ6DNFdTQtqWPjSlkjwgfwDnkU/f6vgWu9fQaSuiL1h
edF6gSsh3iMf4KviH0I3p62+op+lrOSyqnZTEawr4sISo0Igtm6x3MtsXAL2gRz9
bAvY6OTilFidszZvAIn+GenFKGs8wN+X38qO47gbHGDCVLYJelF7rxm+KYK7kCfa
JIygmA2WWUJ8v89NFGN/98mNaIC/onz2PsoSDhtruGSiAz8AyH1yPsYRapByhj3b
LPFBsPm8rPthnXxZNuMJuLmRYm2EwEbG9RJUXY5BxrudAgMBAAE=
-----END PUBLIC KEY-----`;

// src/browser/diagnostic-encryption.js
var key;
async function encryptRecognitionDiagnostic(record, publicKey = diagnosticsPublicKey) {
  const bytes = new Blob([JSON.stringify(record)]).stream().pipeThrough(new CompressionStream("gzip"));
  const compressed = new Uint8Array(await new Response(bytes).arrayBuffer());
  const recipient = publicKey === diagnosticsPublicKey ? await (key ??= importSPKI(publicKey, "RSA-OAEP-256")) : await importSPKI(publicKey, "RSA-OAEP-256");
  return new CompactEncrypt(compressed).setProtectedHeader({
    alg: "RSA-OAEP-256",
    enc: "A256GCM",
    cty: "application/gzip"
  }).encrypt(recipient);
}

// src/browser/recognition-feedback.js
var recent = [];
var listeners = /* @__PURE__ */ new Set();
var limit = 20;
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = bytes[6] & 15 | 64;
  bytes[8] = bytes[8] & 63 | 128;
  const value = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}
function notify() {
  for (const listener of listeners) listener();
}
async function imageData(png) {
  if (typeof png === "string") return png;
  return new Promise((resolve2, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve2(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(png);
  });
}
function recognitionLog(selection, intent) {
  return {
    id: uuid(),
    at: (/* @__PURE__ */ new Date()).toISOString(),
    intent,
    scope: selection.scope,
    format: selection.format,
    decimalPlaces: selection.decimalPlaces,
    backgroundIncluded: selection.screen === true,
    png: selection.png,
    reads: []
  };
}
function resultData(value) {
  if (!value) return void 0;
  const output = Object.fromEntries(["text", "latex", "answer", "status", "content", "type", "warning", "feedback", "review", "calculationSource"].filter((name) => typeof value[name] === "string" || typeof value[name] === "boolean").map((name) => [name, value[name]]));
  for (const name of ["ink", "readings", "parts", "formulas", "sourceFormulas", "calculatorParts"])
    if (Array.isArray(value[name])) output[name] = value[name].filter((item) => typeof item === "string");
  if (Array.isArray(value.answers)) output.answers = value.answers.filter((item) => item && typeof item.value === "string").map(({ id, value: value2, calculation }) => ({ id: typeof id === "string" ? id : void 0, value: value2, calculation: typeof calculation === "string" ? calculation : void 0 }));
  if (value.review && typeof value.review === "object") output.review = resultData(value.review);
  return output;
}
async function recognitionDiagnostic(record, id, mode, { image = true, result = true } = {}) {
  if (mode !== "feedback") throw Error("Recognition logs require manual feedback");
  const { png, reads, output, source, scope, intent, format, decimalPlaces: decimalPlaces2, elapsedMs, outcome, backgroundIncluded } = record;
  result = result && (!record.protectedContent || backgroundIncluded && image);
  const input = reads[0]?.png || png;
  const body = image ? { png: await imageData(input), ...recognitionRequest(format), formulaMode: "shared" } : void 0;
  return {
    schema: 1,
    id,
    at: record.at,
    category: "recognition",
    event: "recognize",
    version: record.version,
    payload: {
      source,
      scope,
      intent,
      format,
      decimalPlaces: decimalPlaces2,
      elapsedMs,
      outcome,
      backgroundIncluded,
      mode,
      recognitionId: record.id,
      ...body ? { input: JSON.stringify(body) } : {},
      ...image && input !== png ? { selectionImage: await imageData(png) } : {},
      ...result && output ? { output: JSON.stringify(output) } : {},
      reads: await Promise.all(reads.map(async (read) => ({
        elapsedMs: read.elapsedMs,
        outcome: read.outcome,
        ...image ? { png: await imageData(read.png), ...read.reviewPng ? { reviewPng: await imageData(read.reviewPng) } : {} } : {},
        ...result && read.output ? { output: read.output } : {}
      })))
    }
  };
}
function recognitionFeedback({
  header,
  container,
  local,
  identity,
  upload,
  source,
  version,
  reveal,
  protectedContent = false,
  encrypt: encrypt2 = encryptRecognitionDiagnostic
}) {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "inkFeedbackButton";
  trigger.textContent = "!";
  trigger.hidden = true;
  header.append(trigger);
  let owner, dialog;
  const records = () => recent.filter((record) => record.owner === owner);
  const update = () => {
    const title = local("反馈识别错误", "Report recognition problem");
    if (trigger.title !== title) trigger.title = title;
    if (trigger.getAttribute("aria-label") !== title) trigger.setAttribute("aria-label", title);
    if (trigger.hidden === !!records().length) trigger.hidden = !records().length;
  };
  listeners.add(update);
  async function refresh() {
    const state = await identity();
    if (owner !== state.owner) {
      dialog?.close();
      owner = state.owner;
    }
    update();
    return state;
  }
  async function send(record, choices2, cache2) {
    const state = await identity();
    if (state.owner !== record.owner || !state.owner) return false;
    cache2.id ??= uuid();
    cache2.envelope ??= await encrypt2(await recognitionDiagnostic(record, cache2.id, "feedback", choices2));
    const current = await identity();
    if (current.owner !== record.owner) return false;
    const receipt = await upload({ id: cache2.id, envelope: cache2.envelope, automatic: false, owner: record.owner });
    if (receipt?.id !== cache2.id) throw Error(local("上传回执不匹配", "Upload receipt mismatch"));
    return true;
  }
  function begin(selection, intent) {
    const state = refresh().catch(() => ({}));
    const record = recognitionLog(selection, intent);
    record.protectedContent = protectedContent;
    const retainResult = !protectedContent || record.backgroundIncluded;
    const started = performance.now();
    const trace = {
      async read(png, execute, reviewPng) {
        const start = performance.now();
        try {
          const value = await execute();
          record.reads.push({ png, reviewPng, elapsedMs: Math.round(performance.now() - start), outcome: "ready", output: retainResult ? resultData(value) : void 0 });
          return value;
        } catch (error) {
          record.reads.push({ png, reviewPng, elapsedMs: Math.round(performance.now() - start), outcome: "error" });
          throw error;
        }
      },
      finish(output, outcome) {
        const elapsedMs = Math.round(performance.now() - started);
        void state.then((current) => {
          if (!current.owner) return;
          Object.assign(record, { owner: current.owner, source, version, output: retainResult ? resultData(output) : void 0, outcome, elapsedMs });
          recent.unshift(record);
          if (recent.length > limit) recent.pop();
          notify();
          if (owner === current.owner) reveal();
        });
      }
    };
    return trace;
  }
  trigger.addEventListener("click", async (event) => {
    if (!event.isTrusted || dialog?.open) return;
    await refresh().catch(() => {
    });
    const available = records();
    if (!available.length) return;
    dialog = document.createElement("dialog");
    dialog.className = "inkFeedbackDialog";
    const add = (parent, tag2, text) => {
      const item = document.createElement(tag2);
      if (text) item.textContent = text;
      parent.append(item);
      return item;
    };
    const heading = add(dialog, "h2", local("反馈识别错误", "Report recognition problem"));
    dialog.setAttribute("aria-label", heading.textContent);
    const describe = (record) => local(record.intent === "submit" ? "提交" : "识别", record.intent === "submit" ? "Submit" : "Recognize") + " · " + new Date(record.at).toLocaleTimeString() + " · " + (record.backgroundIncluded ? local("包含选中的网页背景", "Selected page background included") : local("仅笔迹", "Ink only"));
    add(dialog, "p", local("请选择本次要发送的识别记录。仅主动确认后加密发送所选内容。", "Choose the recognition records to send. Selected content is encrypted and sent only after you confirm."));
    add(dialog, "p", describe(available[0]));
    const details = add(dialog, "div");
    details.className = "inkFeedbackDetails";
    details.hidden = !protectedContent;
    const checkbox = (parent, name, checked) => {
      const label = add(parent, "label");
      const input = add(label, "input");
      input.type = "checkbox";
      input.checked = checked;
      label.append(name);
      return input;
    };
    const image = checkbox(details, local("识别图片（按当次背景选择）", "Recognition images (as originally selected)"), !protectedContent);
    const result = checkbox(details, local("识别结果", "Recognition results"), !protectedContent);
    if (protectedContent) add(details, "p", local("仅笔迹识别不会附带可能关联题面的识别结果。若纳入网页背景，需同时选择图片和结果才发送结果。", "Ink-only reports omit results that may contain question content. With page background, both image and result must be selected to send results."));
    add(details, "strong", local("选择识别记录", "Choose recognition records"));
    const selected = available.map((record, i) => {
      const input = checkbox(details, describe(record), i === 0);
      if (protectedContent) {
        const preview = add(details, "details");
        add(preview, "summary", local("预览识别图片", "Preview recognition images"));
        preview.addEventListener("toggle", async () => {
          if (!preview.open || preview.querySelector("img")) return;
          const images = [record.png, ...record.reads.flatMap((read) => [read.png, read.reviewPng])].filter(Boolean);
          for (const png of new Set(images)) {
            const picture = add(preview, "img");
            picture.alt = local("当次识别选区", "Recognition selection");
            picture.style.maxWidth = "100%";
            picture.style.maxHeight = "25vh";
            picture.src = await imageData(png);
          }
        });
      }
      return { record, input, caches: /* @__PURE__ */ new Map() };
    });
    const status = add(dialog, "output");
    status.setAttribute("role", "status");
    const controls2 = add(dialog, "div");
    controls2.className = "inkFeedbackControls";
    const close = add(controls2, "button", local("关闭", "Close"));
    const more = add(controls2, "button", local("更多", "More"));
    const submit = add(controls2, "button", local("确定提交", "Send report"));
    submit.className = "primary";
    close.onclick = () => dialog.close();
    more.onclick = () => {
      details.hidden = !details.hidden;
      more.textContent = details.hidden ? local("更多", "More") : local("收起", "Less");
    };
    let sending = false;
    dialog.addEventListener("cancel", (event2) => {
      if (sending) event2.preventDefault();
    });
    submit.onclick = async (event2) => {
      if (sending || !event2.isTrusted) return;
      const chosen = selected.filter((item) => item.input.checked);
      if (!chosen.length) {
        status.textContent = local("请选择至少一条记录", "Select at least one record");
        return;
      }
      const choices2 = { image: image.checked, result: result.checked };
      const cacheKey = JSON.stringify(choices2);
      sending = true;
      for (const button of controls2.children) button.disabled = true;
      for (const input of details.querySelectorAll("input")) input.disabled = true;
      status.textContent = local("正在上传…", "Uploading…");
      try {
        for (const item of chosen) {
          if (!item.caches.has(cacheKey)) item.caches.set(cacheKey, {});
          const cache2 = item.caches.get(cacheKey);
          if (!cache2.sent) cache2.sent = await send(item.record, choices2, cache2);
          if (!cache2.sent) throw Error(local("请登录原账号后重试", "Sign into the original account and retry"));
        }
        status.textContent = local("反馈已提交", "Report sent");
        submit.hidden = more.hidden = true;
      } catch {
        status.textContent = local("上传未完成，可重试。已成功的记录不会重复上传。", "Upload incomplete. Retry; completed records will not be resent.");
      } finally {
        sending = false;
        for (const button of controls2.children) button.disabled = false;
        for (const input of details.querySelectorAll("input")) input.disabled = false;
      }
    };
    container.append(dialog);
    const popup = dialog;
    popup.addEventListener("close", () => {
      popup.remove();
      if (dialog === popup) dialog = void 0;
      trigger.focus({ preventScroll: true });
    }, { once: true });
    dialog.showModal();
  });
  void refresh().catch(() => {
  });
  return { begin, refresh, dispose: () => {
    listeners.delete(update);
    dialog?.close();
  } };
}

// src/renderer/annotation/captureResult.ts
function captureResultSlot(slot, preview, parts, copy, fill, t, rows) {
  function control(parent, kind, child) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `ac-button ${kind}`;
    button.append(child);
    parent.append(button);
    return button;
  }
  const labels = [];
  function copyAction(target, index) {
    const label = () => t(parts.length > 1 && index === void 0 ? "复制全部" : "复制");
    target.title = label();
    labels.push(() => {
      target.title = target.dataset.copy === "success" ? t("已复制到剪贴板") : target.dataset.copy === "error" ? t("复制失败") : label();
      if (index !== void 0 && !rows)
        target.textContent = `${t("复制")} ${index + 1}`;
    });
    target.addEventListener("click", async (event) => {
      if (!event.isTrusted || target.disabled) return;
      target.disabled = true;
      target.dataset.copy = "";
      target.title = label();
      try {
        await copy(index);
        target.title = t("已复制到剪贴板");
        target.dataset.copy = "success";
      } catch {
        target.title = t("复制失败");
        target.dataset.copy = "error";
      } finally {
        target.disabled = false;
      }
    });
  }
  copyAction(control(slot, "ac-capture-result", preview));
  function fillAction(parent, run) {
    const button = control(parent, "ac-primary ac-fill-result", t("填入"));
    button.title = t("填入答题框，不提交答案");
    labels.push(() => {
      button.textContent = t("填入");
      button.title = t("填入答题框，不提交答案");
    });
    button.addEventListener("click", (event) => {
      if (event.isTrusted) run();
    });
  }
  if (fill) fillAction(slot, fill);
  if (parts.length > 1) {
    const actions = document.createElement("div");
    actions.className = "ac-result-part-actions";
    slot.append(actions);
    parts.forEach((_, index) => {
      const row = rows?.[index];
      if (row) {
        const line = document.createElement("div");
        line.className = "ac-result-row";
        line.dataset.index = String(index + 1);
        actions.append(line);
        copyAction(
          control(line, "ac-copy-result-part", row.preview),
          index
        );
        if (row.fill) fillAction(line, row.fill);
        return;
      }
      copyAction(
        control(
          actions,
          "ac-copy-result-part",
          `${t("复制")} ${index + 1}`
        ),
        index
      );
    });
  }
  return () => {
    for (const refresh of labels) refresh();
  };
}

// scripts/build-inputs/calculator/calculator-policy.js
var subscripts = "₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ";
var plainSubscripts = "0123456789aehijklmnoprstuvx";
var superscripts = "⁰¹²³⁴⁵⁶⁷⁸⁹";
var reserved = /* @__PURE__ */ new Set(["Ans", "ans", "answer", "i", "Infinity", "NaN", "true", "false", "null", "undefined", "logBase"]);
function normalizeVariableName(name) {
  return name.trim().normalize("NFC").replace(/_\{([\p{L}\p{Nd}]+)\}/gu, "_$1").replace(/[₀-₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ]+/gu, (value) => "_" + [...value].map((char) => plainSubscripts[subscripts.indexOf(char)]).join("")).replace(/\^(?:\{(\d+)\}|(\d+))$/u, (_, grouped, digits) => [...grouped || digits].map((digit) => superscripts[digit]).join(""));
}
function assignableVariable(name) {
  return /^[\p{L}][\p{L}\p{M}\p{Nd}_⁰¹²³⁴⁵⁶⁷⁸⁹]{0,23}$/u.test(name) && name !== "π" && !reserved.has(name) && (!Object.hasOwn(constants, name) || name === "G") && !Object.hasOwn(functions, name);
}
var optionalModules = [
  "modular",
  "machine_learning",
  "physics",
  "chemistry",
  "signal",
  "programmer",
  "astronomy",
  "geography",
  "finance",
  "optimization",
  "ecology"
];
var unrestrictedCalculator = Object.freeze({ level: "cas", enable_modules: Object.freeze(optionalModules) });
var constants = {
  pi: ["π", "圆周率", "Pi", Math.PI, ""],
  e: ["e", "欧拉数", "Euler’s number", Math.E, ""],
  c: ["c", "真空光速", "Speed of light", 299792458, "m/s"],
  h: ["h", "普朗克常数", "Planck constant", 662607015e-42, "J·s"],
  hbar: ["ℏ", "约化普朗克常数", "Reduced Planck constant", 1054571817e-43, "J·s"],
  g0: ["g₀", "标准重力加速度", "Standard gravity", 9.80665, "m/s²"],
  G: ["G", "万有引力常数", "Gravitational constant", 66743e-15, "m³/(kg·s²)"],
  k_B: ["kᵦ", "玻尔兹曼常数", "Boltzmann constant", 1380649e-29, "J/K"],
  N_A: ["Nₐ", "阿伏伽德罗常数", "Avogadro constant", 602214076e15, "mol⁻¹"],
  q_e: ["e₀", "元电荷", "Elementary charge", 1602176634e-28, "C"],
  R: ["R", "摩尔气体常数", "Molar gas constant", 8.31446261815324, "J/(mol·K)"]
};
var functions = {
  log: ["ln", 1, 1, 2],
  log10: ["log10", 1, 1],
  ln: ["ln", 1, 1],
  sqrt: ["sqrt", 1, 1],
  abs: ["abs", 1, 1],
  exp: ["exp", 2, 1],
  cbrt: ["cbrt", 2, 1],
  sin: ["sin", 2, 1],
  cos: ["cos", 2, 1],
  tan: ["tan", 2, 1],
  asin: ["asin", 2, 1],
  acos: ["acos", 2, 1],
  atan: ["atan", 2, 1],
  sinh: ["sinh", 2, 1],
  cosh: ["cosh", 2, 1],
  tanh: ["tanh", 2, 1],
  floor: ["floor", 2, 1],
  ceil: ["ceil", 2, 1],
  round: ["round", 2, 1, 2],
  factorial: ["factorial", 2, 1],
  nCr: ["combinations", 2, 2],
  nPr: ["permutations", 2, 2],
  combinations: ["combinations", 2, 2],
  permutations: ["permutations", 2, 2]
};
var tools = [
  ["graph", "函数绘图", "Graph", [["plot", "绘制 y=f(x)", "Plot y=f(x)", [
    ["expression", "函数 f(x)", "Function f(x)", "sin(x)"],
    ["lower", "x 最小值", "x minimum", "-10"],
    ["upper", "x 最大值", "x maximum", "10"]
  ]]]],
  ["integral", "数值积分", "Integral", [["definite_integral", "定积分", "Definite integral", [
    ["expression", "被积函数 f(x)", "Integrand f(x)", "x^2"],
    ["lower", "下限", "Lower bound", "0"],
    ["upper", "上限", "Upper bound", "1"]
  ]]]],
  ["matrix", "矩阵", "Matrices", [
    ["matrix_multiply", "矩阵乘法 A·B", "Multiply A·B", [["a", "矩阵 A", "Matrix A", "[[1,2],[3,4]]"], ["b", "矩阵 B", "Matrix B", "[[2,0],[0,2]]"]]],
    ["determinant", "行列式", "Determinant", [["a", "矩阵 A", "Matrix A", "[[1,2],[3,4]]"]]],
    ["transpose", "转置", "Transpose", [["a", "矩阵 A", "Matrix A", "[[1,2],[3,4]]"]]],
    ["matrix_inverse", "逆矩阵", "Inverse matrix", [["a", "矩阵 A", "Matrix A", "[[1,2],[3,4]]"]]],
    ["linear_system", "线性方程组 Ax=b", "Linear system Ax=b", [["a", "矩阵 A", "Matrix A", "[[1,2],[3,4]]"], ["b", "向量 b", "Vector b", "[5,11]"]]]
  ]],
  ["probability", "概率分布", "Probability", [
    ["normal_cdf", "正态累计概率", "Normal CDF", [["x", "x", "x", "1.96"], ["mean", "均值 μ", "Mean μ", "0"], ["sd", "标准差 σ", "Standard deviation σ", "1"]]],
    ["normal_quantile", "正态分位数", "Normal quantile", [["p", "概率 p", "Probability p", "0.975"], ["mean", "均值 μ", "Mean μ", "0"], ["sd", "标准差 σ", "Standard deviation σ", "1"]]],
    ["binomial_pmf", "二项点概率", "Binomial PMF", [["x", "成功次数 k", "Successes k", "3"], ["n", "试验次数 n", "Number of trials n", "10"], ["p", "单次成功概率 p", "Success probability p", "0.5"]]],
    ["binomial_cdf", "二项累计概率", "Binomial CDF", [["x", "成功次数 k", "Successes k", "3"], ["n", "试验次数 n", "Number of trials n", "10"], ["p", "单次成功概率 p", "Success probability p", "0.5"]]],
    ["poisson_pmf", "泊松点概率", "Poisson PMF", [["x", "次数 k", "Count k", "2"], ["rate", "均值 λ", "Rate λ", "3"]]],
    ["student_t_cdf", "Student t 累计概率", "Student t CDF", [["x", "t 值", "t value", "2"], ["df", "自由度", "Degrees of freedom", "12"]]]
  ]],
  ["statistics", "统计与回归", "Statistics", [
    ["describe", "描述统计", "Descriptive statistics", [["x", "数据", "Data", "1,2,3,4"]]],
    ["linear_regression", "一元线性回归", "Linear regression", [["x", "自变量 x", "Predictors x", "1,2,3"], ["y", "因变量 y", "Responses y", "2,4,6"]]]
  ]],
  ["modular", "精确模幂", "Modular powers", [["modular_power", "计算余数", "Compute remainder", [
    ["expression", "整数幂表达式", "Integer power expression", "(-7)^12345678901234567890"],
    ["modulus", "正整数模数", "Positive modulus", "101"]
  ]]]],
  ["symbolic", "符号运算", "CAS", [
    ["antiderivative", "不定积分", "Antiderivative", [["expression", "被积函数", "Integrand", "x^2"], ["variable", "变量", "Variable", "x"]]],
    ["solve", "解方程", "Solve equation", [["expression", "方程", "Equation", "x^2=2"], ["variable", "变量", "Variable", "x"]]],
    ["differentiate", "求导", "Differentiate", [["expression", "函数", "Function", "x^3"], ["variable", "变量", "Variable", "x"]]],
    ["simplify", "化简", "Simplify", [["expression", "表达式", "Expression", "(x+1)^2-x^2"]]]
  ]]
];
var vector = (id, zh, en, example) => [id, zh, en, example];
var logits = vector("x", "输入值 / logits", "Inputs / logits", "1000,1001,1002");
var pair = [vector("x", "向量 x", "Vector x", "1,2,3"), vector("y", "向量 y", "Vector y", "3,2,1")];
tools.push(
  ["machine_learning", "机器学习", "Machine learning", [
    ["sigmoid", "Sigmoid", "Sigmoid", [logits]],
    ["softplus", "Softplus", "Softplus", [logits]],
    ["relu", "ReLU", "ReLU", [logits]],
    ["softmax", "Softmax", "Softmax", [logits]],
    ["log_softmax", "Log-Softmax", "Log-Softmax", [logits]],
    ["cross_entropy", "交叉熵（logits）", "Cross-entropy (logits)", [logits, ["label", "正确类别（从 1 开始）", "Target class (1-based)", "3"]]],
    ["mse", "均方误差", "Mean squared error", pair],
    ["cosine_similarity", "余弦相似度", "Cosine similarity", pair],
    ["standardize", "Z-score 标准化", "Z-score scaling", [pair[0]]],
    ["min_max", "Min–Max 归一化", "Min–max scaling", [pair[0]]],
    ["classification", "分类指标", "Classification metrics", [["a", "真实标签", "Actual labels", "cat,dog,cat"], ["b", "预测标签", "Predicted labels", "cat,cat,cat"]]],
    ["pca", "主成分分析", "Principal component analysis", [["a", "样本矩阵（每行一个样本）", "Sample matrix (one row per sample)", "[[1,3],[2,4],[3,5]]"]]]
  ]],
  ["physics", "物理与工程", "Physics and engineering", [
    ["convert_units", "单位换算", "Convert units", [["value", "带单位的数值", "Quantity with unit", "9.8 m/s^2"], ["unit", "目标单位", "Target unit", "cm/s^2"]]],
    ["ohms_law", "欧姆定律", "Ohm’s law", [["voltage", "电压 (V)", "Voltage (V)", "12"], ["resistance", "电阻 (Ω)", "Resistance (Ω)", "4"]]],
    ["rc_time", "RC 时间常数", "RC time constant", [["resistance", "电阻 (Ω)", "Resistance (Ω)", "10000"], ["capacitance", "电容 (F)", "Capacitance (F)", "0.0001"]]],
    ["ideal_gas", "理想气体压强", "Ideal gas pressure", [["amount", "物质的量 (mol)", "Amount (mol)", "1"], ["temperature", "温度 (K)", "Temperature (K)", "273.15"], ["volume", "体积 (m³)", "Volume (m³)", "0.0224"]]]
  ]],
  ["chemistry", "化学", "Chemistry", [
    ["balance", "化学方程式配平", "Balance equation", [["expression", "反应式", "Reaction", "Fe + O2 -> Fe2O3"]]],
    ["dilution", "稀释浓度", "Diluted concentration", [["concentration", "初始浓度 (mol/L)", "Initial concentration (mol/L)", "1"], ["initial", "初始体积 (L)", "Initial volume (L)", "0.1"], ["final", "稀释后体积 (L)", "Final volume (L)", "0.25"]]]
  ]],
  ["signal", "信号与频谱", "Signal and spectrum", [["fft", "实数 FFT", "Real FFT", [["x", "等间隔采样值（长度为 2 的幂）", "Equally spaced samples (power-of-two length)", "0,1,0,-1"], ["rate", "采样率 (Hz)", "Sample rate (Hz)", "4"]]]]],
  ["programmer", "进制与位运算", "Bases and bits", [
    ["base_convert", "进制转换", "Convert base", [["value", "整数", "Integer", "FF"], ["from", "原进制", "Input base", "16"], ["to", "输出进制", "Output base", "2"]]],
    ["bit_and", "位与", "Bitwise AND", [["a", "十进制整数 A", "Decimal integer A", "12"], ["b", "十进制整数 B", "Decimal integer B", "10"]]],
    ["bit_xor", "位异或", "Bitwise XOR", [["a", "十进制整数 A", "Decimal integer A", "12"], ["b", "十进制整数 B", "Decimal integer B", "10"]]]
  ]],
  ["astronomy", "天文", "Astronomy", [["moon_phase", "月相角", "Lunar phase angle", [["date", "UTC 日期", "UTC date", "2026-11-22"]]]]],
  ["geography", "地理", "Geography", [["geodesic", "椭球测地距离", "Ellipsoidal geodesic distance", [
    ["lat1", "起点纬度 (°)", "Start latitude (°)", "22.55"],
    ["lon1", "起点经度 (°)", "Start longitude (°)", "114.05"],
    ["lat2", "终点纬度 (°)", "End latitude (°)", "39.90"],
    ["lon2", "终点经度 (°)", "End longitude (°)", "116.40"]
  ]]]],
  ["finance", "金融数学", "Financial mathematics", [
    ["future_value", "复利终值", "Future value", [["rate", "每期利率（小数）", "Rate per period (decimal)", "0.03"], ["periods", "期数", "Periods", "5"], ["present", "本金", "Principal", "1000"]]],
    ["net_present_value", "净现值（含第 0 期）", "Net present value (including period 0)", [["rate", "每期利率（小数）", "Rate per period (decimal)", "0.05"], ["x", "现金流", "Cash flows", "-100,40,50,60"]]],
    ["internal_rate", "内部收益率", "Internal rate of return", [["x", "现金流", "Cash flows", "-100,40,50,60"]]]
  ]],
  ["optimization", "运筹优化", "Optimization", [["linear_program", "线性规划", "Linear program", [[
    "model",
    "模型",
    "Model",
    '{"optimize":"profit","opType":"max","constraints":{"capacity":{"max":100}},"variables":{"x":{"capacity":10,"profit":5}}}'
  ]]]]],
  ["ecology", "群落统计", "Community ecology", [["diversity", "群落多样性", "Community diversity", [["x", "各类群数量", "Category abundances", "4,3,2,1"]]]]]
);
var callableOperations = {
  matrix_multiply: ["matrix", "matrix"],
  determinant: ["matrix"],
  transpose: ["matrix"],
  matrix_inverse: ["matrix"],
  linear_system: ["matrix", "vector"],
  normal_cdf: [],
  normal_quantile: [],
  binomial_pmf: [],
  binomial_cdf: [],
  poisson_pmf: [],
  student_t_cdf: [],
  sigmoid: ["vector"],
  softplus: ["vector"],
  relu: ["vector"],
  softmax: ["vector"],
  log_softmax: ["vector"],
  cross_entropy: ["vector"],
  mse: ["vector", "vector"],
  cosine_similarity: ["vector", "vector"],
  standardize: ["vector"],
  min_max: ["vector"],
  ohms_law: [],
  rc_time: [],
  ideal_gas: [],
  dilution: [],
  future_value: [],
  net_present_value: ["number", "vector"],
  internal_rate: ["vector"]
};
var expressionExtensions = new Map(tools.flatMap(([module, , , operations]) => operations.filter(([id]) => Object.hasOwn(callableOperations, id)).map(([id, , , fields]) => [id, [module, fields.map(([field, , , example], index) => [field, callableOperations[id][index] === "vector" && !example.startsWith("[") ? "[" + example + "]" : example])]])));

// src/browser/result-substitution.js
var tokens = /\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[\p{L}][\p{L}\p{M}\p{Nd}_₀-₉]*/gu;
var operators = /* @__PURE__ */ new Set(["sum", "product", "mod"]);
function substitutionPlan(source) {
  const [formula, ...conditions] = source.trim().replace(/_\{([\p{L}\p{Nd}]+)\}/gu, "_$1").split(";");
  const given = new Map(conditions.map((condition) => condition.split("=").map((part) => part.trim())));
  const expression = formula.slice(formula.indexOf("=") + 1);
  const scopes2 = [];
  const stack = [];
  for (const match of expression.matchAll(/\b(?:sum|product)\s*\(|[(),[\]]/gu)) {
    const token = match[0], at = match.index;
    if (token.endsWith("(") || token === "[") stack.push(token.length > 1 ? { start: at + token.length, commas: [] } : null);
    else if (token === ",") stack.at(-1)?.commas.push(at);
    else {
      const scope = stack.pop();
      if (scope?.commas.length === 3) {
        const [termEnd, indexEnd] = scope.commas;
        scopes2.push({ name: expression.slice(termEnd + 1, indexEnd).trim(), start: scope.start, end: indexEnd });
      }
    }
  }
  const variables = /* @__PURE__ */ new Set();
  for (const match of expression.matchAll(tokens)) {
    const name = normalizeVariableName(match[0]);
    if (expression[match.index - 1] === "\\" || !assignableVariable(name) || operators.has(name) || expressionExtensions.has(name) || /^log_/.test(name) || scopes2.some((scope) => scope.name === name && scope.start <= match.index && match.index < scope.end)) continue;
    variables.add(name);
  }
  return { formula, variables: [...variables], given };
}
function substitutionExpression(plan, values) {
  const bindings = new Map(plan.given);
  for (const name of plan.variables) {
    const value = values.get(name)?.trim();
    if (!value || /[;=]/.test(value)) throw Error(name + " = ?");
    bindings.set(name, value);
  }
  const formula = plan.formula.replace(tokens, (token, offset, source) => {
    if (!/^\p{L}/u.test(token)) return token;
    const name = normalizeVariableName(token);
    return /[\d.]/.test(source[offset - 1] || "") ? "*" + name : name;
  });
  return [formula, ...[...bindings].map(([name, value]) => `${name}=${value}`)].join(";");
}

// src/browser/tool-strip.js
var scopes = Object.freeze(["region", "full"]);
var choices = Object.freeze(["calculatorCas", "calculatorDecimal"]);
function actionFlyout(strip, trigger, name, local, report, start) {
  const root = trigger.closest(".inkEdgeTray");
  const pane = document.createElement("div"), submenu = document.createElement("div");
  pane.className = "inkFlyout";
  pane.dataset.inkGroup = name;
  submenu.className = "inkPreferences";
  submenu.hidden = true;
  root.append(pane);
  let owner;
  const position = () => {
    const bar = root.getBoundingClientRect(), box = trigger.getBoundingClientRect();
    const bounds2 = root.parentElement.getBoundingClientRect();
    const center = box.left + box.width / 2;
    pane.style.setProperty("--ink-limit", Math.max(0, bounds2.width - 16) + "px");
    const left = Math.max(bounds2.left + 8, Math.min(center - pane.offsetWidth / 2, bounds2.right - pane.offsetWidth - 8));
    pane.style.left = left - bar.left - root.clientLeft + "px";
    pane.style.top = trigger.parentElement.getBoundingClientRect().bottom - bar.top + 13 + "px";
    pane.style.setProperty("--ink-tip", center - left - pane.clientLeft + "px");
  };
  const close = () => {
    owner?.setAttribute("aria-expanded", "false");
    owner = void 0;
    if (!submenu.hidden) submenu.hidden = true;
  };
  strip.extend(trigger, pane, false, () => {
    position();
    const observer = new ResizeObserver(position);
    for (const item of [pane, root, root.parentElement]) observer.observe(item);
    return () => {
      observer.disconnect();
      close();
    };
  });
  const expand = (button) => {
    if (button.disabled || pane.hidden || submenu.hidden && !submenu.querySelector("button:not([hidden])")) return;
    close();
    owner = button;
    button.setAttribute("aria-expanded", "true");
    submenu.hidden = false;
    submenu.style.setProperty("--ink-tip", button.offsetLeft + button.offsetWidth / 2 + "px");
    submenu.setAttribute("aria-label", button.getAttribute("aria-label"));
  };
  const branch = (scope, icon, label) => {
    const button = command(pane, scope, icon, label, () => start(name, scope), report);
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "touch") expand(button);
    });
    button.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || owner === button) return;
      expand(button);
      if (owner === button) button.addEventListener("click", (e2) => {
        if (e2.pointerType === "touch") {
          e2.preventDefault();
          e2.stopImmediatePropagation();
        }
      }, { once: true, capture: true });
    });
    button.addEventListener("focus", () => {
      if (owner !== button) close();
    });
    button.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowRight") return;
      e.preventDefault();
      expand(button);
      submenu.querySelector("button:not([hidden])")?.focus({ preventScroll: true });
    });
  };
  branch("region", submitTools.region[0], local("区域识别", "Region recognition"));
  branch("full", "screen", local("全屏识别", "Full-screen recognition"));
  pane.append(submenu);
  submenu.setAttribute("role", "group");
  const preference = (format, icon, label) => {
    const button = command(submenu, format, icon, label, () => start(name, owner.dataset.inkAction, format), report);
    button.dataset.inkPreference = format;
    delete button.dataset.inkAction;
    return button;
  };
  const cas = preference("calculatorCas", "formula", "CAS");
  const decimal = preference("calculatorDecimal", submitTools.decimal[0], local("小数识别", "Decimal recognition"));
  pane.addEventListener("keydown", (e) => {
    if (!owner || e.isComposing || !["Escape", "ArrowUp", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    owner.focus({ preventScroll: true });
    close();
  });
  const ids = [...submenu.children].map((b) => b.dataset.inkPreference);
  if (ids.join() !== choices.join()) throw Error("Invalid recognition preferences");
  return { pane, update(enabled, calculate, symbolic) {
    for (const button of pane.querySelectorAll("[data-ink-action]")) visible(button, enabled);
    visible(cas, calculate && symbolic);
    visible(decimal, calculate);
    if (!calculate || !enabled) close();
  } };
}
var boardActions = Object.freeze({
  submit: scopes,
  recognize: scopes,
  preferences: choices,
  more: ["expression", "language", "settings", "export"],
  result: ["fill", "copy", "pin", "insert", "exact", "decimal", "back"]
});
function requireEffects(effects, keys) {
  for (const key2 of keys) if (typeof effects[key2] !== "function") throw Error("Missing board action: " + key2);
}
function assertGroup(name, pane) {
  const actual = [...pane.querySelectorAll("[data-ink-action]")].map((b) => b.dataset.inkAction);
  if (actual.join() !== boardActions[name].join()) throw Error("Invalid board actions: " + name);
}
function visible(element, value) {
  if (element.hidden === !!value) element.hidden = !value;
}
function command(parent, name, icon, label, run, report) {
  requireEffects({ [name]: run }, [name]);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", async (e) => {
    if (!e.isTrusted || button.disabled || button.hidden) return;
    try {
      await run();
    } catch (error) {
      report(error.message);
    }
  });
  toolIcon(button, icon);
  button.dataset.inkAction = name;
  parent.append(button);
  return button;
}
function boardCommands(strip, { submit, recognize, more, local, report, run }) {
  requireEffects(run, ["capture", "expression", "language", "settings", "export"]);
  const target = document.createElement("select");
  target.setAttribute("aria-label", local("答题框", "Answer field"));
  const start = (intent, scope = "region", format) => {
    const button = intent === "submit" ? submit : recognize;
    if (button.disabled || button.hidden) return;
    strip.hide();
    return run.capture({ intent, scope, format });
  };
  const sending = actionFlyout(strip, submit, "submit", local, report, start);
  const reading = actionFlyout(strip, recognize, "recognize", local, report, start);
  const add = (name, icon, zh, en) => command(more, name, icon, local(zh, en), run[name], report);
  add("expression", "text", "输入原式", "Enter expression");
  add("language", "translate", "白板语言", "Whiteboard language");
  add("settings", "setting", "设置", "Settings");
  add("export", "save", "导出原稿", "Export ink");
  assertGroup("submit", sending.pane);
  assertGroup("recognize", reading.pane);
  assertGroup("more", more);
  function fields(count, reset = false) {
    if (!reset && target.length === count + 1) return;
    target.replaceChildren(new Option(local("自动定位", "Automatic"), ""));
    for (let i = 1; i <= count; i++) target.add(new Option(local("第 " + i + " 空", "Field " + i), "s" + i));
  }
  function update({ canSubmit, canCalculate, canCas = canCalculate }) {
    sending.update(canSubmit, canCalculate, canCas);
    reading.update(true, canCalculate, canCas);
    if (!sending.pane.hidden && !canSubmit) strip.hide();
  }
  return { target, fields, update, start, sending, reading };
}
function resultEditor(parent, { local, report, preferences, save, typeset, calculate, fill, pin, insert, back }) {
  requireEffects({ typeset, calculate, fill, pin, insert, back }, ["typeset", "calculate", "fill", "pin", "insert", "back"]);
  const panel = document.createElement("div");
  panel.className = "inkEditor";
  panel.hidden = true;
  parent.append(panel);
  const preview = document.createElement("div");
  preview.className = "inkResultPreview";
  const editor = document.createElement("textarea");
  editor.rows = 2;
  editor.maxLength = 8192;
  editor.setAttribute("aria-label", local("识别结果与原式", "Recognition result and expression"));
  const substitution = document.createElement("div");
  substitution.className = "inkSubstitution";
  substitution.hidden = true;
  const duplicate = document.createElement("textarea");
  duplicate.rows = 1;
  duplicate.readOnly = true;
  duplicate.setAttribute("aria-label", local("代入原式", "Substitution expression"));
  const assignments = document.createElement("div");
  assignments.className = "inkAssignments";
  substitution.append(duplicate, assignments);
  const controls2 = document.createElement("div");
  controls2.className = "inkResultControls";
  panel.append(preview, editor, controls2);
  let binding, timer, epoch = 0, canCompute = true, defaultDecimal = false, plan;
  const fields = /* @__PURE__ */ new Map();
  const tray = parent.closest(".inkEdgeTray");
  const rack = tray?.parentElement.querySelector(":scope > .inkResults");
  const rackPosition = rack && new ResizeObserver(() => {
    const popup = tray.getBoundingClientRect(), results = rack.getBoundingClientRect();
    const overlaps = popup.left < results.right && popup.right > results.left;
    const offset = overlaps ? Math.max(74, Math.ceil(popup.bottom - tray.parentElement.getBoundingClientRect().top + 8)) : 74;
    const top2 = `${offset}px`;
    if (rack.style.getPropertyValue("--ink-result-top") !== top2) rack.style.setProperty("--ink-result-top", top2);
  });
  const add = (name, icon, zh, en, run) => command(controls2, name, icon, local(zh, en), run, report);
  const write = add("fill", "paste", "填入", "Fill", async () => {
    if (!binding) return;
    const op = binding;
    write.disabled = true;
    try {
      if (await fill(op, editor.value) && op === binding) write.hidden = true;
    } finally {
      write.disabled = false;
    }
  });
  write.classList.add("primary");
  add("copy", "copy", "复制", "Copy", async () => {
    await navigator.clipboard.writeText(editor.value);
    report(local("已复制", "Copied"));
  });
  add("pin", "ding", "贴在屏幕上", "Pin on screen", () => {
    const text = editor.value;
    if (!text.trim()) return;
    pin(text === binding?.text ? binding : { text, displayParts: [editedPart(text)] });
    back();
  });
  add("insert", "draw", "写回", "Insert", () => insert(editor.value));
  const exact = add("exact", "formula", "精确值", "Exact", () => evaluate());
  const decimals = document.createElement("input");
  decimals.type = "number";
  decimals.min = "0";
  decimals.max = "14";
  decimals.title = local("小数位数", "Decimal places");
  decimals.setAttribute("aria-label", decimals.title);
  controls2.append(decimals);
  const reset = () => {
    decimals.value = String(decimalPlaces(preferences()));
    resizeFields();
  };
  decimals.onchange = async () => {
    try {
      await save({ calculatorDecimalPlaces: precision() });
    } catch (error) {
      reset();
      report(error.message);
    }
  };
  decimals.oninput = () => {
    epoch++;
    resizeFields();
  };
  const decimal = add("decimal", "number", "小数", "Decimal", () => evaluate(precision()));
  add("back", "down", "返回批注", "Back to annotation", back);
  assertGroup("result", panel);
  function precision() {
    const n = decimals.valueAsNumber;
    if (!Number.isInteger(n) || n < 0 || n > 14) throw Error(local("小数位数应在 0–14 之间", "Choose 0–14 decimal places"));
    return n;
  }
  function editedPart(text) {
    return /\\[a-zA-Z]+/.test(text) ? { text, latex: text } : { text };
  }
  const tr = (text) => local(text, { "正在排版公式…": "Typesetting…", "公式无法排版": "Could not typeset this formula" }[text] || text);
  function showPreview(parts) {
    preview.replaceChildren(...parts.map((part) => resultPreview(part, typeset, tr)));
    preview.hidden = !parts.length;
  }
  function sourceExpression() {
    return editor.value === binding?.text && binding.calculationSource ? binding.calculationSource : editor.value.trim();
  }
  function resizeFields() {
    const length = Math.max(...editor.value.split("\n").map((line) => line.length));
    const assignmentSize = [...fields].reduce((width, [name, { input }]) => {
      const size = Math.max(5, input.value.length + 1);
      input.style.setProperty("--ink-input-size", `${size}ch`);
      return width + (name.length + size + 4) * 8;
    }, 0);
    decimals.style.setProperty("--ink-input-size", `${Math.max(3, decimals.value.length + 1)}ch`);
    const expressionSize = Math.max(100, length * 8 + 24);
    duplicate.style.setProperty("--ink-expression-size", `${expressionSize}px`);
    parent.style.setProperty("--ink-editor-width", `${Math.max(390, expressionSize + assignmentSize + 38)}px`);
  }
  function refreshSubstitution() {
    const source = sourceExpression();
    plan = substitutionPlan(source);
    const shown = substitutionPlan(editor.value).variables.length;
    const variables = canCompute && shown ? plan.variables : [];
    for (const [name, field] of fields) if (!variables.includes(name)) {
      field.label.remove();
      fields.delete(name);
    }
    for (const name of variables) {
      let field = fields.get(name);
      if (!field) {
        const label = document.createElement("label");
        label.append(name + " =");
        const input = document.createElement("input");
        input.type = "text";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.setAttribute("aria-label", name + " =");
        input.value = plan.given.get(name) || "";
        input.oninput = () => {
          epoch++;
          resizeFields();
        };
        input.onkeydown = (event) => {
          if (event.isComposing || event.key !== "Enter") return;
          event.preventDefault();
          event.stopPropagation();
          void Promise.resolve().then(() => evaluate(defaultDecimal ? precision() : void 0, true)).catch((error) => report(error.message));
        };
        label.append(input);
        field = { label, input };
        fields.set(name, field);
      }
      assignments.append(field.label);
    }
    duplicate.value = editor.value;
    substitution.hidden = !variables.length;
    if (variables.length && substitution.parentElement !== panel) panel.insertBefore(substitution, controls2);
    else if (!variables.length) substitution.remove();
    resizeFields();
  }
  editor.oninput = () => {
    epoch++;
    refreshSubstitution();
    clearTimeout(timer);
    timer = setTimeout(() => showPreview(editor.value ? [editedPart(editor.value)] : []), 190);
  };
  async function evaluate(places, forced = false) {
    defaultDecimal = places !== void 0;
    const substitute = !substitution.hidden && (forced || [...fields.values()].some(({ input }) => input.value.trim()));
    const source = substitute ? substitutionExpression(plan, new Map([...fields].map(([name, { input }]) => [name, input.value]))) : sourceExpression();
    const now = ++epoch;
    const result = await calculate(source, places);
    if (now !== epoch || panel.hidden) return;
    const output = typeof result === "string" ? editedPart(result) : result;
    clearTimeout(timer);
    if (substitute) {
      pin({ text: output.text, displayParts: [output] });
    } else {
      editor.value = output.text;
      refreshSubstitution();
      showPreview([output]);
    }
    report(source + " = " + output.text);
  }
  function close() {
    clearTimeout(timer);
    epoch++;
    rackPosition?.disconnect();
    rack?.style.removeProperty("--ink-result-top");
    binding = void 0;
    fields.clear();
    assignments.replaceChildren();
    substitution.hidden = true;
    substitution.remove();
    parent.style.removeProperty("--ink-editor-width");
    panel.hidden = true;
  }
  function open(text, op, { canFill = false, canCalculate = true } = {}) {
    close();
    editor.value = text;
    binding = op;
    canCompute = canCalculate;
    defaultDecimal = (op?.outputFormat ?? preferences().outputFormat) === "calculatorDecimal";
    reset();
    refreshSubstitution();
    write.hidden = !canFill;
    for (const el of [exact, decimal, decimals]) visible(el, canCalculate);
    showPreview(op?.displayParts || (text ? [editedPart(text)] : []));
    editor.rows = Math.max(2, Math.min(7, text.split("\n").length));
    panel.hidden = false;
    if (rackPosition) {
      rackPosition.observe(tray);
      rackPosition.observe(rack);
    }
  }
  return { editor, panel, open, close, reset };
}
function decimalPlaces(preferences) {
  return preferences.calculatorDecimalPlaces ?? 3;
}
function resultRack(container, english = false) {
  const rack = document.createElement("aside");
  const refresh = /* @__PURE__ */ new WeakMap();
  const translate = (text) => english ? {
    "复制": "Copy",
    "复制全部": "Copy all",
    "填入": "Fill",
    "填入答题框，不提交答案": "Fill without submitting",
    "已复制到剪贴板": "Copied",
    "复制失败": "Copy failed",
    "编辑": "Edit",
    "写回": "Insert",
    "移除": "Dismiss",
    "正在排版公式…": "Typesetting…",
    "公式无法排版": "Could not typeset this formula"
  }[text] || text : text;
  rack.className = "inkResults";
  rack.setAttribute("aria-label", english ? "Recognition results" : "识别结果");
  rack.setAttribute("aria-live", "polite");
  container.append(rack);
  function pin({ text, displayParts, parts = [text], typeset, fill, fillPart, edit, insert, matchedLabel, sourceReadings, warning }) {
    if (!text.trim()) return;
    const slot = document.createElement("div");
    const values = displayParts || parts.map((text2) => ({ text: text2 }));
    const preview = (part) => resultPreview(part, typeset, translate);
    const multiple = values.length > 1;
    const rows = multiple ? values.map((part, i) => ({
      preview: preview(part),
      fill: fillPart ? () => fillPart(i) : void 0
    })) : void 0;
    const relabel = captureResultSlot(
      slot,
      multiple ? document.createElement("span") : preview(values[0]),
      values.map((part) => part.text),
      (index) => navigator.clipboard.writeText(
        index === void 0 ? text : values[index].text
      ),
      fill,
      translate,
      rows
    );
    const actions = document.createElement("div");
    actions.className = "inkPinActions";
    const match = matchedLabel && document.createElement("div");
    const matchLabel = match && document.createElement("span");
    if (match) {
      match.className = "inkResultMatch";
      match.append(matchLabel, preview({ text: matchedLabel }));
      slot.append(match);
    }
    if (sourceReadings?.length) {
      const source = document.createElement("div");
      source.className = "inkResultMatch";
      for (const text2 of sourceReadings) source.append(preview({ text: text2, latex: text2 }));
      slot.append(source);
    }
    if (warning) {
      const notice = document.createElement("div");
      notice.className = "inkResultMatch inkResultWarning";
      notice.textContent = warning;
      slot.append(notice);
    }
    const add = (title, icon, run) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.label = title;
      b.textContent = translate(title);
      toolIcon(b, icon);
      b.addEventListener("click", (e) => {
        if (e.isTrusted) run();
      });
      actions.append(b);
    };
    if (edit) add("编辑", "draw", edit);
    if (insert) add("写回", "paste", insert);
    add("移除", "close", () => slot.remove());
    const labels = () => {
      relabel();
      if (matchLabel) matchLabel.textContent = english ? "Matched option: " : "匹配选项：";
      for (const button of actions.children) {
        button.title = translate(button.dataset.label);
        button.setAttribute("aria-label", button.title);
      }
      for (const button of slot.querySelectorAll(".ac-fill-result")) toolIcon(button, "paste");
      if (multiple) {
        const copyAll = slot.querySelector(".ac-capture-result");
        copyAll.textContent = translate("复制全部");
        toolIcon(copyAll, "copy");
      }
    };
    refresh.set(slot, labels);
    labels();
    slot.append(actions);
    rack.prepend(slot);
    rack.scrollTop = 0;
  }
  return { pin, clear: () => rack.replaceChildren(), rack, setEnglish(value) {
    english = value;
    rack.setAttribute("aria-label", english ? "Recognition results" : "识别结果");
    for (const slot of rack.children) refresh.get(slot)?.();
  } };
}
var englishLabels = ["Automatic ($ math)", "Plain text", "Markdown text", "Inline math ($…$)", "Calculator", "Calculator (CAS)", "Calculate (decimals)", "Raw LaTeX", "Math Academy", "Markdown math", "Mermaid"];
function formatChooser(pane, { preferences, save, english = false, canCalculate = true, canCas = true, cancel, report }) {
  pane.replaceChildren();
  const select = recognitionFormats(pane, { preferences, save, english, canCalculate, canCas });
  const label = document.createElement("label");
  const exit = document.createElement("input");
  exit.type = "checkbox";
  exit.checked = !!preferences.exitAfterRecognition;
  exit.addEventListener("change", async () => {
    exit.disabled = true;
    try {
      await save({ exitAfterRecognition: exit.checked });
    } catch (error) {
      exit.checked = !exit.checked;
      report(error.message);
    } finally {
      exit.disabled = false;
    }
  });
  label.append(exit, english ? "Exit after recognition" : "识别后自动退出");
  pane.append(label);
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = english ? "Back to annotation" : "返回批注";
  back.onclick = cancel;
  pane.append(back);
  return select;
}
function recognitionFormats(pane, { preferences, save, english = false, canCalculate = true, canCas = true, initial }) {
  const formats = outputFormats.filter((f) => !f.startsWith("calculator") || canCalculate && (f !== "calculatorCas" || canCas));
  const select = document.createElement("select");
  select.setAttribute("aria-label", english ? "Output format" : "识别类型");
  for (const format of formats) {
    const label = english ? englishLabels[outputFormats.indexOf(format)] : formatLabel(format, false);
    select.add(new Option(label, format));
  }
  const preferred = formats.includes(preferences.outputFormat) ? preferences.outputFormat : "latex";
  select.value = formats.includes(initial) ? initial : preferred;
  pane.append(select);
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = english ? "Save as default" : "保存为默认";
  const status = document.createElement("output");
  status.setAttribute("role", "status");
  pane.append(button, status);
  bindDefaultFormat(select, button, status, preferred, async (format) => {
    await save({ outputFormat: format });
    return format;
  }, (text) => english ? "Default saved" : text);
  return select;
}

// src/browser/area.js
async function asPng(blob) {
  if (typeof blob === "string") return blob;
  return new Promise((resolve2, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve2(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
async function decode2(source) {
  const image = new Image();
  image.src = await asPng(source);
  await image.decode();
  return image;
}
function clearCalculationLine(pixels, width, height) {
  if (height < 160 || width * height > 1e6) return false;
  const size = width * height, mask = new Uint8Array(size), queue = new Int32Array(size), parts = [];
  for (let i = 0; i < size; i++) mask[i] = Math.min(pixels[4 * i], pixels[4 * i + 1], pixels[4 * i + 2]) < 205 ? 1 : 0;
  for (let start = 0; start < size; start++) {
    if (!mask[start]) continue;
    mask[start] = 0;
    queue[0] = start;
    let head = 0, tail = 1, x0 = width, x1 = 0, y0 = height, y1 = 0;
    while (head < tail) {
      const at = queue[head++], x = at % width, y = Math.floor(at / width);
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const next = ny * width + nx;
        if (mask[next]) {
          mask[next] = 0;
          queue[tail++] = next;
        }
      }
    }
    if (tail >= 4) parts.push({ width: x1 - x0 + 1, height: y1 - y0 + 1, top: y0, bottom: y1 });
    if (parts.length > 24) return false;
  }
  if (parts.length < 2) return false;
  const top2 = Math.min(...parts.map((part) => part.top)), bottom = Math.max(...parts.map((part) => part.bottom));
  const extent = bottom - top2 + 1;
  if (extent < 100) return false;
  return parts.every((part) => {
    const center = ((part.top + part.bottom) / 2 - top2) / extent;
    return center >= 0.27 && center <= 0.73 && Math.max(part.width, part.height) >= extent * 0.25 && part.width <= extent * 1.4 && !(part.height < extent * 0.18 && part.width > extent * 0.75);
  });
}
async function prepareCalculationInk(png, format, screen = false) {
  if (screen || !format?.startsWith("calculator")) return png;
  const image = await decode2(png);
  const { naturalWidth: width, naturalHeight: height } = image;
  const ratio = Math.min(3, 360 / height, Math.sqrt(4e6 / (width * height)));
  if (ratio <= 1) return png;
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const ctx = source.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height);
  if (clearCalculationLine(pixels.data, width, height)) return png;
  for (let i = 0; i < pixels.data.length; i += 4) {
    const gray = Math.round(0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2]);
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = gray;
  }
  ctx.putImageData(pixels, 0, 0);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(width * ratio));
  canvas.height = Math.max(1, Math.floor(height * ratio));
  const output = canvas.getContext("2d");
  output.imageSmoothingQuality = "high";
  output.drawImage(source, 0, 0, canvas.width, canvas.height);
  const normalized2 = await new Promise((resolve2) => canvas.toBlob(resolve2, "image/png"));
  return normalized2 && normalized2.size <= 3e6 ? normalized2 : png;
}
function inkRect(image, selection, local) {
  const { x, y, width, height } = selection;
  const mask = document.createElement("canvas");
  const ratio = Math.min(1, Math.sqrt(4e6 / (width * height)));
  const w = mask.width = Math.max(1, Math.floor(width * ratio));
  const h = mask.height = Math.max(1, Math.floor(height * ratio));
  const ctx = mask.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, x, y, width, height, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  for (let i = 0; i < pixels.length; i += 4)
    pixels[i + 3] = pixels[i] > 248 && pixels[i + 1] > 248 && pixels[i + 2] > 248 ? 0 : 255;
  const bounds2 = inkBounds(pixels, w, h);
  if (!bounds2) throw Error(local("选区没有批注笔迹，请重新框选", "No ink here. Select your writing."));
  const left = Math.max(0, Math.floor(bounds2.x * width / w) - inkCropPadding);
  const top2 = Math.max(0, Math.floor(bounds2.y * height / h) - inkCropPadding);
  const right = Math.min(width, Math.ceil((bounds2.x + bounds2.width) * width / w) + inkCropPadding);
  const bottom = Math.min(height, Math.ceil((bounds2.y + bounds2.height) * height / h) + inkCropPadding);
  return { x: x + left, y: y + top2, width: right - left, height: bottom - top2 };
}
async function crop(image, selection, screen, local, page) {
  const rect = screen ? selection : inkRect(image, selection, local);
  const { x, y, width, height } = rect;
  const canvas = document.createElement("canvas");
  let ratio = Math.min(1, Math.sqrt(4e6 / (width * height)));
  for (let attempt = 0; attempt < 6; attempt++) {
    canvas.width = Math.max(1, Math.floor(width * ratio));
    canvas.height = Math.max(1, Math.floor(height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / width, canvas.height / height);
    if (screen) page.draw(ctx, screen, x, y);
    else ctx.drawImage(image, -x, -y);
    const png = canvas.width * canvas.height <= 65536 && typeof Uint8Array.fromBase64 === "function" ? new Blob([Uint8Array.fromBase64(canvas.toDataURL().split(",")[1])], { type: "image/png" }) : await new Promise((resolve2) => canvas.toBlob(resolve2));
    if (!png) throw Error(local("无法读取选区", "Could not capture this area"));
    if (png.size <= 3e6) return { png, rect };
    ratio *= Math.min(0.85, Math.sqrt(29e5 / png.size));
  }
  throw Error(local("请缩小选区", "Select a smaller area"));
}
async function captureRecognition({
  container,
  layer = container,
  frame,
  signal,
  snapshot,
  scope,
  format,
  intent,
  preferences,
  save,
  target,
  english,
  screenCapture,
  prepareFormat,
  canCalculate = true,
  canCas = canCalculate
}) {
  const local = (zh, en) => english ? en : zh;
  const full = scope === "full";
  const title = full ? local("全屏识别", "Full-screen recognition") : local("区域识别", "Region recognition");
  const ink = await decode2(snapshot.png);
  signal.throwIfAborted();
  const dialog = document.createElement("dialog");
  dialog.className = "inkCapture";
  dialog.dataset.scope = scope;
  dialog.setAttribute("aria-label", title);
  dialog.lang = english ? "en" : "zh-CN";
  function add(parent, tag2, text) {
    const el = document.createElement(tag2);
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  const top2 = add(dialog, "div");
  top2.className = "inkCaptureBar";
  add(top2, "strong", title);
  const select = recognitionFormats(top2, { preferences, save, english, canCalculate, canCas, initial: format });
  const precision = add(top2, "label", local("小数位数", "Decimal places"));
  const places = add(precision, "input");
  places.type = "number";
  places.min = "0";
  places.max = "14";
  places.required = true;
  places.value = String(decimalPlaces(preferences));
  let digits = Number(places.value);
  const update = () => {
    precision.hidden = select.value !== "calculatorDecimal";
    prepareFormat?.(select.value);
  };
  select.addEventListener("change", update);
  update();
  if (target?.length > 2) top2.append(target);
  const back = add(top2, "button", local("返回批注", "Back to annotation"));
  back.type = "button";
  const viewport = add(dialog, "div");
  viewport.className = "inkCaptureViewport";
  const surface = add(viewport, "div");
  surface.className = "inkCrop";
  const rect = add(surface, "i");
  rect.hidden = true;
  const bottom = add(dialog, "div");
  bottom.className = "inkCaptureBar";
  const hint = add(bottom, "output");
  hint.setAttribute("role", "status");
  const instruction = full ? local("确认后识别整张白板", "Confirm to read the whole board") : local("拖动框选，松开后识别", "Drag to select, release to recognize");
  const report = (text = instruction) => {
    hint.textContent = text;
    hint.classList.toggle("ac-error", text !== instruction);
  };
  report();
  const exit = add(add(top2, "label"), "input");
  exit.type = "checkbox";
  exit.checked = !!preferences.exitAfterRecognition;
  exit.after(local("识别后自动退出", "Exit after recognition"));
  const visibility = add(bottom, "button");
  const inclusion = add(bottom, "button");
  visibility.type = inclusion.type = "button";
  visibility.dataset.captureToggle = "show";
  inclusion.dataset.captureToggle = "include";
  const start = full ? add(bottom, "button", intent === "submit" ? local("提交", "Submit") : local("识别", "Recognize")) : null;
  if (start) {
    start.type = "button";
    start.className = "primary";
  }
  const capture = new AbortController();
  let page, origin, screen, working = false, visible2 = true;
  function reset() {
    origin = void 0;
    rect.hidden = true;
  }
  ink.alt = local("当前白板", "Current board");
  ink.draggable = false;
  surface.prepend(ink);
  function preview(show, background) {
    visible2 = show;
    screen = show ? background : void 0;
    visibility.textContent = visible2 ? local("忽略网页", "Hide page") : local("显示网页", "Show page");
    inclusion.hidden = !visible2;
    inclusion.textContent = screen ? local("只识别笔迹", "Ink only") : local("网页纳入识别", "Include page in recognition");
    dialog.toggleAttribute("data-live", visible2 && !screen);
    page.show(visible2, screen);
    reset();
    report();
  }
  const previous = container.getRootNode().activeElement;
  let cancel;
  try {
    container.append(dialog);
    dialog.showModal();
    page = pagePreview({ viewport, surface, ink, layer, frame, snapshot });
    preview(true);
    select.focus({ preventScroll: true });
    return await new Promise((resolve2) => {
      cancel = () => resolve2(null);
      signal.addEventListener("abort", cancel, { once: true });
      dialog.oncancel = (e) => {
        e.preventDefault();
        cancel();
      };
      back.onclick = cancel;
      const saves = /* @__PURE__ */ new Set();
      function persist(input, patch, restore) {
        input.disabled = true;
        const task = Promise.resolve().then(() => save(patch)).catch((error) => {
          restore();
          report(error.message);
          return false;
        }).finally(() => {
          input.disabled = false;
          saves.delete(task);
        });
        saves.add(task);
      }
      exit.onchange = () => persist(exit, { exitAfterRecognition: exit.checked }, () => {
        exit.checked = !exit.checked;
      });
      places.onchange = () => {
        if (!places.validity.valid) {
          places.value = String(digits);
          return report(local("小数位数应在 0–14 之间", "Choose 0–14 decimal places"));
        }
        const before = digits;
        digits = places.valueAsNumber;
        persist(places, { calculatorDecimalPlaces: digits }, () => {
          digits = before;
          places.value = String(before);
        });
      };
      visibility.onclick = () => {
        if (!working) preview(!visible2);
      };
      inclusion.onclick = async () => {
        if (working || !visible2) return;
        if (screen) return preview(true);
        working = true;
        visibility.disabled = inclusion.disabled = true;
        if (start) start.disabled = true;
        dialog.classList.add("inkCapturing");
        page.show(false);
        try {
          await new Promise((resolve3) => requestAnimationFrame(() => requestAnimationFrame(resolve3)));
          capture.signal.throwIfAborted();
          const png = screenCapture ? await screenCapture(capture.signal, local) : await captureTab(capture.signal, local);
          const background = await decode2(png);
          if (!capture.signal.aborted && dialog.open) preview(true, background);
        } catch (error) {
          if (dialog.open) {
            preview(true);
            report(error.message);
          }
        } finally {
          dialog.classList.remove("inkCapturing");
          working = false;
          visibility.disabled = inclusion.disabled = false;
          if (start) start.disabled = false;
        }
      };
      const allInk = { x: 0, y: 0, width: ink.naturalWidth, height: ink.naturalHeight };
      let prepared, source = ink;
      requestAnimationFrame(() => {
        if (working || screen || !dialog.open || signal.aborted) return;
        if (full) prepared = crop(ink, allInk, null, local, page).catch(() => null);
        else if (allInk.width * allInk.height <= 4e6) {
          const pixels = document.createElement("canvas");
          pixels.width = allInk.width;
          pixels.height = allInk.height;
          pixels.getContext("2d", { willReadFrequently: true }).drawImage(ink, 0, 0);
          source = pixels;
        }
      });
      async function finish(bounds3) {
        if (working || !dialog.open) return;
        places.blur();
        working = true;
        dialog.setAttribute("aria-busy", "true");
        const request = { format: select.value, decimalPlaces: digits, exit: exit.checked };
        try {
          if ((await Promise.all(saves)).includes(false)) return;
          const ready = full && !screen && prepared ? await prepared : null;
          const image = ready || await crop(source, bounds3, screen, local, page);
          if (!signal.aborted && dialog.open) resolve2({ ...request, ...image, selection: bounds3, screen: !!screen, bitmapWidth: (screen || ink).naturalWidth });
        } catch (error) {
          report(error.message);
        } finally {
          working = false;
          dialog.removeAttribute("aria-busy");
          reset();
        }
      }
      const whole = () => finish({ x: 0, y: 0, width: (screen || ink).naturalWidth, height: (screen || ink).naturalHeight });
      if (start) start.onclick = whole;
      dialog.onkeydown = (e) => {
        if (e.isComposing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        } else if (full && e.key === "Enter" && e.target === dialog) {
          e.preventDefault();
          void whole();
        }
      };
      if (full) return;
      function point(e) {
        const source2 = screen || ink;
        const box = source2.getBoundingClientRect();
        return {
          x: (e.clientX - box.left) * source2.naturalWidth / box.width,
          y: (e.clientY - box.top) * source2.naturalHeight / box.height
        };
      }
      const bounds2 = (e) => selectedRect(origin, point(e), (screen || ink).naturalWidth, (screen || ink).naturalHeight);
      surface.onpointerdown = (e) => {
        if (working || origin || e.button !== 0 || !e.isPrimary) return;
        origin = { ...point(e), id: e.pointerId, left: e.clientX, top: e.clientY };
        surface.setPointerCapture(e.pointerId);
        report();
      };
      surface.onpointermove = (e) => {
        if (e.pointerId !== origin?.id) return;
        const box = surface.getBoundingClientRect();
        rect.hidden = false;
        Object.assign(rect.style, {
          left: Math.min(origin.left, e.clientX) - box.left + "px",
          top: Math.min(origin.top, e.clientY) - box.top + "px",
          width: Math.abs(e.clientX - origin.left) + "px",
          height: Math.abs(e.clientY - origin.top) + "px"
        });
      };
      surface.onpointerup = (e) => {
        if (e.pointerId !== origin?.id) return;
        const b = bounds2(e);
        reset();
        if (b.width >= 2 && b.height >= 2) void finish(b);
        else if (!screen) report(local("选区没有批注笔迹，请重新框选", "No ink here. Select your writing."));
      };
      surface.onpointercancel = surface.onlostpointercapture = (e) => {
        if (e.pointerId === origin?.id) reset();
      };
    });
  } finally {
    signal.removeEventListener("abort", cancel);
    capture.abort();
    page?.dispose();
    dialog.close();
    dialog.remove();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  }
}
async function recognizeCapture({ read, valid, pin, fill, close, report, feedback, ...options }) {
  const { english, signal } = options;
  const current = async () => {
    if (signal.aborted) return false;
    if (!await valid()) throw Error(english ? "The ink or page changed. Recognize again." : "笔迹或页面已变化，请重新识别");
    return !signal.aborted;
  };
  if (!await current()) return;
  const selection = await captureRecognition(options);
  if (!selection || !await current()) return;
  report(english ? "Recognizing…" : "正在识别…");
  const trace = feedback?.begin({ ...selection, scope: options.scope }, options.intent);
  let card, outcome = "error";
  try {
    card = await read(selection, trace);
    if (!await current()) return;
    report(card.warning || (english ? "Recognition complete" : "识别完成"));
    if (!selection.exit || card.review) pin(card);
    outcome = card.review ? "review" : "recognized";
    if (card.review) return;
    if (options.intent === "submit") {
      let written = false;
      outcome = "fill-failed";
      try {
        written = await fill(card);
      } finally {
        if (!written && selection.exit && !signal.aborted) pin(card);
      }
      if (!written || !await current()) return;
      outcome = "filled";
    }
    if (selection.exit) {
      try {
        await navigator.clipboard.writeText(card.text);
      } catch {
        pin(card);
        report(english ? "Use Copy on the result card." : "浏览器未允许自动复制，请在识别结果中点复制");
        return;
      }
      if (await current()) close();
    }
  } finally {
    trace?.finish(card, signal.aborted ? "aborted" : outcome);
  }
}

// src/browser/academy-interaction.js
var controls = [
  "button",
  "a[href]",
  "select",
  "summary",
  "input:is([type=button],[type=submit],[type=reset],[type=radio],[type=checkbox],[type=range])",
  "label:has(input:is([type=radio],[type=checkbox]))",
  "[role=button]",
  "[role=link]",
  "[role=radio]",
  "[role=checkbox]",
  "[role=combobox]",
  "[role=option]",
  "[role=switch]",
  "[role=menuitem]",
  "[role=menuitemradio]",
  "[role=menuitemcheckbox]",
  "[role=listbox]",
  "[role=tab]",
  "[role=slider]",
  ".questionWidget-choiceLetterCircle",
  ".choiceLetterCircle",
  ".questionWidget-submitButton",
  ".submitButton",
  ".selectList",
  ".selectListFrame",
  ".selectListOption",
  '[class*="selectListOption"]',
  '[id^="stepButton-"]',
  "#progressBarPreviousButton",
  "#progressBarNextButton",
  "#exitButton",
  ".continueButton",
  '[id^="continueButton"]',
  '[id^="stepContinueButton-"]'
].join(",");
var writing = "input:not([type=button],[type=submit],[type=reset],[type=radio],[type=checkbox],[type=range],[type=hidden]),textarea,[contenteditable]:not([contenteditable=false]),[role=textbox],.mq-editable-field,.questionWidget-codeEditor";
function bounds(element, view) {
  const rects = [...element.getClientRects()].filter((rect) => rect.bottom > view.top && rect.top < view.top + view.height && rect.right > view.left && rect.left < view.left + view.width);
  if (!rects.length) return [];
  if (element.closest("[hidden],[inert]")) return [];
  const style = getComputedStyle(element);
  if (style.visibility !== "visible" || style.pointerEvents === "none" || Number(style.opacity) === 0 || element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) return [];
  return rects.map((rect) => ({
    left: Math.max(0, rect.left - view.left),
    top: Math.max(0, rect.top - view.top),
    right: Math.min(view.width, rect.right - view.left),
    bottom: Math.min(view.height, rect.bottom - view.top)
  })).filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
}
function interactionClip(width, height, openings, protectedFields, onlyOpenings = false) {
  if (!openings.length) return onlyOpenings ? 'path(evenodd, "M0 0 Z")' : "";
  const cuts = [...new Set([...openings, ...protectedFields].flatMap((rect) => [rect.left, rect.right]))].sort((a, b) => a - b);
  let path = onlyOpenings ? "" : `M0 0 H${width} V${height} H0 Z`;
  for (let i = 1; i < cuts.length; i++) {
    const left = cuts[i - 1], right = cuts[i];
    const allowed = openings.filter((rect) => rect.left < right && rect.right > left);
    if (!allowed.length) continue;
    const blocked = protectedFields.filter((rect) => rect.left < right && rect.right > left);
    const vertical = [...new Set([...allowed, ...blocked].flatMap((rect) => [rect.top, rect.bottom]))].sort((a, b) => a - b);
    let start;
    for (let j = 1; j < vertical.length; j++) {
      const top2 = vertical[j - 1], bottom = vertical[j];
      const covers = (rect) => rect.top < bottom && rect.bottom > top2;
      if (allowed.some(covers) && !blocked.some(covers)) {
        start ??= top2;
      } else if (start !== void 0) {
        path += ` M${left} ${start} H${right} V${top2} H${left} Z`;
        start = void 0;
      }
    }
    if (start !== void 0) path += ` M${left} ${start} H${right} V${vertical.at(-1)} H${left} Z`;
  }
  return `path(evenodd, "${path || "M0 0 Z"}")`;
}
function pageInteractionTargets(host, extra = []) {
  const targets = new Set(document.querySelectorAll(controls));
  for (const label of document.querySelectorAll("label[for]"))
    if (label.control?.matches("input:is([type=radio],[type=checkbox])")) targets.add(label);
  for (const element of document.querySelectorAll("div,span,td,tr,[onclick],[onmousedown]")) {
    if (host.contains(element)) continue;
    if (getComputedStyle(element).cursor === "pointer" && getComputedStyle(element.parentElement).cursor !== "pointer") targets.add(element);
  }
  const fields = [...document.querySelectorAll(writing)];
  for (const target of targets) {
    if (host.contains(target) || target.closest(writing) || target.querySelector(writing)) targets.delete(target);
  }
  for (const target of extra) if (!host.contains(target)) targets.add(target);
  return { targets, fields };
}
function pageInteractionClip(host, view, extra = [], direct = true, interactive) {
  const { targets, fields } = interactive || (direct ? pageInteractionTargets(host, extra) : { targets: extra, fields: [] });
  return interactionClip(
    view.width,
    view.height,
    [...direct ? targets : extra].flatMap((element) => bounds(element, view)),
    direct ? fields.flatMap((element) => bounds(element, view)) : []
  );
}
function academyInteraction(host, signal, onControl) {
  let board, frame, active = false, passing = false, raf = 0, targets = /* @__PURE__ */ new Set(), reserved2 = [], pen;
  let direct = false, dirty = true, fields = [], banners = [];
  const observed = /* @__PURE__ */ new Set();
  const resize = new ResizeObserver(() => schedule());
  function schedule() {
    if (active && !raf) raf = requestAnimationFrame(() => {
      raf = 0;
      refresh();
    });
  }
  function invalidate() {
    dirty = true;
    schedule();
  }
  function refreshTools(view = frame.getBoundingClientRect()) {
    const tab = { left: Math.max(0, view.width / 2 - 34), right: Math.min(view.width, view.width / 2 + 34), top: Math.max(0, view.height - 18), bottom: view.height };
    frame.style.clipPath = interactionClip(view.width, view.height, [tab, ...reserved2], [], true);
  }
  function discover(view) {
    dirty = false;
    ({ targets, fields } = direct ? pageInteractionTargets(host) : { targets: /* @__PURE__ */ new Set(), fields: [] });
    const candidates2 = new Set(document.querySelectorAll("#header,header,nav,[role=banner],[role=navigation]"));
    for (const x of [0.25, 0.5, 0.9]) for (const y of [1, 16, 48])
      for (const node of document.elementsFromPoint(view.width * x, y)) candidates2.add(node);
    banners = [...candidates2].filter((node) => node !== host && !host.contains(node) && ["fixed", "sticky"].includes(getComputedStyle(node).position));
    const next = /* @__PURE__ */ new Set([...targets, ...fields, ...banners]);
    for (const element of observed) if (!next.has(element)) {
      resize.unobserve(element);
      observed.delete(element);
    }
    for (const element of next) if (!observed.has(element)) {
      resize.observe(element);
      observed.add(element);
    }
  }
  function refresh() {
    if (!active || !frame || !frame.isConnected) return;
    const view = frame.getBoundingClientRect();
    if (!view.width || !view.height) return;
    if (dirty) discover(view);
    const covers = [];
    for (const banner of banners) {
      const box = banner.getBoundingClientRect();
      if (box.bottom <= view.top || box.width < view.width / 2 || box.height > view.height / 3 || box.top > view.top + view.height / 4) continue;
      const style = getComputedStyle(banner);
      if (style.visibility !== "visible" || Number(style.opacity) === 0 || style.position === "sticky" && box.top > view.top + (parseFloat(style.top) || 0) + 1) continue;
      covers.push({
        left: Math.max(0, box.left - view.left),
        top: Math.max(0, box.top - view.top),
        right: Math.min(view.width, box.right - view.left),
        bottom: Math.min(view.height, box.bottom - view.top)
      });
    }
    const hit = interactionClip(
      view.width,
      view.height,
      [...targets].flatMap((element) => bounds(element, view)),
      fields.flatMap((element) => bounds(element, view))
    );
    board.layer.style.clipPath = interactionClip(view.width, view.height, covers, []);
    board.surface.style.clipPath = hit;
    refreshTools(view);
  }
  function set(next, enabled, pass = false, clicks = true) {
    if (frame && (!enabled || board !== next)) {
      frame.style.removeProperty("clip-path");
      if (board === next) frame.style.pointerEvents = pass ? "none" : "auto";
      board.surface.hidden = true;
      board.layer.style.removeProperty("clip-path");
      if (pen !== void 0) board.remotePointer({ type: "pointercancel", pointerId: pen });
      pen = void 0;
    }
    if (board !== next) reserved2 = next?.toolBounds || [];
    board = next;
    frame = next?.iframe;
    active = enabled && !!frame;
    passing = pass;
    direct = clicks;
    dirty = true;
    if (active) {
      if (passing && pen !== void 0) {
        board.remotePointer({ type: "pointercancel", pointerId: pen });
        pen = void 0;
      }
      board.surface.hidden = passing;
      frame.style.pointerEvents = "auto";
      refresh();
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
      resize.disconnect();
      observed.clear();
      targets.clear();
      fields = [];
      banners = [];
    }
  }
  function tools2(next, rects) {
    if (board !== next) return;
    reserved2 = rects;
    if (active) refreshTools();
  }
  function forward(event) {
    board.forwardPointer(event);
  }
  function guard(event) {
    if (!active || passing || !event.isTrusted || event.composedPath().includes(host)) return;
    if (event.composedPath().some((el) => el.id === "annotationcapture-daily-xp")) return;
    const target = event.target;
    if (event.type === "pointerdown" && event.pointerType === "pen" && event.button === 0) {
      pen = event.pointerId;
      target.setPointerCapture(pen);
      forward(event);
    } else if (event.pointerId === pen && ["pointermove", "pointerup", "pointercancel", "lostpointercapture"].includes(event.type)) {
      if (event.type === "lostpointercapture") board.remotePointer({ type: "pointercancel", pointerId: pen });
      else forward(event);
      if (event.type !== "pointermove") pen = void 0;
    } else if (event.type !== "click" || event.pointerType !== "pen") {
      if (!["pointerdown", "mousedown", "click", "selectstart"].includes(event.type)) return;
      if (event.type !== "selectstart" && !target.closest?.(writing) && [...targets].some((element) => element.contains(target))) {
        if (event.type === "pointerdown" || event.type === "click") onControl();
        return;
      }
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  }
  for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel", "lostpointercapture", "mousedown", "click", "selectstart"])
    document.addEventListener(type, guard, { capture: true, signal });
  for (const type of ["transitionend", "animationend", "pointerup"])
    window.addEventListener(type, invalidate, { capture: true, passive: true, signal });
  signal.addEventListener("abort", () => set(void 0, false), { once: true });
  return { set, schedule, tools: tools2, invalidate };
}

// browser/board-language.mjs
var validLanguage = (value) => value === "en" || value === "zh-CN";
function chooseBoardLanguage(parent, current) {
  const modal = document.createElement("dialog");
  modal.className = "inkLanguage";
  modal.setAttribute("aria-label", "白板语言 · Whiteboard language");
  const title = document.createElement("h2");
  title.textContent = "白板语言";
  const sub = document.createElement("p");
  sub.textContent = "Whiteboard language";
  modal.append(title, sub);
  return new Promise((resolve2) => {
    for (const [code, label] of [["zh-CN", "简体中文"], ["en", "English"]]) {
      const button = document.createElement("button");
      button.type = "button";
      button.lang = code;
      button.setAttribute("aria-pressed", String(code === current));
      button.textContent = label;
      button.addEventListener("click", (e) => {
        if (e.isTrusted) modal.close(code);
      });
      modal.append(button);
    }
    modal.addEventListener("close", () => {
      modal.remove();
      resolve2(validLanguage(modal.returnValue) ? modal.returnValue : null);
    }, { once: true });
    parent.append(modal);
    modal.showModal();
  });
}
function interfaceLabels(pairs = {}) {
  const reverse = new Map(Object.entries(pairs).map(([a, b]) => [b, a]));
  function text(value, english) {
    if (!value) return value;
    return english ? Object.hasOwn(pairs, value) ? pairs[value] : value : reverse.get(value) || value;
  }
  function local(zh, en, english) {
    pairs[zh] = en;
    reverse.set(en, zh);
    return english ? en : zh;
  }
  function apply(root, english) {
    for (const el of root.querySelectorAll("button,option,select,label,textarea,input,summary,h1,h2,a,strong,iframe,section[aria-label],.inkEdgeTab")) {
      if (el.closest(".inkResults,.inkLanguage")) continue;
      for (const attr of ["aria-label", "title", "placeholder"]) {
        const before = el.getAttribute(attr), after = text(before, english);
        if (before !== after) el.setAttribute(attr, after);
      }
      for (const child of el.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE) continue;
        const before = child.data.trim(), after = text(before, english);
        if (before !== after) child.data = child.data.replace(before, after);
      }
    }
  }
  return { text, local, apply };
}
export {
  academyInteraction,
  asPng,
  boardActions,
  boardCommands,
  captureRecognition,
  chooseBoardLanguage,
  decimalPlaces,
  edgeTab,
  edgeTray,
  formatChooser,
  inkJournal,
  interactionClip,
  interfaceLabels,
  locate,
  mathAcademyRecognitionParts,
  numericDisplay,
  pageInteractionClip,
  pageInteractionTargets,
  prepareCalculationInk,
  project,
  recognitionCard,
  recognitionFeedback,
  recognitionFormats,
  recognitionRequest,
  recognizeCapture,
  resultEditor,
  resultPreview,
  resultRack,
  submitTools,
  toolIcon,
  toolStrip,
  validLanguage,
  watchInkEdges,
  wheel
};
