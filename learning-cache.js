export function createLearningCache() {
  return {
    read(storage, key, fallback = null) {
      try { return storage.getItem(key) ?? fallback; } catch { return fallback; }
    },
    write(storage, key, value) {
      try { value === null ? storage.removeItem(key) : storage.setItem(key, value); } catch {}
    },
  };
}
