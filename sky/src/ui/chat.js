// The say-hello box. It answers from the question list in content.js, and it takes a message
// for Matthew (chat-compose.js). Anything it can't answer is handed to email.
// Version A adds one "Send me a message" option; version B opens on a small menu.
import { chat } from "../content.js";
import { createFigure } from "../figure/logo.js";
import { createCompose } from "./chat-compose.js";
import { callHref, canSend, mailtoFor } from "./chat-post.js";
import { el } from "./dom.js";
import { sendIcon } from "./icons.js";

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

export function createChat({ sound, variant = "a", sendLook = "a" }) {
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
  const element = el("div", { class: "chat", "data-variant": variant }, [body, form, error]);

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

  const chip = (text, onClick, kind = "chip", data = {}) => {
    const node = el("button", { type: "button", class: `chat__${kind}`, text, onClick, onPointerenter: () => sound.tickAt(node), ...data });
    return node;
  };

  const openQuestions = () =>
    chat.questions
      .filter((item) => !asked.includes(item.question))
      .slice(0, 2)
      .map((item) => chip(item.question, () => ask(item.question)));

  // What to offer once something has finished. `question` is one the box could not answer.
  function followUps({ question } = {}) {
    if (busy) return null;
    const sendChip =
      question && canSend()
        ? chip(chat.send.here, () => compose.start({ message: question }), "action")
        : variant === "a" && chip(chat.send.chip, () => compose.start(), "action");
    const options = [sendChip, ...openQuestions(), variant === "b" && chip(chat.send.back, () => home({ focus: true }))].filter(Boolean);
    return options.length ? el("div", { class: "chat__suggestions" }, options) : null;
  }

  // Version B's first screen: four things the box can do.
  function menu() {
    const options = [
      chip(chat.menu.message, () => compose.start(), "option chat__option--main", { "data-option": "message" }),
      chip(chat.menu.call, call, "option", { "data-option": "call" }),
      canSend() && chip(chat.menu.news, () => compose.startNews(), "option", { "data-option": "news" }),
      chip(chat.menu.ask, askAway, "option", { "data-option": "ask" }),
    ];
    return el("div", { class: "chat__menu" }, options);
  }

  function home({ focus = false } = {}) {
    stopTimers();
    busy = false;
    setField();
    if (variant === "b") show([line(chat.menu.greeting).row, menu()]);
    else show([line(chat.greeting).row, followUps()]);
    if (!focus) return;
    if (variant === "b") body.querySelector(".chat__option").focus({ preventScroll: true });
    else focusField();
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
    sendLook,
    show,
    line,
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
  const compose = createCompose({ host, variant });

  home();
  return { element };
}
