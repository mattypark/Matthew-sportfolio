// /lut: the LUT, its before and after, and the button that buys it. The Stripe link returns to
// /lut/thanks, which hands over the file.
import { action, facts, foot, heading, kicker, lead, link, mail, rows, sheet } from "../src/page/parts.js";
import { createPage } from "../src/page/shell.js";
import { el } from "../src/ui/dom.js";
import { createCompare } from "./compare.js";
import { contact, conversions, faq, install, lotLabel, product } from "./shop-data.js";

// The grade's palette, sampled from public/lut/after-01.jpg: the crushed shadow, the room's
// brown, the warm wall, the lamp's cream, and a little of the sweater's red and the lamp's teal.
const GRADE = ["#08080e", "#3b2f2b", "#604c3c", "#a49476", "#832619", "#5a898a"];

const profile = product.builtFor.join(" · ");
const price = `$${product.price}`;

// Until there is a Stripe link the page says so instead of offering a button that goes nowhere.
const buy = (quiet = false) =>
  product.stripeUrl
    ? action("Buy the LUT", product.stripeUrl, { arrow: "+", quiet })
    : el("span", { class: "sheet__note", text: "Not on sale yet" });

const page = createPage({ word: "LUT", title: "Cinematic LUT", wide: true });
const shot = conversions[0];

page.column.append(
  sheet(0, [
    kicker([lotLabel(product.lot), `${profile} → ${product.colorSpace}`, product.format, product.size]),
    heading(product.name),
    lead(product.tagline),
    el(
      "div",
      { class: "grade", role: "img", "aria-label": "The colours of the grade" },
      GRADE.map((colour) => el("span", { class: "grade__dot", vars: { "--c": colour } })),
    ),
    el("div", { class: "sheet__buy" }, [el("span", { class: "sheet__price", text: price }), buy()]),
  ]),
  shot && sheet(1, createCompare(shot).element, { label: "Before and after" }),
  sheet(2, [heading("Install"), rows(install.map((row) => [row.app, row.steps]))]),
  sheet(3, [
    heading("Questions"),
    rows(faq.map((row) => [row.q, row.a])),
    el("p", { class: "sheet__note" }, ["Something wrong? ", mail(contact.email)]),
  ]),
  sheet(4, [
    facts([
      ["Built for", profile],
      ["Format", `${product.format} · ${product.size}`],
      ["Colour space", product.colorSpace],
      ["Price", `${price} ${product.currency}`],
    ]),
    el("div", { class: "sheet__buy" }, buy(true)),
  ]),
  foot(5, [link("Privacy", "/privacy")]),
);
