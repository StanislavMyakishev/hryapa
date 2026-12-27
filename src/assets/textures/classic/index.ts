// Canonical Classic images. Literal URLs let Vite hash hosted files and
// inline the same bytes offline. Leave large data URLs lazy on the menu.
export const sources = {
  soil: () => new URL("./fair-soil.webp", import.meta.url),
  grass: () => new URL("./fair-grass.webp", import.meta.url),
  barn: () => new URL("./fair-barnskin.webp", import.meta.url),
  corn: () => new URL("./fair-corn.webp", import.meta.url),
  foliage: () => new URL("./fair-foliage.webp", import.meta.url),
  vista: () => new URL("./fair-vista.webp", import.meta.url),
};

export type ClassicSource = keyof typeof sources;

// The cockpit uses a 2D canvas. It is not part of the yard preload.
export const handlebars = () => new URL("./handlebars.png", import.meta.url);
