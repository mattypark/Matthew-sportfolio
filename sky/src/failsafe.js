// Watches the page start, from outside main.js so it still runs when main.js cannot.
// If the page throws while starting and then does not start, or has still not reached its first
// screen after a long wait, a box says so and offers to load it again. A slow start is not a
// broken one: the box waits a moment before showing, and leaves by itself if the page gets going.
// After the page has started, an error in its own code shows a smaller box that can be dismissed.
//
// To see the boxes: ?trouble=load or ?trouble=late. Two looks exist while Matthew picks one:
// add &error=b for the second (the plane, nose down).
import { site, trouble as words } from "./content.js";

// Long enough for a slow phone on a poor connection to finish loading.
const START_LIMIT_MS = 25000;
// An error while starting only counts if the page has still not started this long after it.
const GRACE_MS = 4000;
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

// The page got going after all: take the box away.
function leaveWhenStarted(box) {
  const observer = new MutationObserver(() => {
    if (!started()) return;
    observer.disconnect();
    box.remove();
    shown = false;
  });
  observer.observe(app, { attributes: true, subtree: true, attributeFilter: ["data-revealed", "data-ready"] });
}

async function show(kind, reason, { forced = false } = {}) {
  if (shown) return;
  shown = true;
  console.warn(`Showing the ${kind} box: ${reason}`);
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
  // The plane's code loads in the background: the page may have started while it did.
  if (!late && !forced && started()) {
    shown = false;
    return;
  }
  document.body.append(box);
  if (!late && !forced) leaveWhenStarted(box);
  retry.focus({ preventScroll: true });
}

function troubleWhileStarting(reason) {
  window.setTimeout(() => {
    if (!started()) show("load", reason);
  }, GRACE_MS);
}

const ownFile = (filename) => Boolean(filename) && filename.startsWith(window.location.origin);

window.addEventListener("error", (event) => {
  if (HARMLESS.test(event.message ?? "") || !ownFile(event.filename)) return;
  if (started()) show("late", event.message);
  else troubleWhileStarting(event.message);
});

// A rejected promise after the page is up is usually sound being refused, not a broken page.
window.addEventListener("unhandledrejection", (event) => {
  if (!started()) troubleWhileStarting(`rejected: ${event.reason?.message ?? event.reason}`);
});

window.setTimeout(() => {
  if (!started()) show("load", `not started after ${START_LIMIT_MS / 1000} seconds`);
}, START_LIMIT_MS);

const forced = query.get("trouble");
if (forced === "load" || forced === "late") show(forced, "asked for in the address", { forced: true });
