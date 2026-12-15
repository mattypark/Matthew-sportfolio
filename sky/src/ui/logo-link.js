// The drawing in the middle of the sky answers the pointer: it catches the light where the
// pointer is, and for an entry with a link a click opens that link in a new tab.
// (The same link is in the details panel, which is how keyboard users reach it.)

const REACH = 16; // CSS pixels of forgiveness around the drawing

// Controls keep their own clicks; so do the enter screen and the hello screen.
const INTERACTIVE = "a, button, input, textarea, select, [data-own-scroll], .loader, .hello";

export function bindLogoLink({ app, sky, entries, store, sound, bounds }) {
  let over = false;

  const linkNow = () => entries[store.index]?.work?.href ?? null;

  const isOver = (event) => {
    if (event.target instanceof Element && event.target.closest(INTERACTIVE)) return false;
    const rect = bounds();
    if (!rect) return false;
    return (
      event.clientX >= rect.left - REACH &&
      event.clientX <= rect.right + REACH &&
      event.clientY >= rect.top - REACH &&
      event.clientY <= rect.bottom + REACH
    );
  };

  const show = () => {
    app.dataset.logo = over ? (linkNow() ? "link" : "glow") : "off";
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      // A finger has no hover; taps are handled by the click below.
      if (event.pointerType === "touch") return;
      const now = isOver(event);
      sky.setShine(event.clientX, event.clientY, now);
      if (now === over) return;
      over = now;
      show();
      if (over) sound.tick((event.clientX / window.innerWidth) * 2 - 1);
    },
    { passive: true },
  );

  document.documentElement.addEventListener("pointerleave", () => {
    over = false;
    sky.setShine(0, 0, false);
    show();
  });

  // Moving to another entry changes whether there is a link under the pointer.
  store.subscribe(show);

  window.addEventListener("click", (event) => {
    const href = linkNow();
    if (!href || !isOver(event)) return;
    sound.tick((event.clientX / window.innerWidth) * 2 - 1);
    window.open(href, "_blank", "noopener");
  });

  show();
}
