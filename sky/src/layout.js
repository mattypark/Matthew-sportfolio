// Shared measurements, so the canvas and the DOM agree on where things are.

export const PHONE_WIDTH = 720;

export const isPhone = (width = window.innerWidth) => width < PHONE_WIDTH;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// How much of the screen the ground takes on the hello screen, in CSS pixels.
export function helloHeight(width = window.innerWidth, height = window.innerHeight) {
  return isPhone(width) ? Math.round(clamp(height * 0.72, 560, 620)) : Math.round(clamp(height * 0.4, 300, 380));
}

// Gap between the bottom edge and the hello screen's cards.
export const helloInset = (width = window.innerWidth) => (isPhone(width) ? 36 : 44);
