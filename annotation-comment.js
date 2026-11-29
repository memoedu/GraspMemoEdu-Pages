// Shared with the Local IR browser extension and Obsidian. Hosts own storage and layout.
(() => {
  function createAnnotationComment(container, {label, value = '', placeholder = '', maxLength, onChange, showLabel = true}) {
    const doc = container.ownerDocument;
    const field = doc.createElement('label');
    const caption = doc.createElement('span');
    const input = doc.createElement('textarea');
    caption.textContent = label;
    input.value = value;
    input.placeholder = placeholder;
    if (maxLength !== undefined) input.maxLength = maxLength;
    if (onChange) input.addEventListener('input', () => onChange(input.value));
    field.className = 'annotationCommentField';
    if (showLabel) {
      field.append(caption, input);
      container.append(field);
    } else {
      input.setAttribute('aria-label', label);
      container.append(input);
    }
    return input;
  }

  globalThis.ReadingAnnotationComment = Object.freeze({createAnnotationComment});
})();
