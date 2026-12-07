// Wheel, swipe and keyboard all step through the index one entry at a time.

const WHEEL_THRESHOLD = 50;
const WHEEL_COOLDOWN_MS = 260;
const SWIPE_THRESHOLD = 44;

const isTyping = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

// Some boxes scroll on their own (the phone index row, the chat). Gestures inside them stay there.
function ownsScroll(target) {
  const box = target instanceof Element ? target.closest("[data-own-scroll]") : null;
  if (!box) return false;
  if (box.dataset.ownScroll !== "when-scrollable") return true;
  return box.scrollWidth > box.clientWidth + 1 || box.scrollHeight > box.clientHeight + 1;
}

export function bindInput(store) {
  let travelled = 0;
  let lastStepAt = 0;
  let gestureStartedAt = 0;
  let lastWheelAt = 0;
  let lastDelta = 0;
  let lastSwitchAt = 0;

  store.subscribe(() => {
    lastSwitchAt = performance.now();
  });

  const onWheel = (event) => {
    if (ownsScroll(event.target)) return;
    const now = performance.now();
    const size = Math.abs(event.deltaY);
    // A pause, or a sudden push after trackpad momentum has died down, starts a new gesture.
    if (now - lastWheelAt > WHEEL_COOLDOWN_MS || (size >= 8 && size > lastDelta * 1.6)) {
      travelled = 0;
      gestureStartedAt = now;
    }
    lastWheelAt = now;
    lastDelta = size;
    travelled += event.deltaY;
    if (Math.abs(travelled) < WHEEL_THRESHOLD || now - lastStepAt < WHEEL_COOLDOWN_MS) return;

    const direction = travelled > 0 ? 1 : -1;
    travelled = 0;
    // Leftover momentum must not carry the visitor onto the hello screen: that takes a fresh scroll.
    if (direction > 0 && store.index === store.last - 1 && gestureStartedAt < lastSwitchAt) return;
    lastStepAt = now;
    store.step(direction);
  };

  let touchX = null;
  let touchY = 0;
  const onTouchStart = (event) => {
    const touch = event.touches[0];
    touchX = event.target.closest("input, textarea, a") || ownsScroll(event.target) ? null : touch.clientX;
    touchY = touch.clientY;
  };
  const onTouchMove = (event) => {
    if (touchX === null) return;
    const touch = event.touches[0];
    const dx = touchX - touch.clientX;
    const dy = touchY - touch.clientY;
    const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    if (Math.abs(distance) < SWIPE_THRESHOLD) return;
    touchX = null;
    store.step(distance > 0 ? 1 : -1);
  };

  const onKeyDown = (event) => {
    if (isTyping(event.target)) return;
    const { key, shiftKey } = event;
    if (["ArrowDown", "PageDown", "j"].includes(key) || (key === " " && !shiftKey)) {
      event.preventDefault();
      store.step(1);
    } else if (["ArrowUp", "PageUp", "k"].includes(key) || (key === " " && shiftKey)) {
      event.preventDefault();
      store.step(-1);
    } else if (key === "Home") {
      store.go(0);
    } else if (key === "End") {
      store.go(store.last);
    } else if (key === "Escape" && store.index === store.last) {
      store.go(store.last - 1);
    }
  };

  window.addEventListener("wheel", onWheel, { passive: true });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: true });
  window.addEventListener("keydown", onKeyDown);
}
