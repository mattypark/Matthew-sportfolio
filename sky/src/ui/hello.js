// The hello screen: what sits on the ground once the sky has lifted.
// Left: the chat. Centre: a ball in the grass and the sign-off. Right: who's behind the site.
import { people, site } from "../content.js";
import { el } from "./dom.js";
import { createChat } from "./chat.js";

function personCard(person, sound, delay) {
  const picture = person.photo
    ? el("img", { class: "person__photo", src: person.photo, alt: person.name, width: 48, height: 48, loading: "lazy" })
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
  const emailLink = el(
    "a",
    { class: "hello__email", href: `mailto:${site.email}`, onPointerenter: () => sound.tickAt(emailLink) },
    site.email,
  );

  const ball = el("button", {
    type: "button",
    class: "ball",
    "aria-label": "Tennis ball",
    onPointerenter: () => {
      const rect = ball.getBoundingClientRect();
      sound.bounce(((rect.left + rect.width / 2) / window.innerWidth) * 2 - 1);
      // Restart the hop even if the last one is still playing.
      ball.classList.remove("ball--hop");
      void ball.offsetWidth;
      ball.classList.add("ball--hop");
    },
  });

  const element = el("div", { class: "hello" }, [
    el("div", { class: "hello__chat hello__item", vars: { "--d": "0.75s" } }, [
      el("p", { class: "hello__lead" }, [
        el("span", { class: "hello__lead-strong", text: "Say hello." }),
        " Ask anything, or write to ",
        emailLink,
      ]),
      el("div", { class: "glass-strong hello__card", "data-own-scroll": "always" }, chat.element),
    ]),
    el("div", { class: "hello__sign hello__item", vars: { "--d": "1s" } }, [
      ball,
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
