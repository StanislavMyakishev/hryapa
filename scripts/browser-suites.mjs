// Keep the slow WebGL scenarios balanced across separate CI machines.
// The local runner uses the same lists without filtering by suite.
export const suites = {
  controls: {
    preview: ["browser.spec.ts", "sky.mjs", "webkit.mjs", "factory.mjs"],
    dev: ["race.mjs"],
  },
  combat: {
    preview: ["shooting.mjs", "poses.mjs", "check.mjs", "christmas.mjs"],
    dev: ["wounds.mjs", "roll.mjs"],
  },
  campaign: {
    dev: ["liquid.mjs", "death.mjs", "editions.mjs"],
  },
};
