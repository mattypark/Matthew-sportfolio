// The full-screen picture behind an entry. It replaces the blue sky while the clouds stay on top.
// A new one arrives as a grid of growing dots (see .backdrop__layer--in in the styles).
// Each entry has a painted background (`photo`) over a soft colour wash (`backdrop`): the wash
// shows until the picture has loaded. ?backdrop=wash in the address shows the washes alone.
import { el } from "./dom.js";

const washOnly = new URLSearchParams(window.location.search).get("backdrop") === "wash";

// Four soft blobs of colour over a diagonal blend: reads like an out-of-focus photo.
function wash([first, second, third, fourth]) {
  return [
    `radial-gradient(60% 70% at 18% 22%, ${third} 0%, transparent 70%)`,
    `radial-gradient(55% 60% at 82% 30%, ${first} 0%, transparent 72%)`,
    `radial-gradient(70% 70% at 70% 88%, ${fourth} 0%, transparent 70%)`,
    `radial-gradient(60% 60% at 25% 85%, ${second} 0%, transparent 75%)`,
    `linear-gradient(160deg, ${first}, ${second})`,
  ].join(", ");
}

function imageFor(entry) {
  const work = entry.work;
  if (!work) return null;
  if (work.skyGradient) return work.skyGradient;
  const colours = work.backdrop ? wash(work.backdrop) : null;
  if (!work.photo || washOnly) return colours;
  return [`url("${work.photo}")`, colours].filter(Boolean).join(", ");
}

export function createBackdrop() {
  const layers = el("div", { class: "backdrop__layers" });
  const element = el("div", { class: "backdrop", "aria-hidden": "true" }, [layers, el("div", { class: "backdrop__tint" })]);
  let currentImage = null;
  let visible = false;

  function show(entry, shouldShow) {
    const image = imageFor(entry);
    if (image && image !== currentImage) {
      const layer = el("div", { class: "backdrop__layer", style: { backgroundImage: image } });
      if (visible && shouldShow && layers.childElementCount > 0) {
        // Already on screen: grow the new wash in over the old one, then drop what's underneath.
        layer.classList.add("backdrop__layer--in");
        layer.addEventListener("animationend", () => {
          while (layers.firstElementChild && layers.firstElementChild !== layer) layers.firstElementChild.remove();
        });
        layers.append(layer);
      } else {
        layers.replaceChildren(layer);
      }
      currentImage = image;
    }
    visible = shouldShow;
    element.dataset.visible = String(shouldShow);
  }

  // Fetch every entry's picture ahead of time, so moving to an entry never waits on one.
  function preload(entries) {
    if (washOnly) return;
    for (const entry of entries) {
      if (entry.work?.photo) new Image().src = entry.work.photo;
    }
  }

  return { element, show, preload };
}
