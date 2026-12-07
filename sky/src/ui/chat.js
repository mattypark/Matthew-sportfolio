// The say-hello box. It answers from the question list in content.js; anything it can't
// match gets a "send it to me" reply with an email button.
import { chat, site } from "../content.js";
import { createFigure } from "../figure/logo.js";
import { el } from "./dom.js";
import { sendIcon } from "./icons.js";

const THINKING_MS = 1400;
const WORD_MS = 34;

function findAnswer(question) {
  const asked = question.toLowerCase();
  const exact = chat.questions.find((item) => item.question.toLowerCase() === asked);
  if (exact) return { answer: exact.answer, handoff: false };
  let best = { score: 0, answer: chat.fallback };
  for (const item of chat.questions) {
    const score = item.keywords.reduce((total, keyword) => total + (asked.includes(keyword) ? 1 : 0), 0);
    if (score > best.score) best = { score, answer: item.answer };
  }
  return { answer: best.answer, handoff: best.score === 0 };
}

function mailto(question) {
  const subject = encodeURIComponent(`Hello ${site.name}`);
  const body = encodeURIComponent(question ? `${question}\n\n` : `Hi ${site.name.split(" ")[0]},\n\n`);
  return `mailto:${site.email}?subject=${subject}&body=${body}`;
}

function avatar(playing) {
  const figure = createFigure({ playing, step: 40 });
  return { figure, element: el("div", { class: "chat__avatar" }, figure.element) };
}

export function createChat({ sound }) {
  const asked = [];
  let busy = false;
  let timers = [];

  const body = el("div", { class: "chat__body no-scrollbar" });
  const input = el("input", {
    id: "ask",
    class: "chat__input",
    placeholder: chat.placeholder,
    autocomplete: "off",
    onInput: () => syncSend(),
  });
  const send = el(
    "button",
    {
      type: "submit",
      class: "chat__send",
      "aria-label": "Send",
      disabled: true,
      onPointerenter: () => {
        if (!send.disabled) sound.tickAt(send);
      },
    },
    sendIcon(),
  );
  const form = el(
    "form",
    {
      class: "chat__form",
      onSubmit: (event) => {
        event.preventDefault();
        ask(input.value);
      },
    },
    [el("label", { class: "sr-only", for: "ask", text: chat.placeholder }), input, send],
  );
  const element = el("div", { class: "chat" }, [body, form]);

  function syncSend() {
    send.disabled = !input.value.trim() || busy;
  }

  function suggestions() {
    const open = chat.questions.filter((item) => !asked.includes(item.question)).slice(0, 2);
    if (busy || !open.length) return null;
    return el(
      "div",
      { class: "chat__suggestions" },
      open.map((item) => {
        const chip = el("button", {
          type: "button",
          class: "chat__chip",
          text: item.question,
          onClick: () => ask(item.question),
          onPointerenter: () => sound.tickAt(chip),
        });
        return chip;
      }),
    );
  }

  function renderGreeting() {
    body.replaceChildren(
      el("div", { class: "chat__row" }, [avatar(false).element, el("p", { class: "chat__text", text: chat.greeting })]),
      suggestions() ?? "",
    );
  }

  function ask(raw) {
    const question = raw.trim();
    if (!question || busy) return;
    busy = true;
    asked.push(question);
    input.value = "";
    syncSend();
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];

    const { answer, handoff } = findAnswer(question);
    const words = answer.split(" ");
    const face = avatar(true);
    const reply = el("div", { class: "chat__reply", "aria-live": "polite" }, el("p", { class: "chat__text shimmer", text: chat.thinking }));
    body.replaceChildren(
      el("div", { class: "chat__exchange" }, [
        el("div", { class: "chat__bubble", text: question }),
        el("div", { class: "chat__row" }, [face.element, reply]),
      ]),
    );
    body.scrollTo({ top: 0 });

    // Think for a moment, then let the answer arrive a word at a time.
    timers.push(
      window.setTimeout(() => {
        face.figure.stop();
        const line = el("p", { class: "chat__text" });
        reply.replaceChildren(line);
        words.forEach((word, index) => {
          timers.push(
            window.setTimeout(() => {
              line.append(el("span", { class: "chat__word", text: `${word} ` }));
              if (index === words.length - 1) settle(handoff ? question : undefined);
            }, WORD_MS * (index + 1)),
          );
        });
      }, THINKING_MS),
    );

    function settle(handoffQuestion) {
      busy = false;
      syncSend();
      const link = el(
        "a",
        { class: "glass chat__mail", href: mailto(handoffQuestion), onPointerenter: () => sound.tickAt(link) },
        [handoffQuestion ? "Email me your question" : "Write to me", el("span", { "aria-hidden": "true", text: "→" })],
      );
      reply.append(link);
      const more = suggestions();
      if (more) body.append(more);
    }
  }

  renderGreeting();
  return { element };
}
