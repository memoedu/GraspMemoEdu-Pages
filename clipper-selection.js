import {sourceMathLatex} from './math-presentation.js?v=342836f190e93d1e';
import {learningSelectionBlock} from './content-report.js?v=342836f190e93d1e';

export const formulaSelector='[data-math-source],[data-tex],.katex-display,.katex,math,mjx-container,.mjpage';
export const readingSourceSelector = '[data-reading-source]';
export const clipboardSurfaceSelector = readingSourceSelector + ',.courseContent,.answerContent,[data-marking-block]';
export const selectionTemplate = '[data-selection-template],.sourceCodeLanguage';
const ignored='script,style,template,[hidden],[inert],button,[role="toolbar"],[data-content-actions],' + selectionTemplate + ',.clipperActions,input,textarea,select,dialog,[contenteditable="true"]';
const paragraph='p,li,td,th,pre,blockquote,h1,h2,h3,h4,h5,h6,[data-paragraph]';
const outlineItem = 'li,.outlineNode';
const outlineSection = '.sourceOutlineSection,.guideOutline';
const outlineBody = '.sourceSectionBody,.guideOutline > .courseUnitBody';
const asElement=n=>n?.nodeType===1?n:n?.parentElement;
export const isFormula = node => node.matches(formulaSelector) &&
  (!node.matches('[data-tex]') || node.querySelectorAll('mjx-container,.mjpage').length < 2);
export const mathSource = sourceMathLatex;

function formulaLabel(node) {
  const visual = node.querySelector('.katex-html') || node;
  return (node.getAttribute('aria-label') || node.querySelector('svg[aria-label]')?.getAttribute('aria-label') ||
    visual.textContent).replace(/[\u200b\ufeff]/g, '').replace(/\s+/gu, ' ').trim();
}

export function formulaAt(node) {
  let formula;
  for (let candidate = asElement(node)?.closest(formulaSelector); candidate;
    candidate = candidate.parentElement?.closest(formulaSelector)) {
    if (isFormula(candidate)) formula = candidate;
  }
  return formula;
}

export function expandFormulaRange(range) {
  const first = formulaAt(range.startContainer), last = formulaAt(range.endContainer);
  if (!first && !last) return range;
  const expanded = range.cloneRange();
  if (first) expanded.setStartBefore(first);
  if (last) expanded.setEndAfter(last);
  return expanded;
}

export function displayFormulaRange(node, accepts) {
  const formula = formulaAt(node);
  const display = '.mathDisplay,.katex-display,.mjpage__block,[display="true"],[display="block"]';
  if (!formula || !accepts(formula) || formula.closest('a,button,label') ||
      !(formula.matches(display) || formula.querySelector(display))) return null;
  const range = document.createRange();
  range.selectNode(formula);
  return range;
}

export function imageLabel(image) {
  return (image.getAttribute('alt') || '图片').replace(/[\[\]\\\n]/g, ' ');
}

export function imageReference(image, index) {
  return '![' + imageLabel(image) + '](clipper-image:' + index + ')';
}

export function imageSelectionRange(node, accepts) {
  const image = asElement(node)?.closest('img');
  if (!image || !accepts(image) || formulaAt(image) || image.closest('a,button,label') ||
      !image.getClientRects().length || getComputedStyle(image).visibility !== 'visible') return null;
  const range = document.createRange();
  range.selectNode(image);
  return range;
}

function formulaFragment(formula, range) {
  const startsInFormula = formula.contains(range.startContainer);
  const endsInFormula = formula.contains(range.endContainer);
  if (!startsInFormula && !endsInFormula) return null;
  const visible = formula.querySelector('.katex-html') || formula;
  const walker = document.createTreeWalker(visible, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (!/[^\s\p{Cf}]/u.test(node.data) ||
          node.parentElement.closest('.katex-mathml,annotation,annotation-xml,svg,[hidden]')) {
        return NodeFilter.FILTER_REJECT;
      }
      const style = getComputedStyle(node.parentElement);
      return style.visibility === 'visible' && style.color !== 'rgba(0, 0, 0, 0)'
        ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    },
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const first = nodes[0], last = nodes.at(-1);
  if (!first) return null;
  // A prose selection that reaches into a formula carries that formula as one unit.
  if (startsInFormula !== endsInFormula) {
    return nodes.some(node => {
      if (!range.intersectsNode(node)) return false;
      const start = node === range.startContainer ? range.startOffset : 0;
      const end = node === range.endContainer ? range.endOffset : node.length;
      return /[^\s\p{Cf}]/u.test(node.data.slice(start, end));
    }) ? null : [];
  }
  // KaTeX inserts zero-width characters and invisible layout text around real glyphs.
  const start = first.data.search(/[^\s\p{Cf}]/u);
  const end = last.data.search(/[\s\p{Cf}]*$/u);
  if (range.isPointInRange(first, start) && range.isPointInRange(last, end)) return null;
  return nodes;
}

