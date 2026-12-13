let browser;
let pending = Promise.resolve();

export function annotationChange(run) {
  const task = pending.then(() => run(browser ||= crypto.randomUUID()));
  pending = task.catch(() => {});
  return task;
}

// Page annotations and editor marks use the same merge commands.
export function markMergeChoice({button, text, label, chosen, busy, choose}) {
  const select = button((chosen ? text('移出合并 ', 'Remove from merge ') : text('加入合并 ', 'Select to merge ')) + label, choose);
  select.setAttribute('aria-pressed', String(chosen));
  select.disabled = busy;
  return select;
}

export function markMergeActions({button, text, count, busy, merge, cancel}) {
  if (!count) return [];
  const commit = button(text(`合并所选标记（${count}）`, `Merge selected marks (${count})`), merge);
  commit.disabled = busy || count < 2;
  return [commit, button(text('取消合并', 'Cancel merge'), cancel)];
}
