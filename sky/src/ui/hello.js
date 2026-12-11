// The hello screen: what sits on the ground once the sky has lifted.
// Left: the chat. Centre: a ball in the grass and the sign-off. Right: who's behind the site.
import { chat as chatWords, people, site } from "../content.js";
import { createBall } from "./ball.js";
import { createChat } from "./chat.js";
import { canSend, privacyHref } from "./chat-post.js";
import { el, hoverPointer, reducedMotion } from "./dom.js";

// Two glass looks of the say-hello box exist until Matthew picks one.
// Add ?hello=b to the address to see the second.
export function helloLook() {
  return new URLSearchParams(window.location.search).get("hello") === "b" ? "b" : "a";
}

// Look B: a soft light inside the card follows the pointer.
function bindSheen(card) {
  if (!hoverPointer() || reducedMotion()) return;
  card.addEventListener(
    "pointermove",
    (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--sheen-x", `${(event.clientX - rect.left).toFixed(1)}px`);
      card.style.setProperty("--sheen-y", `${(event.clientY - rect.top).toFixed(1)}px`);
      card.dataset.lit = "true";
    },
    { passive: true },
  );
  card.addEventListener("pointerleave", () => {
    card.dataset.lit = "false";
  });
}

function personCard(person, sound, delay) {
  const picture = person.photo
    ? el("img", { class: "person__photo", src: person.photo, alt: "", width: 48, height: 48, loading: "lazy", decoding: "async" })
    : el("span", { class: "person__photo person__photo--initials", "aria-hidden": "true", text: person.initials });
  const words = el("span", { class: "person__words" }, [
    el("span", { class: "person__name", text: person.name }),
    el("span", { class: "person__role" }, [
      person.role,
      person.href && [" · ", el("span", { class: "person__link", text: person.linkLabel }), " ↗"],
    ]),
  ]);
  const props = { class: "glass-strong person hello__item", vars: { "--d": `${delay}s` } };
  if (!person.href) return el("div", props, [picture, words]);
  const card = el(
    "a",
    { ...props, href: person.href, target: "_blank", rel: "noreferrer", onPointerenter: () => sound.tickAt(card) },
    [picture, words],
  );
  return card;
}

export function createHello({ sound }) {
  const chat = createChat({ sound });
  const ball = createBall({ sound });
  const emailLink = el(
    "a",
    { class: "hello__email", href: `mailto:${site.email}`, onPointerenter: () => sound.tickAt(emailLink) },
    site.email,
  );
  // The box only collects a name and an email where it can send, so that is where the link shows.
  const privacy = canSend() && el("a", { class: "hello__privacy", href: privacyHref(), text: chatWords.send.privacy });

  const look = helloLook();
  const card = el("div", { class: "glass-strong hello__card", "data-own-scroll": "always" }, chat.element);
  if (look === "b") bindSheen(card);

  const element = el("div", { class: "hello" }, [
    el("div", { class: "hello__chat hello__item", "data-look": look, vars: { "--d": "0.75s" } }, [
      el("p", { class: "hello__lead" }, [
        el("span", { class: "hello__lead-strong", text: "Say hello." }),
        " Ask anything, or write to ",
        emailLink,
      ]),
      card,
      privacy,
    ]),
    el("div", { class: "hello__sign hello__item", vars: { "--d": "1s" } }, [
      ball.element,
      el("span", { class: "hello__name", text: site.name }),
      el("span", { class: "hello__legal", text: `© ${site.year} ${site.owner}` }),
    ]),
    el(
      "div",
      { class: "hello__people" },
      people.map((person, index) => personCard(person, sound, 0.9 + index * 0.1)),
    ),
  ]);

  return { element };
}