function outlinePosition(element, root) {
  const parents = [];
  let item;
  for (let node = element; node && node !== root; node = node.parentElement) {
    if (node.matches(outlineItem)) {
      if (item) parents.push(node);
      else item = node;
    } else if (node.matches(outlineBody) && !node.parentElement.matches('li > .guideOutline')) {
      // A guide's disclosure inside an LI belongs to that same list item.
      parents.push(node.parentElement);
    } else if (node.matches('summary') && node.parentElement.matches(outlineSection) &&
               !node.parentElement.matches('li > .guideOutline')) {
      item = node.parentElement;
    }
  }
  return {item, parents};
}

function listNumber(item) {
  const list = item.parentElement;
  if (!list?.matches('ol')) return null;
  const items = [...list.children].filter(child => child.matches('li'));
  let number = list.hasAttribute('start') ? list.start : list.reversed ? items.length : 1;
  for (const child of items) {
    if (child.hasAttribute('value')) number = child.value;
    if (child === item) return number;
    number += list.reversed ? -1 : 1;
  }
  return null;
}

// A drag over a whole inline snippet can end in the adjacent prose nodes.
function isCodeRange(range) {
  if (asElement(range.commonAncestorContainer)?.closest('pre,code')) return true;
  const {startContainer: start, startOffset: from, endContainer: end, endOffset: to} = range;
  const first = start.nodeType === Node.TEXT_NODE
    ? (from === start.length ? start.nextSibling : start) : start.childNodes[from];
  const last = end.nodeType === Node.TEXT_NODE
    ? (to === 0 ? end.previousSibling : end) : end.childNodes[to - 1];
  return asElement(first)?.closest('code')?.contains(last);
}

export function copySelection(event, fallback) {
  if (event.defaultPrevented || !event.clipboardData ||
      asElement(event.target)?.closest('input,textarea,select,[contenteditable="true"]')) return;
  const selection = event.target.ownerDocument?.getSelection();
  const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
  const material = range && isCodeRange(range) ? {text: range.toString()} : fallback?.();
  if (!material) return;
  event.clipboardData.setData('text/plain', material.text);
  if (material.content) event.clipboardData.setData('text/html', material.content.innerHTML);
  event.preventDefault();
  // A later copy listener can overwrite this event's clipboard with rendered glyphs.
  event.stopImmediatePropagation();
}

function clipboardFormat(element, style, parent) {
  const tags = [];
  const link = element.closest('a[href]');
  const href = link && /^(?:https?:|mailto:|tel:)/i.test(link.href) ? link.href : null;
  const underline = parent?.underline || style.textDecorationLine.includes('underline') || element.matches('u,ins');
  const strike = parent?.strike || style.textDecorationLine.includes('line-through') || element.matches('s,del,strike');
  const pre = element.closest('pre');
  const code = pre || element.closest('code');
  if (!code) {
    if (href) tags.push('a');
    if (Number(style.fontWeight) >= 600) tags.push('strong');
    if (/^(italic|oblique)/.test(style.fontStyle)) tags.push('em');
    if (underline) tags.push('u');
    if (strike) tags.push('s');
    const script = element.closest('sub,sup');
    if (script) tags.push(script.localName);
  }
  return {tags, href, underline, strike, pre, code};
}

function appendClipboardRuns(block, runs, forQuote) {
  const open = [];
  for (const run of runs) {
    const {href, code, pre} = run.format || {};
    const tags = forQuote && code && !pre ? ['code'] : run.format?.tags || [];
    let shared = 0;
    while (shared < tags.length && open[shared]?.tag === tags[shared] &&
           (tags[shared] !== 'a' || open[shared].node.href === href)) shared += 1;
    open.length = shared;
    let target = open.at(-1)?.node || block;
    for (const tag of tags.slice(shared)) {
      const node = document.createElement(tag);
      if (tag === 'a') node.href = href;
      target.append(node);
      open.push({tag, node});
      target = node;
    }
    if (run.image) {
      const source = run.image.dataset.noteImageSource || run.image.currentSrc || run.image.src;
      if (/^(https?:|blob:|data:image\/)/i.test(source)) {
        const image = document.createElement('img');
        image.src = source;
        image.alt = run.s;
        target.append(image);
      } else target.append(document.createTextNode(run.s));
    } else if (run.kind === 'break') target.append(document.createElement('br'));
    else target.append(document.createTextNode(run.s));
  }
}

