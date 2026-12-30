import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { jobs, selectSuites, suites } from "./browser-suites.mjs";

const filesOf = ({ preview = [], dev = [] }) => [...preview, ...dev];
const entries = Object.values(suites).flatMap(filesOf);
assert.deepEqual(
  entries.toSorted(),
  readdirSync("tests/browser")
    .filter((file) => file.endsWith(".mjs") || file.endsWith(".spec.ts"))
    .sort(),
  "Assign every browser test to exactly one suite",
);

assert.deepEqual(
  jobs
    .filter((job) => job.dev?.includes("editions.mjs"))
    .map((job) => job.variant)
    .sort(),
  ["desktop", "touch"],
  "Exercise both devices in the editions suite",
);
const matrix = jobs.map((job) => {
  // A duplicate name or local alias could run the wrong files under this key.
  assert.deepEqual(selectSuites(job.name), [job]);
  const files = filesOf(job);
  if (job.variant)
    assert(
      !job.preview && !job.shards && files.length === 1,
      "A device variant targets a single dev-server test",
    );
  if (job.shard)
    assert(
      !job.dev && files.every((file) => file.endsWith(".spec.ts")),
      "Only the Playwright runner supports sharding",
    );
  // Keep unknown files and shared helpers in the key. Unit tests run in
  // every build and the browser runner never imports the profiler.
  const exclude = entries.filter((file) => !files.includes(file));
  const inputs = execFileSync("git", [
    "ls-files",
    "--stage",
    "-z",
    "--",
    ".",
    ":!README.md",
    ":!AGENTS.md",
    ":!previews/**",
    ":!docs/*.md",
    ":!scripts/profile.mjs",
    ":!scripts/ci-reuse.test.mjs",
    ":!tests/unit/**",
    ...exclude.map((file) => ":!tests/browser/" + file),
  ]);
  return {
    name: job.name,
    browsers: job.browsers ?? "chromium",
    artifact: !!job.preview?.length,
    fingerprint: createHash("sha256").update(inputs).digest("hex"),
  };
});
console.log(JSON.stringify(matrix));
