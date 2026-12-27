// Literal URLs keep the hosted and standalone builds on the same sources.
// The sleigh strip is only decoded on approach to the workshop.
export const winterMaps = {
  ground: () => new URL("./mud.jpg", import.meta.url),
  siding: () => new URL("./planks.jpg", import.meta.url),
  sleigh: () => new URL("./sleigh.png", import.meta.url),
};
