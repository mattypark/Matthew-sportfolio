// The first screen: the paper plane alone on the blue, then the site comes in around it.
// The page opens on its own once it has loaded. Browsers only allow sound after a click, tap or
// key press, so the opening sound waits for the visitor's first one (see main.js).
//
// Two openings exist. Add ?intro=b to the address to see the second.
//   a: the screen fades and the sky's clouds grow in.
//   b: the plane takes off and the sky sweeps down the screen in characters.

export function introVariant() {
  return new URLSearchParams(window.location.search).get("intro") === "b" ? "b" : "a";
}

export function createGate({ loader, variant, onEnter }) {
  loader.dataset.variant = variant;
  let entered = false;

  // Until the site is in, keys and scrolling must not move the index hidden behind this screen.
  const onKey = (event) => {
    if (entered || event.metaKey || event.ctrlKey || event.altKey || event.key === "Tab") return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const hold = (event) => {
    if (!entered) event.stopImmediatePropagation();
  };

  window.addEventListener("keydown", onKey, true);
  for (const type of ["wheel", "touchstart", "touchmove"]) {
    window.addEventListener(type, hold, { capture: true, passive: true });
  }

  return {
    // The page is loaded: go in.
    show() {
      if (entered) return;
      entered = true;
      loader.dataset.ready = "true";
      onEnter();
    },
    leave() {
      window.removeEventListener("keydown", onKey, true);
      for (const type of ["wheel", "touchstart", "touchmove"]) window.removeEventListener(type, hold, true);
      loader.classList.add(variant === "b" ? "loader--takeoff" : "loader--out");
    },
  };
}
