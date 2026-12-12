// /volume: the case file. The number in the sky is his age; the photo, the fact and the lines
// under it are the ones the old cover carried (src/casefile/volume/copy.js).
import { foot, heading, kicker, lead, link, sheet } from "../src/page/parts.js";
import { createPage } from "../src/page/shell.js";
import { el } from "../src/ui/dom.js";
import { volume } from "../../src/casefile/volume/copy.js";

// Picked out of the photo: the platform ceiling, the sweater's brown-black, the brushed steel,
// the pale station sign, and a little light blue from the train's window.
const PHOTO_COLOURS = ["#0e0f17", "#39312c", "#83694d", "#b8b89d", "#8fbcc6"];

const page = createPage({ word: volume.number, title: "Case file", wide: true });
const { card, photo } = volume;

page.column.append(
  sheet(0, [
    kicker([volume.kicker, `Volume ${volume.number}`, volume.coords]),
    heading(volume.name),
    lead(volume.tagline.join(" ")),
    el(
      "div",
      { class: "grade", role: "img", "aria-label": "The colours of the photo" },
      PHOTO_COLOURS.map((colour) => el("span", { class: "grade__dot", vars: { "--c": colour } })),
    ),
  ]),
  sheet(
    1,
    el(
      "figure",
      { class: "frame" },
      el("img", {
        src: photo.src,
        srcset: photo.srcSet,
        sizes: "(max-width: 800px) 92vw, 740px",
        width: photo.w,
        height: photo.h,
        alt: photo.alt,
        decoding: "async",
        fetchpriority: "high",
      }),
    ),
    { label: "Photo" },
  ),
  sheet(2, [heading(volume.factTitle), el("p", { class: "sheet__text", text: volume.fact })]),
  sheet(3, [el("p", { class: "sheet__note", text: [card.built, card.series, ...card.archive, card.line].join(" · ") })]),
  foot(4, [link("Privacy", "/privacy")]),
);