function clipboardTable(source, parent, runs, tables) {
  if (!tables.has(source)) {
    const table = document.createElement('table');
    parent.append(table);
    tables.set(source, {table, parts: new Map()});
  }
  const {table, parts} = tables.get(source);
  function mount(original, host) {
    if (!parts.has(original)) {
      const target = document.createElement(original.localName);
      if (original.matches('td,th')) {
        if (original.colSpan !== 1) target.colSpan = original.colSpan;
        if (original.rowSpan !== 1) target.rowSpan = original.rowSpan;
      }
      parts.set(original, target);
      host.append(target);
    }
    return parts.get(original);
  }
  const contents = new Map();
  for (const run of runs) {
    const cell = run.element?.closest('td,th,caption');
    if (!cell || cell.closest('table') !== source) continue;
    if (!contents.has(cell)) contents.set(cell, []);
    contents.get(cell).push(run);
  }
  for (const [cell, selected] of contents) {
    const row = cell.closest('tr');
    const section = row?.parentElement;
    const parent = row ? mount(row, section.matches('thead,tbody,tfoot') ? mount(section, table) : table) : table;
    const target = mount(cell, parent);
    if (target.hasChildNodes()) target.append(document.createElement('br'));
    appendClipboardRuns(target, selected);
  }
}

export function captureClipboard(ranges, root, {knownContent = false, forQuote = false} = {}) {
  const parts = ranges.map(range => captureSelection(range, root, {includeContext: false, clipboard: true})).filter(Boolean);
  const lines = parts.flatMap(part => part.lines);
  if (!lines.length) return null;
  // A code-only selection must not inherit list markers, outline indentation or HTML.
  const codeOnly = lines.every(line => line.runs.every(run => run.format?.code));
  if (!forQuote && codeOnly) {
    return {text: lines.map(line => line.runs.map(run => run.s).join('')).join('\n')};
  }
  if (!knownContent && !parts.some(part => part.hasReadingSource || part.hasCompleteFormula)) return null;

  const rich = document.createElement('div');
  const copiedItems = new Map(), tables = new Map();
  const plain = lines.map(({runs, item, parents, pre}) => {
    const firstOfItem = item && !copiedItems.has(item);
    const number = firstOfItem && item.matches('li') ? listNumber(item) : null;
    const parent = copiedItems.get(parents.find(ancestor => copiedItems.has(ancestor))) || rich;
    const source = runs.find(run => run.element)?.element;
    const table = source?.closest('table');
    if (table) {
      clipboardTable(table, parent, runs, tables);
      return '\t'.repeat(parents.length) + runs.map(run => run.s).join('');
    }
    const heading = source?.closest('h1,h2,h3,h4,h5,h6');
    let block;
    if (item && !firstOfItem) {
      block = document.createElement(heading?.localName || 'p');
      copiedItems.get(item).append(block);
    } else if (firstOfItem || parents.length) {
      const kind = number == null ? 'ul' : 'ol';
      let list = parent.lastElementChild;
      if (list?.localName !== kind) {
        list = document.createElement(kind);
        parent.append(list);
      }
      block = document.createElement('li');
      if (number != null) block.value = number;
      list.append(block);
    } else {
      block = document.createElement(heading?.localName || 'p');
      parent.append(block);
    }
    if (firstOfItem) copiedItems.set(item, block);
    if (heading && block.matches('li')) {
      const title = document.createElement(heading.localName);
      block.append(title);
      block = title;
    }

    if (pre && forQuote) {
      const codeBlock = document.createElement('pre');
      const code = document.createElement('code');
      const language = pre.querySelector('code')?.className.match(/(?:^|\s)(language-[\w+-]+)/)?.[1];
      if (language) code.className = language;
      codeBlock.append(code);
      if (block.matches('p')) block.replaceWith(codeBlock);
      else block.append(codeBlock);
      block = code;
    } else if (pre) {
      block.style.whiteSpace = 'pre-wrap';
    }
    appendClipboardRuns(block, runs, forQuote);

    const indent = '\t'.repeat(parents.length);
    const text = runs.map(run => run.s).join('');
    return indent + (number == null ? '' : number + '. ') + text.replaceAll('\n', '\n' + indent);
  });
  return {text: plain.join('\n'), content: rich};
}

