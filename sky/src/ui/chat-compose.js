// The guided exchanges in the say-hello box: a message for Matthew, and in version B the
// newsletter sign-up. Each step asks one thing in the same box and keeps what was typed.
// A asks message → name → email. B asks the topic first and shows the note before it goes.
import { chat } from "../content.js";
import { MAX_MESSAGE, MAX_NAME, MIN_SEND_MS, canSend, fieldError, mailtoFor, postMessage, postSubscribe } from "./chat-post.js";
import { MIN_SENDING_MS, createSending } from "./chat-sending.js";
import { el } from "./dom.js";

const STEPS = { a: ["message", "name", "email"], b: ["topic", "message", "name", "email", "review"] };
// With nowhere to post, the visitor's own email app carries the name and address.
const HANDOFF_STEPS = { a: ["message"], b: ["topic", "message"] };
const FIELDS = {
  message: { multiline: true, maxLength: MAX_MESSAGE + 200 },
  name: { type: "text", autocomplete: "name", maxLength: MAX_NAME + 20 },
  email: { type: "email", autocomplete: "email", inputMode: "email", maxLength: 254 },
};

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function createCompose({ host, variant }) {
  const words = chat.send;
  let draft = {};
  let steps = [];
  let at = 0;
  let startedAt = 0;
  // Bumped whenever the visitor starts over or leaves, so a late reply from the server is ignored.
  let run = 0;

  const button = (text, onClick, kind = "chip") => {
    const node = el("button", {
      type: "button",
      class: `chat__${kind}`,
      text,
      onClick,
      onPointerenter: () => host.sound.tickAt(node),
    });
    return node;
  };

  const bubble = (text) => el("div", { class: "chat__bubble chat__bubble--clamp", text });

  const exits = () =>
    el("div", { class: "chat__suggestions" }, [
      variant === "b" && at > 0 && button(words.back, () => go(at - 1)),
      button(words.cancel, leave),
    ]);

  const progress = () =>
    el(
      "div",
      { class: "chat__steps", role: "img", "aria-label": `Step ${at + 1} of ${steps.length}` },
      steps.map((_, index) => el("span", { class: "chat__step", "data-state": index < at ? "done" : index === at ? "now" : "todo" })),
    );

  // The note as it will reach him: topic, message, who it is from.
  const letter = () =>
    el("div", { class: "chat__letter" }, [
      el("div", { class: "chat__letter-head" }, [
        el("span", { class: "chat__letter-to", text: words.review.to }),
        draft.topic && el("span", { class: "chat__letter-topic", text: draft.topic }),
      ]),
      el("p", { class: "chat__letter-text", text: draft.message }),
      draft.name && el("span", { class: "chat__letter-from", text: `${draft.name} · ${draft.email}` }),
    ]);

  function leave() {
    run += 1;
    host.home({ focus: true });
  }

  function start(prefill = {}) {
    run += 1;
    draft = { topic: "", message: "", name: "", email: "", ...prefill };
    steps = (canSend() ? STEPS : HANDOFF_STEPS)[variant];
    startedAt = Date.now();
    go(0);
  }

  function go(index) {
    at = index;
    const step = steps[at];
    if (step === "review") {
      review();
      return;
    }
    const previous = at > 0 ? draft[steps[at - 1]] : "";
    const topics =
      step === "topic" &&
      el(
        "div",
        { class: "chat__menu" },
        words.topics.map((topic) => button(topic, () => choose(topic), "option")),
      );
    host.show([
      variant === "b" && progress(),
      previous && bubble(previous),
      host.prompt(words.steps[step].prompt),
      topics,
      exits(),
    ]);
    if (step === "topic") {
      host.setField({ hidden: true });
      topics.querySelector("button").focus({ preventScroll: true });
      return;
    }
    host.setField({ ...FIELDS[step], placeholder: words.steps[step].placeholder, value: draft[step] }, (value) => submit(step, value));
    host.focusField();
  }

  function choose(topic) {
    draft.topic = topic;
    go(at + 1);
  }

  function submit(step, raw) {
    const value = raw.trim();
    const error = fieldError(step, value);
    if (error) {
      host.showError(words.errors[error]);
      return;
    }
    draft[step] = value;
    if (at < steps.length - 1) go(at + 1);
    else if (canSend()) send();
    else handoff();
  }

  function review() {
    const sendButton = button(words.review.send, send, "action");
    host.show([
      progress(),
      letter(),
      host.prompt(words.review.prompt),
      el("div", { class: "chat__suggestions" }, [
        sendButton,
        button(words.review.change, () => go(steps.indexOf("message"))),
        button(words.cancel, leave),
      ]),
    ]);
    host.setField({ hidden: true });
    sendButton.focus({ preventScroll: true });
  }

  // No API here: hand the finished message to the visitor's email app.
  function handoff() {
    const link = el(
      "a",
      { class: "glass chat__mail", href: mailtoFor(draft), onPointerenter: () => host.sound.tickAt(link) },
      [words.openEmail, el("span", { "aria-hidden": "true", text: "→" })],
    );
    host.show([
      bubble(draft.message),
      host.line(words.handoff, { extra: link }).row,
      el("div", { class: "chat__suggestions" }, button(words.done, leave)),
    ]);
    host.setField();
    link.focus({ preventScroll: true });
  }

  async function send() {
    run += 1;
    const mine = run;
    host.setBusy(true);
    host.setField({ hidden: true });
    const sending = createSending({ text: words.sending, look: host.sendLook });
    const shownAt = Date.now();
    host.show(sending.element);

    // A person takes longer than this to write three answers; a script does not.
    await wait(Math.max(0, MIN_SEND_MS - (Date.now() - startedAt)));
    const sent = await postMessage({ ...draft, website: host.trap(), elapsed: Date.now() - startedAt });
    await wait(Math.max(0, MIN_SENDING_MS - (Date.now() - shownAt)));
    if (mine !== run) return;
    if (!sent) {
      host.setBusy(false);
      failed();
      return;
    }
    await sending.finish();
    if (mine !== run) return;
    host.setBusy(false);
    host.sound.sparkle();
    const note = variant === "b" ? letter() : bubble(draft.message);
    if (variant === "b") note.classList.add("chat__letter--sent");
    host.show([note, host.line(words.sent(draft.email), { sent: variant === "b" }).row, host.followUps()]);
    host.setField();
    host.focusField();
  }

  function failed() {
    const retry = button(words.retry, send, "action");
    const link = el(
      "a",
      { class: "chat__chip", href: mailtoFor(draft), onPointerenter: () => host.sound.tickAt(link) },
      words.emailInstead,
    );
    host.show([
      bubble(draft.message),
      host.line(words.failed, { alert: true }).row,
      el("div", { class: "chat__suggestions" }, [
        retry,
        link,
        button(words.review.change, () => go(steps.indexOf("message"))),
        button(words.cancel, leave),
      ]),
    ]);
    retry.focus({ preventScroll: true });
  }

  // ---- Newsletter (version B, and only where there is an API) ------------------------

  function startNews(value = "") {
    run += 1;
    at = 0;
    host.show([host.prompt(chat.news.prompt), el("div", { class: "chat__suggestions" }, button(words.cancel, leave))]);
    host.setField({ ...FIELDS.email, placeholder: chat.news.placeholder, value }, subscribe);
    host.focusField();
  }

  async function subscribe(raw) {
    const email = raw.trim();
    if (fieldError("email", email)) {
      host.showError(words.errors.email);
      return;
    }
    run += 1;
    const mine = run;
    host.setBusy(true);
    host.setField({ hidden: true });
    const sending = createSending({ text: words.sending, look: host.sendLook });
    const shownAt = Date.now();
    host.show(sending.element);
    const joined = await postSubscribe({ email, website: host.trap() });
    await wait(Math.max(0, MIN_SENDING_MS - (Date.now() - shownAt)));
    if (mine !== run) return;
    if (!joined) {
      host.setBusy(false);
      startNews(email);
      host.showError(chat.news.failed);
      return;
    }
    await sending.finish();
    if (mine !== run) return;
    host.setBusy(false);
    host.sound.sparkle();
    host.show([bubble(email), host.prompt(chat.news.sent), host.followUps()]);
    host.setField();
    host.focusField();
  }

  return { start, startNews };
}
