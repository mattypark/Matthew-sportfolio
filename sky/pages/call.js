// /call: one call, booked on cal.com.
import { action, facts, foot, heading, kicker, lead, link, mail, sheet } from "../src/page/parts.js";
import { createPage } from "../src/page/shell.js";
import { el } from "../src/ui/dom.js";
import { consulting, contact, lotLabel } from "./shop-data.js";

const page = createPage({ word: "The Call", title: "Personal Consulting Call" });

page.column.append(
  sheet(0, [
    kicker([lotLabel(consulting.lot), consulting.duration, "One to one"]),
    heading("Personal Consulting Call"),
    lead(consulting.tagline),
    el("div", { class: "sheet__buy" }, [
      el("span", { class: "sheet__price", text: `$${consulting.price}` }),
      action("Book a call", consulting.bookingUrl, { arrow: "↗", newTab: true }),
    ]),
    facts([
      ["Length", consulting.duration],
      ["Format", "Video call"],
      ["Booking", "cal.com"],
      ["Price", `$${consulting.price} ${consulting.currency}`],
    ]),
    el("p", { class: "sheet__note" }, ["Questions first? ", mail(contact.email)]),
  ]),
  foot(1, [link("Privacy", "/privacy")]),
);