// Assign each emitted character to its original DOM range. Occurrences with identical text retain distinct offsets.
export function captureSelection(range,root,{includeContext=true,clipboard=false,pageContext=false}={}){
  const a=asElement(range.startContainer), b=asElement(range.endContainer), common=asElement(range.commonAncestorContainer);
  if(!a||!b||!common||!root.contains(common)||common.closest(selectionTemplate))return null;
  let container=a.closest(paragraph);
  if(!container?.contains(b)) {
    const block=learningSelectionBlock(a);
    container=block?.contains(b)?block:formulaAt(common)||common;
  }
  const pieces=[], assets=[];
  let hasReadingSource = false;
  let hasCompleteFormula = false;
  const emit=(s,zone,kind='literal',inlineMath=false,meta={})=>{if(s)pieces.push({s,zone,kind,inlineMath,...meta});};
  function location(node){
    if(range.intersectsNode(node))return 0;
    const point=document.createRange();point.selectNode(node);
    return point.compareBoundaryPoints(Range.END_TO_START,range)<=0?-1:1;
  }
  function visit(n,verbatim=false,parentFormat) {
    if(!includeContext&&!range.intersectsNode(n))return;
    if(n.nodeType===Node.TEXT_NODE){
      const text=n.data;
      const start=n===range.startContainer?range.startOffset:0, end=n===range.endContainer?range.endOffset:text.length;
      const meta = clipboard ? {format: parentFormat, element: n.parentElement} : undefined;
      const part=(s,zone)=>{if(verbatim)emit(s,zone,'literal',false,meta);else for(const run of s.matchAll(/\s+|\S+/gu))
        emit(run[0],zone,/^\s/u.test(run[0])?'space':'literal',false,meta);};
      if(!range.intersectsNode(n)){part(text,range.comparePoint(n,0)<0?-1:1);return;}
      part(text.slice(0,start),-1);part(text.slice(start,end),0);part(text.slice(end),1);return;
    }
    if(n.nodeType!==Node.ELEMENT_NODE||n.matches(ignored))return;
    if(pageContext&&n.matches('nav,[role="navigation"],[role="button"]'))return;
    const style=getComputedStyle(n);
    if(style.display==='none'||style.visibility==='hidden')return;
    const zone=location(n);
    if (zone === 0 && n.matches(clipboard ? clipboardSurfaceSelector : readingSourceSelector)) hasReadingSource = true;
    const format = clipboard ? clipboardFormat(n, style, parentFormat) : undefined;
    const meta = clipboard ? {format, element: n} : undefined;
    if(isFormula(n)){
      const fragment = zone === 0 && formulaFragment(n, range);
      if (fragment) {
        for (const text of fragment) visit(text, true, format);
        return;
      }
      const formula=mathSource(n);
      if (zone === 0 && formula) hasCompleteFormula = true;
      emit(formula || formulaLabel(n),zone,'literal',Boolean(formula) && !formula.startsWith('\\[')&&!formula.startsWith('$$'),meta);return;
    }
    if(n.getAttribute('aria-hidden')==='true')return;
    if(n.tagName==='IMG'){
      // Only the selected image is material; images outside the selection keep their visible label in context.
      const alt=imageLabel(n);
      if(clipboard)emit(alt,zone,'literal',false,{...meta,image:n});
      else if(zone===0&&!pageContext){emit(imageReference(n,assets.length),zone);assets.push(n);}
      else emit(alt,zone);
      return;
    }
    if(n.tagName==='BR'){emit('\n',zone,clipboard?'break':'line',false,meta);return;}
    if(n.matches('details:not([open])')){const summary=n.querySelector(':scope > summary');if(summary)visit(summary,verbatim,format);return;}
    const code=n.tagName==='PRE', inline=n.tagName==='CODE'&&!verbatim;
    const language=code?(n.querySelector('code')?.className||'').match(/(?:^|\s)language-([\w+-]+)/)?.[1]||'':'';
    const fence=!clipboard&&(code||inline)?'`'.repeat(Math.max(code?3:1,...[...n.textContent.matchAll(/`+/g)].map(m=>m[0].length+1))):'';
    const inlineBlock = clipboard && style.display === 'inline';
    const breakKind=n.tagName==='LI'||n.tagName==='TR'?'line':!inlineBlock &&
      (n.matches('p,pre,blockquote,h1,h2,h3,h4,h5,h6,ul,ol,table,caption,[data-paragraph]') ||
      (clipboard && n.matches('summary,.outlineNode'))) ? 'paragraph' : null;
    const edge=(before)=>{
      const index=[...n.parentNode.childNodes].indexOf(n)+(before?0:1);
      return range.comparePoint(n.parentNode,index);
    };
    if(breakKind)emit('\n',edge(true),breakKind);
    if(!clipboard&&n.tagName==='LI'&&n!==container){
      const ol = n.parentElement;
      const index = listNumber(n);
      const marker = index == null ? '- ' : index + '. ';
      let indent = '';
      for (let ancestor = ol.parentElement?.closest('li'); ancestor && container.contains(ancestor);
        ancestor = ancestor.parentElement?.closest('li')) indent += '  ';
      emit(indent + marker,edge(true));
    }
    // Excerpts keep Markdown delimiters. Native copy uses only the selected source.
    if(fence)emit(fence+(code?language+'\n':''),zone);
    for(const child of n.childNodes)visit(child,verbatim||code||inline,format);
    if(fence)emit((code?'\n':'')+fence,zone);
    if(n.matches('td,th')&&n.nextElementSibling)emit('\t',edge(false),'tab');
    if(breakKind)emit('\n',edge(false),breakKind);
  }
  visit(container);
  // A normal-flow line wrap has no semantic newline. Preserve genuine breaks, table cells and exact code whitespace.
  const chunks=[];let pending=[];
  const cjk=c=>!!c&&/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}，。；：！？、（）《》]/u.test(c);
  for(const run of pieces){
    if(clipboard&&run.zone!==0)continue;
    if(run.kind!=='literal'){pending.push(run);continue;}
    if(pending.length&&chunks.length){
      const p=pending.find(t=>t.kind==='paragraph')||pending.find(t=>t.kind==='line')||
        pending.find(t=>t.kind==='break')||pending.find(t=>t.kind==='tab')||pending[0];
      const previous=chunks.at(-1),before=previous.s.at(-1),after=run.s[0];
      let separator=p.kind==='paragraph'?(clipboard?'\n':'\n\n'):p.kind==='line'||p.kind==='break'?'\n':p.kind==='tab'?'\t':' ';
      if(!clipboard&&p.kind==='line'&&pending.filter(part=>part.kind==='line').length===1&&(previous.inlineMath||run.inlineMath))separator=' ';
      if(p.kind==='space'&&pending.some(t=>/[\r\n]/.test(t.s))&&cjk(before)&&cjk(after))separator='';
      chunks.push({...p,s:separator});
    }
    pending=[];chunks.push(run);
  }
  if (clipboard) {
    const lines = [];
    let line;
    for (const chunk of chunks) {
      if (chunk.kind === 'paragraph' || chunk.kind === 'line') { line = null; continue; }
      if (!line) {
        line = {runs: [], ...outlinePosition(chunk.element, root), pre: chunk.format?.pre};
        lines.push(line);
      }
      line.runs.push(chunk);
    }
    return {lines, hasCompleteFormula,
      hasReadingSource: hasReadingSource || Boolean(container.closest(clipboardSurfaceSelector))};
  }
  const first=chunks.findIndex(v=>v.zone===0);
  if(first<0)return null;
  const join=parts=>parts.map(p=>p.s).join('');
  // Code fences wrap the selected code itself, without including unselected code as the target.
  const before=includeContext?join(chunks.filter(x=>x.zone<0)):'', after=includeContext?join(chunks.filter(x=>x.zone>0)):'';
  const middle=join(chunks.filter(p=>p.zone===0));
  const text=middle.trim();
  if(!text)return null;
  const leading=middle.length-middle.trimStart().length,trailing=middle.length-middle.trimEnd().length;
  const prefix=before+middle.slice(0,leading), suffix=(trailing?middle.slice(-trailing):'')+after;
  return {text,prefix:prefix.slice(-4000),suffix:suffix.slice(0,4000),assets,hasCompleteFormula,
    hasReadingSource: hasReadingSource || Boolean(container.closest(readingSourceSelector)),
    isImage:assets.length===1&&/^!\[[^\]]*\]\(clipper-image:0\)$/.test(text)};
}
