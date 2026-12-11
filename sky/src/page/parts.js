// The pieces a page's glass cards are made of.
import { site } from "../content.js";
import { el } from "../ui/dom.js";

const STAGGER = 0.08;
const FIRST_DELAY = 0.3;

// A glass card. `order` staggers its arrival: 0 for the first card on the page.
export function sheet(order, children, { tag = "section", label } = {}) {
  return el(
    tag,
    { class: "sheet intro-glass", "aria-label": label, vars: { "--d": `${(FIRST_DELAY + STAGGER * order).toFixed(2)}s` } },
    children,
  );
}

// A small line above a heading: "Lot no. 001 · .cube".
export const kicker = (parts) => el("p", { class: "sheet__kicker", text: parts.filter(Boolean).join(" · ") });

export const heading = (text, level = 2) => el(`h${level}`, { class: "sheet__title", text });

export const lead = (text) => el("p", { class: "sheet__lead", text });

// A named paragraph: the name small above it.
export const passage = (name, body) =>
  el("div", { class: "sheet__passage" }, [el("h2", { class: "sheet__label", text: name }), el("p", { class: "sheet__text" }, body)]);

// Pairs set as rows with a hairline between them: [[term, words], …].
export const rows = (pairs) =>
  el(
    "dl",
    { class: "sheet__rows" },
    pairs.map(([term, words]) => el("div", { class: "sheet__row" }, [el("dt", { text: term }), el("dd", { text: words })])),
  );

// Short facts side by side: [[term, value], …].
export const facts = (pairs) =>
  el(
    "dl",
    { class: "sheet__facts" },
    pairs.map(([term, value]) => el("div", {}, [el("dt", { text: term }), el("dd", { text: value })])),
  );

// The one thing the page most wants pressed. `arrow` is the mark in its chip: → ↗ ↓.
export function action(text, href, { arrow = "→", newTab = false, quiet = false } = {}) {
  return el(
    "a",
    { class: quiet ? "page-button page-button--quiet" : "page-button", href, target: newTab ? "_blank" : null, rel: newTab ? "noopener noreferrer" : null },
    [el("span", { text }), el("span", { class: "page-button__chip", "aria-hidden": "true", text: arrow })],
  );
}

export const link = (text, href) => el("a", { class: "sheet__link", href, text });

export const mail = (address) => link(address, `mailto:${address}`);

// The line at the foot of every page.
export function foot(order, extra = []) {
  return el("p", { class: "page__foot intro", vars: { "--d": `${(FIRST_DELAY + STAGGER * order).toFixed(2)}s` } }, [
    `© ${site.year} ${site.owner}`,
    ...extra.flatMap((item) => [" · ", item]),
  ]);
}
