// The whole site as plain headings and paragraphs, for screen readers and search engines.
// It is visually hidden; the canvas and the panels show the same words one entry at a time.
import { chat, entries, people, site, strengths } from "../content.js";
import { el } from "./dom.js";

function workArticle(work) {
  return el("article", {}, [
    el("h3", { text: work.name }),
    el("p", { text: work.kind }),
    el("p", { text: work.description }),
    work.stats.length > 0 &&
      el(
        "ul",
        {},
        work.stats.map((stat) => el("li", { text: `${stat.value} ${stat.label}` })),
      ),
    work.href && el("p", {}, el("a", { href: work.href, tabindex: "-1", text: `Visit ${work.name}` })),
  ]);
}

export function renderReadableCopy(root) {
  const groups = [];
  for (const entry of entries) {
    if (!entry.work) continue;
    if (entry.group) groups.push({ title: entry.group, works: [] });
    groups.at(-1)?.works.push(entry.work);
  }

  root.replaceChildren(
    el("h1", { text: site.name }),
    el("p", { text: site.tagline }),
    el("p", { text: site.summary }),
    el("p", { text: `Right now: ${site.status}` }),
    ...groups.map((group) => el("section", {}, [el("h2", { text: group.title }), group.works.map(workArticle)])),
    el("section", {}, [
      el("h2", { text: "About" }),
      el("p", { text: site.about.headline }),
      el("p", { text: site.about.body }),
      el(
        "ul",
        {},
        strengths.map((item) => el("li", { text: `${item.title}: ${item.body}` })),
      ),
      el(
        "ul",
        {},
        people.map((person) => el("li", { text: `${person.name}, ${person.role}` })),
      ),
    ]),
    el("section", {}, [
      el("h2", { text: "Questions" }),
      chat.questions.map((item) => el("div", {}, [el("h3", { text: item.question }), el("p", { text: item.answer })])),
    ]),
    el("section", {}, [
      el("h2", { text: "Say hello" }),
      el("p", {}, ["Write to ", el("a", { href: `mailto:${site.email}`, tabindex: "-1", text: site.email }), "."]),
    ]),
    el("footer", {}, el("p", { text: `© ${site.year} ${site.owner}` })),
  );
}
