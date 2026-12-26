import { test } from "node:test";
import assert from "node:assert/strict";
import { mergedResult } from "./ci-reuse.mjs";

function history() {
  const pr = {
    number: 7,
    base: { ref: "main" },
    head: { ref: "feature", repo: { id: 843 }, sha: "abc" },
    merged_at: "2026-01-01",
    merge_commit_sha: "123",
  };
  const run = {
    id: 42,
    event: "pull_request",
    head_repository: { id: 843 },
    head_branch: "feature",
    head_sha: "abc",
    pull_requests: [],
    path: ".github/workflows/pages.yml",
    status: "completed",
    conclusion: "success",
  };
  const job = {
    name: "browser (combat)",
    conclusion: "success",
    steps: [
      { name: "Verified combat-key", conclusion: "success" },
      { name: "Run browser suite", conclusion: "success" },
    ],
  };
  const data = {
    "commits/123/pulls": [pr],
    "actions/workflows/pages.yml/runs?event=pull_request&head_sha=abc&per_page=1":
      { workflow_runs: [run] },
    "actions/runs/42/jobs?filter=latest&per_page=100": { jobs: [job] },
  };
  return { pr, run, job, data, read: (path) => data[path] };
}

test("a merged fork with an exact suite key can transfer its success", () => {
  const { read, run } = history();
  assert.equal(mergedResult(read, "123", "combat", "combat-key"), 42);
  run.pull_requests = [{ number: 7 }];
  assert.equal(mergedResult(read, "123", "combat", "combat-key"), 42);
  assert.equal(mergedResult(read, "123", "controls", "combat-key"), undefined);
  assert.equal(mergedResult(read, "123", "combat", "changed-key"), undefined);
});

test("a cached PR result must trace back to an executed suite", () => {
  const { run, job, data, read } = history();
  const previous = { ...run, id: 41, head_sha: "older" };
  const original = structuredClone(job);
  job.steps[1].conclusion = "skipped";
  data[
    "actions/workflows/pages.yml/runs?event=pull_request&branch=feature&status=success&per_page=10"
  ] = {
    workflow_runs: [run, previous],
  };
  data["actions/runs/41/jobs?filter=latest&per_page=100"] = {
    jobs: [original],
  };
  const lookup = () => mergedResult(read, "123", "combat", "combat-key");
  assert.equal(lookup(), 41);
  previous.head_repository = { id: 999 };
  assert.equal(lookup(), undefined);
  previous.head_repository = run.head_repository;
  original.steps[1].conclusion = "skipped";
  assert.equal(lookup(), undefined);
  original.steps[1].conclusion = "success";
  original.steps[0].name = "Verified other-key";
  assert.equal(lookup(), undefined);
});

test("incomplete or unrelated results require a fresh run", () => {
  for (const change of [
    ({ pr }) => (pr.merged_at = null),
    ({ pr }) => (pr.merge_commit_sha = "456"),
    ({ pr }) => (pr.base.ref = "other"),
    ({ run }) => (run.head_repository.id = 5),
    ({ run }) => (run.pull_requests = [{ number: 9 }]),
    ({ run }) => (run.head_branch = "other"),
    ({ run }) => (run.head_sha = "stale"),
    ({ run }) => (run.path = ".github/workflows/other.yml"),
    ({ run }) => (run.event = "push"),
    ({ run }) => (run.status = "in_progress"),
    ({ run }) => (run.conclusion = "cancelled"),
    ({ job }) => (job.conclusion = "failure"),
    ({ job }) => (job.steps = []),
    ({ job }) => (job.steps[0].conclusion = "skipped"),
    ({ job }) => (job.steps[1].conclusion = "failure"),
  ]) {
    const fixture = history();
    change(fixture);
    assert.equal(
      mergedResult(fixture.read, "123", "combat", "combat-key"),
      undefined,
      String(change),
    );
  }
  assert.equal(
    mergedResult(() => [], "123", "combat", "combat-key"),
    undefined,
  );
});
