// Watches the page start, from outside main.js so it still runs when main.js cannot.
// If the page throws while starting, or never gets as far as its first screen, a box says so and
// offers to load it again. After the page has started, an error in its own code shows a smaller
// box that can be dismissed.
//
// To see the boxes: ?trouble=load or ?trouble=late. Two looks exist while Matthew picks one:
// add &error=b for the second (the plane, nose down).
import { site, trouble as words } from "./content.js";

const START_LIMIT_MS = 15000;
// Browsers report this when a resize handler runs long. Nothing is broken.
const HARMLESS = /ResizeObserver loop/;

const app = document.getElementById("app");
const query = new URLSearchParams(window.location.search);
const look = query.get("error") === "b" ? "b" : "a";
let shown = false;

const started = () =>
  app.dataset.revealed === "true" || app.querySelector(".loader")?.dataset.ready === "true";

function node(tag, props = {}, children = []) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") element.textContent = value;
    else if (key === "onClick") element.addEventListener("click", value);
    else element.setAttribute(key, value);
  }
  element.append(...children);
  return element;
}

// Version B's mark. The plane is drawn by the site's own code; if that is what broke, do without it.
async function crashedPlane() {
  try {
    const { createFigure } = await import("./figure/logo.js");
    return node("span", { class: "trouble__mark", "aria-hidden": "true" }, [createFigure().element]);
  } catch {
    return null;
  }
}

async function show(kind) {
  if (shown) return;
  shown = true;
  const late = kind === "late";
  const title = late ? words.lateTitle : look === "b" ? words.crashTitle : words.title;
  const retry = node("button", { type: "button", class: "trouble__retry", text: words.retry, onClick: () => window.location.reload() });
  const box = node("div", { class: "trouble", "data-kind": kind, "data-look": look });
  const dismiss = late && node("button", { type: "button", class: "trouble__dismiss", text: words.dismiss, onClick: () => box.remove() });
  const mark = look === "b" && !late ? await crashedPlane() : null;
  const card = node(
    "div",
    { class: "trouble__card", role: "alertdialog", "aria-labelledby": "trouble-title", "aria-describedby": "trouble-body" },
    [
      mark,
      node("h2", { id: "trouble-title", class: "trouble__title", text: title }),
      node("p", { id: "trouble-body", class: "trouble__body", text: late ? words.lateBody : words.body }),
      node("div", { class: "trouble__actions" }, [retry, dismiss].filter(Boolean)),
      node("p", { class: "trouble__write" }, [`${words.write} `, node("a", { href: `mailto:${site.email}`, text: site.email })]),
    ].filter(Boolean),
  );
  box.append(card);
  document.body.append(box);
  retry.focus({ preventScroll: true });
}

const ownFile = (filename) => Boolean(filename) && filename.startsWith(window.location.origin);

window.addEventListener("error", (event) => {
  if (HARMLESS.test(event.message ?? "") || !ownFile(event.filename)) return;
  show(started() ? "late" : "load");
});

// A rejected promise after the page is up is usually sound being refused, not a broken page.
window.addEventListener("unhandledrejection", () => {
  if (!started()) show("load");
});

window.setTimeout(() => {
  if (!started()) show("load");
}, START_LIMIT_MS);

if (query.get("trouble") === "load" || query.get("trouble") === "late") show(query.get("trouble"));
