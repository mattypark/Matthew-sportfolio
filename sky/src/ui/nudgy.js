import { el } from "./dom.js";

// The SVG already contains the dot grid and the eye cutouts. Running it through
// the character atlas a second time would fill the gaps between dots.
export function createNudgy(app, work) {
  const image = el("img", { src: work.mark, alt: "", width: 1024, height: 1024 });
  const element = el("div", { class: "nudgy", "aria-hidden": "true", "data-clear": true }, [
    el("div", { class: "nudgy__face" }, image),
    el("span", { class: "nudgy__name", text: work.name }),
  ]);
  if (import.meta.env.DEV && new URLSearchParams(location.search).get("nudgy") === "b") {
    app.dataset.nudgyStyle = "face";
  }

  const icons = [...document.querySelectorAll('link[rel="icon"]')];
  const originals = icons.map((link) => link.getAttribute("href"));
  let active = false;

  function show(selected) {
    if (selected === active) return;
    active = selected;
    app.toggleAttribute("data-nudgy", active);
    icons.forEach((link, i) => {
      if (link.type === "image/png") link.sizes = active ? "120x120" : "32x32";
      const icon = link.type === "image/png" ? work.favicon : work.icon;
      link.href = active ? icon : originals[i];
    });
  }

  return { element, image, show, bounds: () => active ? element.getBoundingClientRect() : null };
}
