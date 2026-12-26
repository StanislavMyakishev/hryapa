import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { suites } from "./browser-suites.mjs";

const groups = Object.entries(suites).map(([name, group]) => ({
  name,
  files: [...(group.preview ?? []), ...(group.dev ?? [])],
}));
const entries = groups.flatMap(({ files }) => files);
assert.deepEqual(
  entries.toSorted(),
  readdirSync("tests")
    .filter((file) => file.endsWith(".mjs") || file === "browser.spec.ts")
    .sort(),
  "Assign every browser test to exactly one suite",
);

const matrix = groups.map(({ name, files }) => {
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
    ...["sim", "weapon", "display", "music", "slots"].map(
      (spec) => `:!tests/${spec}.spec.ts`,
    ),
    ...exclude.map((file) => ":!tests/" + file),
  ]);
  return {
    name,
    browsers: files.includes("webkit.mjs") ? "chromium webkit" : "chromium",
    fingerprint: createHash("sha256").update(inputs).digest("hex"),
  };
});
console.log(JSON.stringify(matrix));
