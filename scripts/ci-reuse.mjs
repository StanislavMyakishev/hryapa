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
  const { workflow_runs } = read(
    `actions/workflows/pages.yml/runs?event=pull_request&head_sha=${head.sha}&per_page=1`,
  );
  const run = workflow_runs[0];
  if (
    !run ||
    run.head_sha !== head.sha ||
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
  if (
    jobs.some(
      (job) =>
        job.name === `browser (${suite})` &&
        job.conclusion === "success" &&
        job.steps.some(
          (step) =>
            step.name === `Verified ${key}` && step.conclusion === "success",
        ),
    )
  )
    return run.id;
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
