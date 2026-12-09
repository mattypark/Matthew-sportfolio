// Where the say-hello box sends things, and the checks it runs first.
// The full site says it has an API with <meta name="sky:api" content="/api">. Without that tag
// (this repo on its own) nothing is posted: the finished message goes to the visitor's email app.
import { site } from "../content.js";

export const MIN_SEND_MS = 3000;
export const MAX_MESSAGE = 2000;
export const MAX_NAME = 80;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function apiBase() {
  const base = document.querySelector('meta[name="sky:api"]')?.content.trim();
  return base ? base.replace(/\/$/, "") : null;
}

export const canSend = () => apiBase() !== null;

// The call and privacy pages sit beside the API on the full site.
export const callHref = () => (canSend() ? "/call" : site.callHref);
export const privacyHref = () => (canSend() ? "/privacy" : site.privacyHref);

// Returns the name of what is wrong with a field (a key of chat.send.errors), or null.
export function fieldError(step, value) {
  if (step === "message") {
    if (!value) return "empty";
    return value.length > MAX_MESSAGE ? "long" : null;
  }
  if (step === "name") return value && value.length <= MAX_NAME ? null : "name";
  if (step === "email") return EMAIL_SHAPE.test(value) ? null : "email";
  return null;
}

async function post(path, payload) {
  try {
    const response = await fetch(`${apiBase()}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json().catch(() => null);
    if (response.ok && data?.success === true) return true;
    console.warn(`${path} was not accepted (${response.status})`);
    return false;
  } catch (error) {
    console.warn(`${path} could not be reached: ${error.message}`);
    return false;
  }
}

// `website` is the hidden field only a bot fills in; `elapsed` is how long the visitor took.
export const postMessage = ({ topic, message, name, email, website, elapsed }) =>
  post("/message", { topic, message, name, email, website, elapsed });

export const postSubscribe = ({ email, website }) => post("/subscribe", { email, website });

export function mailtoFor({ topic = "", message = "", name = "" } = {}) {
  const subject = encodeURIComponent(topic ? `${topic}: hello ${site.name}` : `Hello ${site.name}`);
  const opening = message ? `${message}\n\n` : `Hi ${site.name.split(" ")[0]},\n\n`;
  const body = encodeURIComponent(name ? `${opening}${name}\n` : opening);
  return `mailto:${site.email}?subject=${subject}&body=${body}`;
}
