// The frame every page but home shares: the same sky and dot clouds, the page's name drawn in
// characters, the header, the grain and the cursor. A page puts its glass cards in `column`.
import { site } from "../content.js";
import { createFigure } from "../figure/logo.js";
import { isPhone } from "../layout.js";
import { createSky } from "../sky/sky.js";
import { createCursor } from "../ui/cursor.js";
import { el } from "../ui/dom.js";
import { grainImage } from "../ui/grain.js";

const HOME = "/";
// The page comes in when the sky has drawn its first frame, or after this long without one.
const READY_WAIT_MS = 1500;
// Wide enough for the cards to stand beside the word instead of under it.
const DOCK_WIDTH = 1024;
// What the docked cards take from the right of the screen: their width and the gaps around them.
const DOCK_SPACE = 500;

// Two layouts exist until Matthew picks. In the first the cards run down the middle under the
// word. In the second (add ?layout=b to the address) they dock on the right and the word sits in
// the middle of the sky, the way home's details panel sits beside its drawing. Narrow screens
// always use the first.
function pageLayout() {
  return new URLSearchParams(window.location.search).get("layout") === "b" ? "b" : "a";
}

const docked = (layout) => layout === "b" && window.innerWidth >= DOCK_WIDTH;

/**
 * @param {object} options
 * @param {string} options.word   the page's name, drawn in characters in the sky
 * @param {string} options.title  the same name for screen readers and the tab
 * @param {boolean} [options.wide]  a wider column, for a page with a picture
 */
export function createPage({ word, title, wide = false }) {
  const app = document.getElementById("app");
  const layout = pageLayout();
  app.dataset.layout = layout;
  app.classList.toggle("page--wide", wide);
  app.style.setProperty("--grain", grainImage());
  document.title = `${title} · ${site.name}`;

  const figure = createFigure({ step: 40, label: `${site.name} paper plane` });
  const logo = el(
    "a",
    {
      class: "logo intro",
      href: HOME,
      "data-clear": true,
      "aria-label": `${site.name}, home`,
      vars: { "--d": "0.1s" },
      onPointerenter: () => figure.play(),
      onPointerleave: () => figure.stop(),
    },
    [el("span", { class: "logo__mark" }, figure.element), el("span", { text: site.name })],
  );
  const back = el("a", { class: "glass page__back intro-glass", href: HOME, "data-clear": true, vars: { "--d": "0.18s" }, text: "Back to the sky" });

  const column = el("div", { class: "page__column" }, el("h1", { class: "sr-only", text: title }));
  const main = el("main", { class: "page__main no-scrollbar", "data-own-scroll": "always" }, column);
  const canvas = el("canvas", { class: "sky", "aria-hidden": "true" });

  app.append(
    el("div", { class: "grain grain--under" }),
    canvas,
    el("div", { class: "grain grain--over" }),
    el("header", { class: "header" }, [logo, back]),
    main,
  );
  createCursor({ app });

  // The word sits at the top above the column, or in the middle of the sky beside the dock.
  const drawing = { kind: "text", text: word };
  const place = () => {
    const beside = docked(layout);
    const free = window.innerWidth - DOCK_SPACE;
    drawing.place = beside ? undefined : "top";
    // Beside the dock, the word takes the middle of the sky that is left.
    drawing.at = beside ? free / 2 / window.innerWidth : undefined;
    drawing.room = beside ? free / window.innerWidth : undefined;
    app.dataset.docked = String(beside);
  };
  place();
  // Registered before the sky's own resize handler, so the sky redraws the word in its new place.
  window.addEventListener("resize", place);

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    app.dataset.revealed = "true";
    sky.reveal();
  };
  const sky = createSky(canvas, {
    drawings: [drawing],
    // No ground on these pages: with nothing to make room for, a word placed "top" sits just
    // under the header.
    helloHeight: () => window.innerHeight * 2,
    onReady: reveal,
  });
  // On a phone the sky waits to be told where its drawing may go; here it goes at the top.
  if (isPhone()) sky.setStage({ top: 0, bottom: 0 });
  window.setTimeout(reveal, READY_WAIT_MS);

  return { app, column, layout };
}
