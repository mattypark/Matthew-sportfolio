// /gallery: his photographs in glass frames over the sky. A press opens one large; the arrow
// keys step through them and Escape closes it.
import { foot, link } from "../src/page/parts.js";
import { createPage } from "../src/page/shell.js";
import { el } from "../src/ui/dom.js";
import { gallery } from "../../src/casefile/content.js";

const STAGGER = 0.05;
const FIRST_DELAY = 0.3;

const caption = (photo) => `${photo.title} · ${photo.where}`;

// The large view: one photo over a dimmed sky. It stays under the cursor's layer (a <dialog>
// would cover the site's own cursor), so it keeps the focus inside itself by hand.
function createViewer(photos) {
  let at = 0;
  let opener = null;

  const image = el("img", { class: "viewer__image", alt: "" });
  const words = el("p", { class: "viewer__caption" });
  const button = (label, text, onClick) => el("button", { type: "button", class: "glass viewer__button", "aria-label": label, text, onClick });
  const previous = button("Previous photo", "←", () => show(at - 1));
  const next = button("Next photo", "→", () => show(at + 1));
  const close = button("Close", "×", () => shut());
  const controls = [previous, next, close];
  const element = el(
    "div",
    { class: "viewer", role: "dialog", "aria-modal": "true", "aria-label": "Photo", hidden: true, onClick: (event) => event.target === element && shut() },
    [el("figure", { class: "viewer__frame" }, [image, el("figcaption", { class: "viewer__bar" }, [words, el("span", { class: "viewer__controls" }, controls)])])],
  );

  function show(index) {
    at = (index + photos.length) % photos.length;
    const photo = photos[at];
    image.src = photo.src;
    image.width = photo.w;
    image.height = photo.h;
    image.alt = caption(photo);
    words.textContent = `${caption(photo)} · ${at + 1} of ${photos.length}`;
  }

  function open(index, from) {
    opener = from;
    show(index);
    element.hidden = false;
    close.focus({ preventScroll: true });
  }

  function shut() {
    element.hidden = true;
    opener?.focus({ preventScroll: true });
  }

  element.addEventListener("keydown", (event) => {
    if (event.key === "Escape") shut();
    else if (event.key === "ArrowLeft") show(at - 1);
    else if (event.key === "ArrowRight") show(at + 1);
    else if (event.key === "Tab") {
      // Three buttons: Tab goes round them and never out to the page behind.
      const here = controls.indexOf(document.activeElement);
      controls[(here + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
      event.preventDefault();
    } else return;
    event.stopPropagation();
  });

  return { element, open };
}

const page = createPage({ word: "Gallery", title: "Gallery", wide: true });
const viewer = createViewer(gallery);

const frames = gallery.map((photo, index) => {
  const frame = el(
    "button",
    {
      type: "button",
      class: "frame frame--press intro-glass",
      "aria-label": `Open ${caption(photo)}`,
      vars: { "--d": `${(FIRST_DELAY + STAGGER * index).toFixed(2)}s` },
      onClick: () => viewer.open(index, frame),
    },
    [
      el("img", { src: photo.src, width: photo.w, height: photo.h, alt: "", loading: index < 3 ? "eager" : "lazy", decoding: "async" }),
      el("span", { class: "frame__caption", text: caption(photo) }),
    ],
  );
  return frame;
});

page.column.append(el("div", { class: "frames" }, frames), foot(gallery.length, [link("Privacy", "/privacy")]));
page.app.append(viewer.element);
