// Film grain: a small tile of noise, laid over the sky to soften the gradient.
const SIZE = 256;

export function grainImage() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) return "none";
  const image = context.createImageData(SIZE, SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const value = 104 + Math.random() * 56;
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = value;
    image.data[i * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  return `url(${canvas.toDataURL("image/png")})`;
}
