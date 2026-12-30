// A local group can span several CI machines. Run the unsharded lists
// locally so the full command still shares a preview and a dev server.
export const suites = {
  // Start the real-time music and counter checks first in a local run.
  factory: { group: "controls", preview: ["factory.mjs"] },
  input: { group: "controls", preview: ["browser.spec.ts"], shards: 2 },
  devices: {
    group: "controls",
    preview: ["sky.mjs", "webkit.mjs"],
    dev: ["race.mjs"],
    browsers: "chromium webkit",
  },
  weapons: {
    group: "combat",
    preview: ["shooting.mjs", "menu.mjs", "christmas.mjs"],
    dev: ["wounds.mjs", "roll.mjs"],
  },
  attacks: { group: "combat", dev: ["spin.mjs", "corrida.mjs"] },
  finale: { group: "combat", dev: ["last-pig.mjs"] },
  poses: { group: "combat", preview: ["poses.mjs"] },
  story: { group: "campaign", dev: ["liquid.mjs", "death.mjs"] },
  endings: { group: "campaign", dev: ["tiebreaker.mjs", "hog-spin.mjs"] },
  editions: {
    group: "campaign",
    dev: ["editions.mjs"],
    variants: ["desktop", "touch"],
  },
};

export const jobs = Object.entries(suites).flatMap(([name, suite]) => {
  if (suite.variants) {
    return suite.variants.map((variant) => ({
      ...suite,
      name: name + "-" + variant,
      variant,
    }));
  }
  if (suite.shards === undefined) return [{ ...suite, name }];
  if (!Number.isInteger(suite.shards) || suite.shards < 2)
    throw new Error(`Invalid shard count for ${name}`);
  return Array.from({ length: suite.shards }, (_, index) => ({
    ...suite,
    name: `${name}-${index + 1}`,
    shard: `${index + 1}/${suite.shards}`,
  }));
});

export function selectSuites(name) {
  const local = Object.values(suites);
  if (name === undefined) return local;
  const group = local.filter((suite) => suite.group === name);
  if (group.length) return group;
  const job = jobs.find((job) => job.name === name);
  if (!job) throw new Error(`Unknown browser suite: ${name}`);
  return [job];
}
