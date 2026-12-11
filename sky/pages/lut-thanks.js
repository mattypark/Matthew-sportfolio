// /lut/thanks: Stripe's Payment Link lands here with ?session_id=…. The download is gated on the
// server by api/lut-download.js, which checks the session with Stripe before handing over the
// file. There is no follow-up email, so the page says so plainly.
import { action, foot, heading, kicker, lead, link, mail, sheet } from "../src/page/parts.js";
import { createPage } from "../src/page/shell.js";
import { el } from "../src/ui/dom.js";
import { contact, lotLabel, product } from "./shop-data.js";

const sessionId = new URLSearchParams(window.location.search).get("session_id") || "";
const page = createPage({ word: "Thank you", title: "Thank you" });

const download = sessionId
  ? action("Download the .cube", `/api/lut-download?session_id=${encodeURIComponent(sessionId)}`, { arrow: "↓" })
  : el("p", { class: "sheet__warn", role: "status" }, [
      "No receipt on this link. If you paid and landed here, email ",
      mail(contact.email),
      " and I will send the file straight over.",
    ]);

page.column.append(
  sheet(0, [
    kicker([lotLabel(product.lot), "Paid"]),
    heading("Thank you."),
    lead(`${product.name} is yours. Download it now and put it somewhere you will find it again. This is the only copy you get, and there is no email following it.`),
    download,
    el("p", { class: "sheet__note" }, [
      "Lost it, or the download failed? Email ",
      mail(contact.email),
      " with the receipt Stripe sent you and I will send it straight over.",
    ]),
    action("Back to the LUT", "/lut", { arrow: "←", quiet: true }),
  ]),
  foot(1, [link("Privacy", "/privacy")]),
);
