// Top bar: logo (back to start), sound switch, and the say-hello button.
import { site } from "../content.js";
import { createFigure } from "../figure/logo.js";
import { el } from "./dom.js";
import { speakerIcons } from "./icons.js";

const SWAP_MS = 150;
const BUTTON_PADDING = 30;

function soundToggle(sound) {
  const icons = el("span", { class: "icon-swap", "data-state": sound.enabled ? "a" : "b", "aria-hidden": "true" }, speakerIcons());
  const button = el(
    "button",
    {
      type: "button",
      class: "glass round-button intro-glass",
      "data-clear": true,
      vars: { "--d": "0.38s" },
      onPointerenter: () => sound.tickAt(button),
      onClick: () => {
        const turningOn = !sound.enabled;
        sound.setEnabled(turningOn);
        if (turningOn) sound.tickAt(button);
      },
    },
    icons,
  );
  const sync = (enabled) => {
    icons.dataset.state = enabled ? "a" : "b";
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute("aria-label", enabled ? "Mute sounds" : "Turn sounds on");
  };
  sync(sound.enabled);
  sound.subscribe(sync);
  return button;
}

// A pill whose label can change: the old words lift out, the new ones settle in, the pill resizes.
function swapButton({ label, onClick, onHover }) {
  const text = el("span", { class: "text-swap", text: label });
  const measure = el("span", { class: "text-swap__measure", "aria-hidden": "true", text: label });
  const button = el(
    "button",
    {
      type: "button",
      class: "glass pill-button intro-glass",
      "data-clear": true,
      "aria-label": label,
      vars: { "--d": "0.44s" },
      onClick,
      onPointerenter: () => onHover(button),
    },
    [text, measure],
  );
  const wrap = el("span", { class: "resize" }, button);
  new ResizeObserver(() => {
    wrap.style.width = `${measure.offsetWidth + BUTTON_PADDING}px`;
  }).observe(measure);

  let timer = 0;
  return {
    element: wrap,
    setLabel(next) {
      if (next === measure.textContent) return;
      measure.textContent = next;
      button.setAttribute("aria-label", next);
      window.clearTimeout(timer);
      text.classList.add("is-exit");
      timer = window.setTimeout(() => {
        text.textContent = next;
        text.classList.remove("is-exit");
        text.classList.add("is-enter-start");
        void text.offsetHeight;
        text.classList.remove("is-enter-start");
      }, SWAP_MS);
    },
  };
}

export function createHeader({ store, sound }) {
  const figure = createFigure({ step: 40, label: `${site.name} paper plane` });
  const logo = el(
    "button",
    {
      type: "button",
      class: "logo intro",
      "data-clear": true,
      "aria-label": `${site.name}, back to the start`,
      vars: { "--d": "0.3s" },
      onClick: () => store.go(0),
      onPointerenter: () => {
        figure.play();
        const rect = logo.getBoundingClientRect();
        sound.startFlutter(((rect.left + 17) / window.innerWidth) * 2 - 1);
      },
      onPointerleave: () => {
        figure.stop();
        sound.stopFlutter();
      },
    },
    [el("span", { class: "logo__mark" }, figure.element), el("span", { text: site.name })],
  );

  const cta = swapButton({
    label: "Say hello",
    onClick: () => store.go(store.index === store.last ? store.last - 1 : store.last),
    onHover: (button) => sound.tickAt(button),
  });

  const element = el("header", { class: "header" }, [
    logo,
    el("div", { class: "header__actions" }, [soundToggle(sound), cta.element]),
  ]);

  return {
    element,
    setHello(hello) {
      cta.setLabel(hello ? "Back to the sky" : "Say hello");
    },
  };
}
