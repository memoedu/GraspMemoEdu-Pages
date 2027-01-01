import {t} from './i18n.js?v=ba0e9ecb43dbce3f';

// Keep the disclosure control and its contents inside the same reader callout.
export function hintCallout(content, title) {
  const details = document.createElement('details');
  details.className = 'inline-document-callout callout';
  details.dataset.callout = 'hint';
  const summary = document.createElement('summary');
  summary.className = 'callout-label';
  const label = document.createElement('strong');
  label.textContent = title;
  summary.append(label);
  const body = document.createElement('div');
  body.className = 'callout-content';
  body.append(content);
  details.append(summary, body);
  return details;
}

const branchSelector = 'li,.outlineNode,[id^="node-"]';
const childrenSelector = 'ul,ol,.outlineNode,.outlineChildren,.sourceFigureRow';
const folds = new WeakMap();

function mountDisclosure(content, children, {expanded, key, open = true} = {}) {
  if (!children.length) return;
  for (const child of children) child.dataset.outlineChildren = '';
  if (folds.has(content)) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'outlineDisclosure';
  button.dataset.contentActions = '';
  content.dataset.outlineBranch = '';
  const setOpen = value => {
    content.toggleAttribute('data-outline-collapsed', !value);
    button.setAttribute('aria-expanded', String(value));
    button.setAttribute('aria-label', t(value ? 'reader.collapseNode' : 'reader.expandNode'));
    if (expanded) expanded.set(key, value);
  };
  folds.set(content, setOpen);
  // A collapsed node always keeps its own text and its control available.
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    setOpen(content.hasAttribute('data-outline-collapsed'));
  });
  content.prepend(button);
  setOpen(expanded?.get(key) ?? open);
}

// Mark child groups in place. Keep the authored DOM, IDs, list numbering,
// formula nodes and text offsets used by selections and saved annotations.
export function mountOutlineBranches(root, {expanded, keyPrefix = '', open = true} = {}) {
  let ordinal = 0;
  const branches = [...root.querySelectorAll(branchSelector)];
  if (root.matches(branchSelector)) branches.unshift(root);
  for (const branch of branches) {
    const key = `${keyPrefix}:branch:${ordinal++}`;
    if (branch.closest('button')) continue;
    const content = branch.querySelector(':scope > aside > .callout-content') || branch;
    const children = [...content.children].filter(node => node.matches(childrenSelector));
    mountDisclosure(content, children, {expanded, key, open});
  }
}

// Heading levels describe sections of an otherwise flat document. Construct
// their child groups and use the same independent control as a nested list.
export function mountOutlineHeadings(container, {expanded, keyPrefix = '', openAtDepth = () => true,
  className, bodyClassName, formatHeading = heading => heading} = {}) {
  const sections = [], stack = [];
  let ordinal = 0;
  for (const child of [...container.childNodes]) {
    const level = /^H[1-6]$/.test(child.nodeName) ? Number(child.nodeName[1]) : 0;
    if (!level) {
      if (stack.length) stack.at(-1).body.append(child);
      continue;
    }
    while (stack.length && stack.at(-1).level >= level) stack.pop();
    const key = `${keyPrefix}:heading:${child.id || ordinal++}`;
    const group = document.createElement('div'); group.className = className;
    const heading = formatHeading(child, stack.length, level);
    heading.classList.add('outlineSectionTitle');
    const body = document.createElement('div'); body.className = bodyClassName;
    if (stack.length) stack.at(-1).body.append(group);
    else container.insertBefore(group, child);
    group.append(heading, body);
    if (heading !== child) child.remove();
    const section = {group, body, level, key, open: openAtDepth(stack.length)};
    sections.push(section); stack.push(section);
  }
  for (const {group, body, key, open} of sections) {
    if (body.children.length || body.textContent.trim()) mountDisclosure(group, [body], {expanded, key, open});
  }
}

// Shared document presentation, usable in both full Topic readers and the
// smaller HTML previews which already provide their own math/rendering setup.
export function mountContentOutline(root) {
  if (root.closest('button')) return;
  if (root.querySelector('h1,h2,h3,h4,h5,h6')) {
    for (const container of [root, ...root.querySelectorAll('div,section,article')].reverse()) {
      // Structured Topic rows already encode the parent/child relation, and
      // previously mounted headings must keep their existing disclosure.
      if (container.matches('.outlineNode,[id^="node-"],.sourceOutlineSection,.guideOutline')) continue;
      if (!Array.from(container.children).some(child => /^H[1-6]$/.test(child.tagName))) continue;
      mountOutlineHeadings(container, {className: 'sourceOutlineSection', bodyClassName: 'sourceSectionBody',
        formatHeading(child, depth, level) {
          const heading = document.createElement(`h${Math.min(3 + depth, 6)}`);
          for (const attr of child.attributes) heading.setAttribute(attr.name, attr.value);
          heading.classList.add('sourceSectionTitle');
          heading.dataset.sourceHeadingLevel = String(level);
          heading.append(...child.childNodes);
          return heading;
        }});
    }
  }
  mountOutlineBranches(root);
}

export function revealOutlineTarget(root, target) {
  for (let node = target; node && root.contains(node); node = node.parentElement) {
    if (node.tagName === 'DETAILS') node.open = true;
    if (node.hasAttribute('data-outline-children')) folds.get(node.parentElement)?.(true);
  }
}

export function isOutlineHidden(element) {
  if (element.closest('[data-outline-collapsed] > [data-outline-children]')) return true;
  for (let details = element.closest('details:not([open])'); details;
    details = details.parentElement?.closest('details:not([open])')) {
    if (!details.querySelector(':scope > summary')?.contains(element)) return true;
  }
  return false;
}
