// The details panel: what the active entry is, in a few lines.
import { site, strengths } from "../content.js";
import { isPhone } from "../layout.js";
import { el, linkLabel, reducedMotion } from "./dom.js";

const SCRAMBLE = ".:-=+*#@";
const SCRAMBLE_MS = 28;
const SCRAMBLE_TAIL = 4;
const EXIT_MS = 120;

// Types a title in from the left, each letter passing through a few characters first.
function scrambled(text, still) {
  const visible = el("span", { "aria-hidden": "true", text: still ? text : " " });
  const node = el("span", { class: "panel__title" }, [el("span", { class: "sr-only", text }), visible]);
  if (still || reducedMotion()) {
    visible.textContent = text;
    return node;
  }
  let step = 0;
  const end = text.length + SCRAMBLE_TAIL;
  const timer = window.setInterval(() => {
    step++;
    const shown = Array.from(text, (letter, i) => {
      if (letter === " " || i < step - SCRAMBLE_TAIL) return letter;
      return i < step ? SCRAMBLE[(i * 7 + step * 3) % SCRAMBLE.length] : "";
    }).join("");
    visible.textContent = shown || " ";
    if (step >= end || !node.isConnected) {
      window.clearInterval(timer);
      visible.textContent = text;
    }
  }, SCRAMBLE_MS);
  return node;
}

function stats(work) {
  if (!work.stats.length) return null;
  return el(
    "dl",
    { class: "panel__stats" },
    work.stats.map((stat) =>
      el("div", {}, [
        el("dt", { class: "sr-only", text: stat.label }),
        el("dd", { class: "panel__stat-value", text: stat.value }),
        el("dd", { class: "panel__stat-label", text: stat.label }),
      ]),
    ),
  );
}

function workContent(work, still, sound) {
  const link =
    work.href &&
    el(
      "a",
      {
        class: "panel__link",
        href: work.href,
        target: "_blank",
        rel: "noreferrer",
        onPointerenter: () => sound?.tickAt(link),
      },
      [linkLabel(work.href), el("span", { "aria-hidden": "true", text: "↗" })],
    );
  return [
    el("p", { class: "panel__heading", "data-work": work.id }, [
      scrambled(work.name, still || Boolean(work.mark)),
      el("span", { class: "panel__kind", text: work.kind }),
    ]),
    el("p", { class: "panel__body", text: work.description }),
    stats(work),
    link,
  ];
}

function aboutContent(still) {
  return [
    scrambled(site.about.headline, still),
    el("p", { class: "panel__body", text: site.about.body }),
    el(
      "ul",
      { class: "panel__strengths" },
      strengths.map((item) => el("li", {}, [item.title, el("span", { text: item.body })])),
    ),
  ];
}

function homeContent(still) {
  return [
    scrambled(site.tagline, still),
    el("p", { class: "panel__body", text: site.description }),
    el("p", { class: "panel__status" }, [el("span", { class: "status-dot" }), site.status]),
  ];
}

function content(entry, { still = false, sound } = {}) {
  if (entry.work) return workContent(entry.work, still, sound);
  if (entry.id === "about") return aboutContent(still);
  return homeContent(still);
}

export function createPanel({ entries, sound }) {
  const slot = el("div", { class: "panel__slot", "data-clear": true });
  // Hidden copies of every entry: on phones the panel takes the height of the tallest one,
  // so the figure above it doesn't jump as entries change.
  const sizer = el(
    "div",
    { class: "panel__sizer", "aria-hidden": "true" },
    entries.slice(0, -1).map((entry) => el("div", {}, content(entry, { still: true }))),
  );
  const element = el("section", { class: "panel intro", "aria-live": "polite", vars: { "--d": "0.7s" } }, [sizer, slot]);

  const resize = () => {
    if (!isPhone()) {
      element.style.height = "";
      return;
    }
    const tallest = Math.max(0, ...Array.from(sizer.children, (child) => child.offsetHeight));
    element.style.height = `${tallest}px`;
  };
  const observer = new ResizeObserver(resize);
  for (const child of sizer.children) observer.observe(child);
  window.addEventListener("resize", resize);

  let currentId = null;
  let timer = 0;

  function show(entry) {
    if (entry.id === currentId) return;
    const first = currentId === null;
    currentId = entry.id;
    window.clearTimeout(timer);
    const enter = () => {
      slot.replaceChildren(el("div", { class: first ? "panel__content" : "panel__content panel__content--in" }, content(entry, { sound })));
    };
    if (first || reducedMotion()) {
      enter();
      return;
    }
    slot.firstElementChild?.classList.add("panel__content--out");
    timer = window.setTimeout(enter, EXIT_MS);
  }

  return { element, show, resize };
}
