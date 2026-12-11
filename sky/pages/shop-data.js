// The facts the shop pages show. They come straight from src/oldschool/data/lut.js, the one
// file Matthew edits for the LUT and the call, so the price, the Stripe link and the booking
// link stay in one place.
export { consulting, contact, conversions, faq, install, product } from "../../src/oldschool/data/lut.js";

// "LOT NO. 001" as the pages write it: "Lot no. 001".
export const lotLabel = (lot) => lot.charAt(0) + lot.slice(1).toLowerCase();
