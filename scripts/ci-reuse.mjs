import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Merge refs have their own cache scope. Read only GitHub's record of the
// passing job. Never download a PR artifact or run code from another checkout.
export function mergedResult(read, commit, suite, key) {
  const merged = read(`commits/${commit}/pulls`).filter(
    (p) =>
      p.merged_at && p.base.ref === "main" && p.merge_commit_sha === commit,
  );
  if (merged.length !== 1) return;
  const { head, number } = merged[0];
  if (!head.repo || !head.ref || !head.sha) return;
  const runs = "actions/workflows/pages.yml/runs?event=pull_request";
  function result(run) {
    if (
      run.head_repository?.id !== head.repo.id ||
      run.head_branch !== head.ref ||
      (run.pull_requests?.length &&
        !run.pull_requests.some((p) => p.number === number)) ||
      run.event !== "pull_request" ||
      run.path !== ".github/workflows/pages.yml" ||
      run.status !== "completed" ||
      run.conclusion !== "success"
    )
      return;
    const { jobs } = read(
      `actions/runs/${run.id}/jobs?filter=latest&per_page=100`,
    );
    const job = jobs.find((j) => j.name === `browser (${suite})`);
    if (job?.conclusion !== "success") return;
    const outcome = (name) =>
      job.steps.find((s) => s.name === name)?.conclusion;
    if (outcome(`Verified ${key}`) === "success")
      return outcome("Run browser suite");
  }

  const [latest] = read(
    `${runs}&head_sha=${head.sha}&per_page=1`,
  ).workflow_runs;
  if (latest?.head_sha !== head.sha) return;
  const status = result(latest);
  if (status === "success") return latest.id;
  if (status !== "skipped") return;

  // A docs-only push can leave all three suites cached on the PR head.
  // Require an actual execution with this key before seeding main's cache.
  const branch = encodeURIComponent(head.ref);
  const recent = read(`${runs}&branch=${branch}&status=success&per_page=10`);
  for (const run of recent.workflow_runs) {
    if (run.id < latest.id && result(run) === "success") return run.id;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { GITHUB_REPOSITORY, GITHUB_SHA, SUITE, KEY } = process.env;
  const read = (endpoint) =>
    JSON.parse(
      execFileSync("gh", ["api", `repos/${GITHUB_REPOSITORY}/${endpoint}`], {
        encoding: "utf8",
        timeout: 10000,
      }),
    );
  try {
    const run = mergedResult(read, GITHUB_SHA, SUITE, KEY);
    if (run) console.log(`run=${run}`);
  } catch {
    // A rate limit, missing permissions or an incomplete response is a miss.
    console.error("Could not verify the merged PR. Running the suite locally.");
  }
}
