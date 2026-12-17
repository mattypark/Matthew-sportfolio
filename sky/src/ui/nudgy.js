import { el } from "./dom.js";

// The sky draws Nudgy with the other logos. Keep a subdued fallback for browsers without WebGL.
export function createNudgy(app, work) {
  const fallback = el("div", { class: "nudgy", "aria-hidden": "true" },
    el("img", { src: work.logo, alt: "", width: 1024, height: 1024 }),
  );

  let active = false;

  function show(selected) {
    if (selected === active) return;
    active = selected;
    app.toggleAttribute("data-nudgy", active);
  }

  return { fallback, show, bounds: () => active && fallback.isConnected ? fallback.getBoundingClientRect() : null };
}
