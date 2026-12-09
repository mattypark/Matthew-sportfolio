// Side-by-side versions of a part of the site, chosen from the address: ?hello=b, ?ball=b, ?send=b.
// Anything other than "b" is version A.
export const variantOf = (name) => (new URLSearchParams(window.location.search).get(name) === "b" ? "b" : "a");
