// The enter screen. Browsers only allow sound after a click, tap or key press, so the page
// waits here once it has loaded: one press starts the sound and the opening together.
//
// Two openings exist while Matthew picks one. Add ?intro=b to the address to see the second.
//   a: the screen fades and the sky's clouds grow in.
//   b: the plane takes off and the sky sweeps down the screen in characters.
import { gate as copy } from "../content.js";
import { el, finePointer } from "./dom.js";

export function introVariant() {
  return new URLSearchParams(window.location.search).get("intro") === "b" ? "b" : "a";
}

export function createGate({ loader, sound, variant, onEnter }) {
  const body = loader.querySelector(".loader__body");
  const label = el("span", { class: "loader__label", text: finePointer() ? copy.click : copy.tap });
  const note = el("span", { class: "loader__note" }, [
    el("span", { class: "eq", "aria-hidden": "true" }, [el("span"), el("span"), el("span"), el("span")]),
    el("span", { text: sound.enabled ? copy.soundOn : copy.soundOff }),
  ]);
  body.append(label, note);
  loader.dataset.variant = variant;
  loader.dataset.sound = sound.enabled ? "on" : "off";

  let open = false;
  let entered = false;

  const enter = () => {
    if (!open || entered) return;
    entered = true;
    onEnter();
  };

  // Until the visitor has entered, keys and scrolling must not move the index hidden behind this screen.
  const onKey = (event) => {
    if (entered || event.metaKey || event.ctrlKey || event.altKey || event.key === "Tab") return;
    event.preventDefault();
    event.stopImmediatePropagation();
    enter();
  };
  const hold = (event) => {
    if (!entered) event.stopImmediatePropagation();
  };

  window.addEventListener("keydown", onKey, true);
  for (const type of ["wheel", "touchstart", "touchmove"]) {
    window.addEventListener(type, hold, { capture: true, passive: true });
  }
  loader.addEventListener("click", enter);

  return {
    // The page is loaded: show the invitation.
    show() {
      open = true;
      loader.dataset.ready = "true";
      loader.setAttribute("role", "button");
      loader.setAttribute("tabindex", "0");
      loader.setAttribute("aria-label", copy.label);
      loader.focus({ preventScroll: true });
    },
    leave() {
      window.removeEventListener("keydown", onKey, true);
      for (const type of ["wheel", "touchstart", "touchmove"]) window.removeEventListener(type, hold, true);
      loader.classList.add(variant === "b" ? "loader--takeoff" : "loader--out");
    },
  };
}
