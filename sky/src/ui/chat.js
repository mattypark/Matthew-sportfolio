// The say-hello box. It opens on a short menu: send Matthew a message, book a call, or ask a
// question. Questions are answered from the list in content.js; anything it can't answer is
// handed on. The guided steps of a message live in chat-compose.js.
import { chat } from "../content.js";
import { createFigure } from "../figure/logo.js";
import { createCompose } from "./chat-compose.js";
import { callHref, canSend, mailtoFor } from "./chat-post.js";
import { el } from "./dom.js";
import { menuIcon, sendIcon } from "./icons.js";

const THINKING_MS = 1400;
const WORD_MS = 34;
const AREA_MAX_HEIGHT = 96;
const ASK_FIELD = { placeholder: chat.placeholder, type: "text", autocomplete: "off", inputMode: "text", maxLength: 400 };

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

export function createChat({ sound }) {
  const asked = [];
  let busy = false;
  let timers = [];
  let field = ASK_FIELD;
  let onSubmit = ask;

  const body = el("div", { class: "chat__body no-scrollbar", "aria-live": "polite" });
  const label = el("label", { class: "sr-only", for: "ask", text: chat.placeholder });
  const input = el("input", { id: "ask", class: "chat__input", "aria-describedby": "ask-error", onInput: () => syncSend() });
  const area = el("textarea", {
    id: "ask-long",
    class: "chat__input chat__input--area",
    rows: 1,
    hidden: true,
    "aria-describedby": "ask-error",
    onInput: () => {
      growArea();
      syncSend();
    },
    // Enter sends; Shift+Enter starts a new line.
    onKeydown: (event) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
      event.preventDefault();
      form.requestSubmit();
    },
  });
  // Hidden from people, so anything typed here came from a script. Sent along as `website`.
  const trap = el("input", { class: "chat__trap", type: "text", name: "website", tabindex: -1, autocomplete: "off", "aria-hidden": "true" });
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
      novalidate: true,
      onSubmit: (event) => {
        event.preventDefault();
        if (busy || !control().value.trim()) return;
        onSubmit(control().value);
      },
    },
    [label, input, area, trap, send],
  );
  const error = el("p", { id: "ask-error", class: "chat__error", role: "alert", hidden: true });
  const element = el("div", { class: "chat" }, [body, form, error]);

  const control = () => (field.multiline ? area : input);

  function syncSend() {
    send.disabled = !control().value.trim() || busy;
    if (!error.hidden) clearError();
  }

  function growArea() {
    area.style.height = "auto";
    area.style.height = `${Math.min(area.scrollHeight, AREA_MAX_HEIGHT)}px`;
  }

  function clearError() {
    error.hidden = true;
    error.textContent = "";
    control().removeAttribute("aria-invalid");
  }

  function showError(text) {
    error.textContent = text;
    error.hidden = false;
    control().setAttribute("aria-invalid", "true");
    control().focus({ preventScroll: true });
  }

  // What the text field is collecting right now. With no arguments it goes back to questions.
  function setField(next = {}, submit = ask) {
    clearError();
    field = { ...ASK_FIELD, ...next };
    onSubmit = submit;
    input.hidden = Boolean(field.multiline);
    area.hidden = !field.multiline;
    form.hidden = Boolean(field.hidden);
    form.classList.toggle("chat__form--area", Boolean(field.multiline));
    const active = control();
    active.value = field.value ?? "";
    active.placeholder = field.placeholder;
    active.maxLength = field.maxLength;
    label.textContent = field.placeholder;
    label.htmlFor = active.id;
    if (!field.multiline) {
      input.type = field.type;
      input.autocomplete = field.autocomplete;
      input.inputMode = field.inputMode;
    }
    growArea();
    syncSend();
  }

  const focusField = () => control().focus({ preventScroll: true });

  function show(nodes) {
    body.replaceChildren(...[nodes].flat(Infinity).filter(Boolean));
    body.scrollTo({ top: 0 });
  }

  // One line from Matthew: the paper plane, then the words.
  function line(text, { playing = false, shimmer = false, alert = false, sent = false, extra = null } = {}) {
    const figure = createFigure({ playing, step: 40 });
    const words = el("p", { class: shimmer ? "chat__text shimmer" : "chat__text", role: alert ? "alert" : null, text });
    const row = el("div", { class: "chat__row" }, [
      el("div", { class: sent ? "chat__avatar chat__avatar--sent" : "chat__avatar" }, figure.element),
      el("div", { class: "chat__reply" }, [words, extra]),
    ]);
    return { row, figure, words };
  }

  const chip = (text, onClick, kind = "chip") => {
    const node = el("button", { type: "button", class: `chat__${kind}`, text, onClick, onPointerenter: () => sound.tickAt(node) });
    return node;
  };

  // A short list to pick from: the menu the box opens on ("menu", three tiles with an icon each)
  // and the topics of a message ("topics", pills). Each item is { text, onClick } with an
  // optional `icon`, `arrow` and `name`.
  function list(items, kind = "menu") {
    return el(
      "div",
      { class: `chat__list chat__list--${kind}` },
      items.filter(Boolean).map((item) => {
        const row = el(
          "button",
          {
            type: "button",
            class: "chat__pick",
            "data-arrow": item.arrow ?? "→",
            "data-pick": item.name,
            onClick: item.onClick,
            onPointerenter: () => sound.tickAt(row),
          },
          [
            item.icon && el("span", { class: "chat__pick-icon", "aria-hidden": "true" }, menuIcon(item.icon)),
            el("span", { class: "chat__pick-text", text: item.text }),
          ],
        );
        return row;
      }),
    );
  }

  const openQuestions = () =>
    chat.questions
      .filter((item) => !asked.includes(item.question))
      .slice(0, 2)
      .map((item) => chip(item.question, () => ask(item.question)));

  // What to offer once something has finished. `question` is one the box could not answer.
  function followUps({ question } = {}) {
    if (busy) return null;
    const here = question && canSend() && chip(chat.send.here, () => compose.start({ message: question }), "action");
    return el("div", { class: "chat__suggestions" }, [here, ...openQuestions(), chip(chat.send.back, () => home({ focus: true }))].filter(Boolean));
  }

  const menu = () =>
    list([
      { name: "message", icon: "message", text: chat.menu.message, onClick: () => compose.start() },
      { name: "call", icon: "call", text: chat.menu.call, onClick: call },
      { name: "ask", icon: "ask", text: chat.menu.ask, onClick: askAway },
    ]);

  function home({ focus = false } = {}) {
    stopTimers();
    busy = false;
    setField();
    show([line(chat.greeting).row, menu()]);
    if (focus) body.querySelector(".chat__pick").focus({ preventScroll: true });
  }

  function call() {
    const link = el(
      "a",
      { class: "glass chat__mail", href: callHref(), target: "_blank", rel: "noreferrer", onPointerenter: () => sound.tickAt(link) },
      [chat.call.button, el("span", { "aria-hidden": "true", text: "↗" })],
    );
    show([line(chat.call.prompt, { extra: link }).row, el("div", { class: "chat__suggestions" }, chip(chat.send.back, () => home({ focus: true })))]);
    link.focus({ preventScroll: true });
  }

  function askAway() {
    show([line(chat.ask.prompt).row, followUps()]);
    focusField();
  }

  function stopTimers() {
    timers.forEach((timer) => window.clearTimeout(timer));
    timers = [];
  }

  function ask(raw) {
    const question = raw.trim();
    if (!question || busy) return;
    busy = true;
    asked.push(question);
    input.value = "";
    syncSend();
    stopTimers();

    const { answer, handoff } = findAnswer(question);
    const words = answer.split(" ");
    const thinking = line(chat.thinking, { playing: true, shimmer: true });
    const reply = thinking.row.querySelector(".chat__reply");
    show(el("div", { class: "chat__exchange" }, [el("div", { class: "chat__bubble", text: question }), thinking.row]));

    // Think for a moment, then let the answer arrive a word at a time.
    timers.push(
      window.setTimeout(() => {
        thinking.figure.stop();
        const text = el("p", { class: "chat__text" });
        reply.replaceChildren(text);
        words.forEach((word, index) => {
          timers.push(
            window.setTimeout(() => {
              text.append(el("span", { class: "chat__word", text: `${word} ` }));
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
        { class: "glass chat__mail", href: mailtoFor({ message: handoffQuestion }), onPointerenter: () => sound.tickAt(link) },
        [handoffQuestion ? "Email me your question" : "Write to me", el("span", { "aria-hidden": "true", text: "→" })],
      );
      reply.append(link);
      const more = followUps({ question: handoffQuestion });
      if (more) body.append(more);
    }
  }

  const host = {
    sound,
    show,
    line,
    list,
    prompt: (text) => line(text).row,
    setField,
    focusField,
    showError,
    followUps,
    home,
    trap: () => trap.value,
    setBusy: (value) => {
      busy = value;
      syncSend();
    },
  };
  const compose = createCompose({ host });

  home();
  return { element };
}
