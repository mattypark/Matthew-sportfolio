// The index: a list bottom-left on desktop, a row of pills along the bottom on phones.
import { el, finePointer, reducedMotion } from "./dom.js";
import { entryIcon } from "./icons.js";

const FIRST_DELAY = 0.45;
const DELAY_STEP = 0.04;

export function createIndexNav({ entries, store, sound }) {
  const buttons = [];
  const list = el("ol", { class: "index__list", "data-own-scroll": "when-scrollable" });

  entries.forEach((entry, index) => {
    if (entry.group) {
      list.append(
        el("li", {
          class: "index__group intro",
          vars: { "--d": `${(FIRST_DELAY + DELAY_STEP * index).toFixed(2)}s` },
          text: entry.group,
        }),
      );
    }
    const isHello = index === store.last;
    const button = el(
      "button",
      {
        type: "button",
        class: "index__item",
        // Hovering moves there straight away; the hello screen waits for a click.
        onPointerenter: () => {
          if (!finePointer()) return;
          if (isHello) sound.tickAt(button);
          else store.go(index);
        },
        onFocus: () => {
          if (!isHello) store.go(index);
        },
        onClick: () => store.go(index),
      },
      [
        el("span", { class: "index__dot" }),
        entryIcon(entry),
        el("span", { class: "index__label", text: entry.label }),
        entry.meta && el("span", { class: "index__meta", text: entry.meta }),
      ],
    );
    buttons.push(button);
    list.append(
      el("li", { class: "index__row intro", vars: { "--d": `${(FIRST_DELAY + 0.02 + DELAY_STEP * index).toFixed(2)}s` } }, button),
    );
  });

  const element = el("nav", { class: "index", "aria-label": "Index", "data-clear": true }, list);

  function setActive(index) {
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    });
    // On phones the list scrolls sideways: keep the active pill centred.
    const active = buttons[index];
    if (active && list.scrollHeight > list.clientHeight) {
      active.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    }
    if (active && list.scrollWidth > list.clientWidth) {
      list.scrollTo({
        left: active.offsetLeft - (list.clientWidth - active.offsetWidth) / 2,
        behavior: reducedMotion() ? "instant" : "smooth",
      });
    }
  }

  setActive(store.index);
  return { element, setActive, activeButton: () => buttons[store.index] };
}
