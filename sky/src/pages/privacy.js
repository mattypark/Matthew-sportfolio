// The privacy page. Every line maps to something the full site does: the analytics on each page,
// the say-hello box on home (api/message.js, a Google Sheet), the LUT's Stripe link
// (api/stripe-webhook.js, Resend) and the cal.com booking link on /call.
// Change this page when any of those change.
import { site } from "../content.js";
import { foot, lead, mail, passage, sheet } from "../page/parts.js";
import { createPage } from "../page/shell.js";
import { el } from "../ui/dom.js";

const UPDATED = "9 December 2026";

const SECTIONS = [
  [
    "Analytics",
    "PostHog and Vercel Analytics count page views, where visitors came from, clicks and time on the page. No session recordings, no ads, and nothing is sold. PostHog keeps an anonymous id in your browser’s local storage so a repeat visit counts once.",
  ],
  ["Email", "If you email me, I get your address and what you wrote, and I use them to write back."],
  [
    "Sending a message",
    "If you send me a message from the home page, I get your name, your email and what you wrote. It is saved in a Google Sheet so I can reply. I don’t sell it or add you to a list.",
  ],
  [
    "Buying the LUT",
    "Payment runs on Stripe, so I never see your card. Stripe passes me your email address so the file can be sent to you, and Resend delivers that email.",
  ],
  ["Booking a call", "Calls are booked on cal.com, under their privacy policy."],
];

const page = createPage({ word: "Privacy", title: "Privacy" });

page.column.append(
  sheet(0, [
    lead("Here is everything this site collects, and why."),
    ...SECTIONS.map(([name, body]) => passage(name, body)),
    passage("Questions", mail(site.email)),
    el("p", { class: "sheet__note", text: `Last updated ${UPDATED}.` }),
  ]),
  foot(1),
);
