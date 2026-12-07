// Which entry is on screen. Everything else listens to this.

export function createStore(count) {
  const last = count - 1;
  const listeners = new Set();
  const touchListeners = new Set();
  let index = 0;
  let touched = false;

  const clamp = (value) => Math.max(0, Math.min(last, value));

  function go(next) {
    if (!touched) {
      touched = true;
      touchListeners.forEach((listener) => listener());
    }
    const target = clamp(next);
    if (target === index) return;
    const previous = index;
    index = target;
    listeners.forEach((listener) => listener(index, previous));
  }

  return {
    last,
    get index() {
      return index;
    },
    go,
    step: (delta) => go(index + delta),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    // Fires once, the first time the visitor moves anywhere.
    onFirstMove(listener) {
      touchListeners.add(listener);
    },
  };
}
