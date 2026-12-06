let browser;
let pending = Promise.resolve();

export function annotationChange(run) {
  const task = pending.then(() => run(browser ||= crypto.randomUUID()));
  pending = task.catch(() => {});
  return task;
}
