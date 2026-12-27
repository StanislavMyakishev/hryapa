import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const meta = (deployment) => deployment?.deployment_trigger?.metadata;
const production = (d) =>
  d?.environment === "production" &&
  d.latest_stage?.status === "success" &&
  meta(d)?.branch === "main";

export async function recover(
  { current, history, passed, restore },
  sha,
  tag,
  dryRun,
) {
  const live = await current();
  if (!live?.id) throw Error("Cannot identify the active Pages deployment");
  if (meta(live)?.commit_hash !== sha || meta(live)?.commit_message !== tag) {
    if (dryRun) throw Error("Published deployment could not be verified");
    return "Skipped rollback because this run is no longer live.";
  }
  if (!production(live)) throw Error("Unexpected production deployment state");
  for await (const candidate of history()) {
    const hash = meta(candidate)?.commit_hash;
    if (
      !production(candidate) ||
      !candidate.id ||
      hash === sha ||
      !/^[a-f0-9]{40}$/.test(hash) ||
      !(Date.parse(candidate.created_on) < Date.parse(live.created_on))
    )
      continue;
    if (!(await passed(hash, meta(candidate).commit_message))) continue;
    if (dryRun) return "Verified rollback target " + hash;
    if ((await current())?.id !== live.id)
      return "Skipped rollback because production changed.";
    await restore(candidate.id);
    for (let i = 0; i < 6; i++) {
      if ((await current())?.id === candidate.id)
        return "Restored production to " + hash;
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw Error("Cloudflare did not confirm the requested rollback");
  }
  throw Error(
    "No earlier successful main release found. Check Cloudflare Pages.",
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const env = process.env;
  const root =
    "https://api.cloudflare.com/client/v4/accounts/" +
    env.CLOUDFLARE_ACCOUNT_ID +
    "/pages/projects/triple-trouble-piglets";
  async function pages(path = "", method = "GET") {
    const response = await fetch(root + path, {
      method,
      headers: { Authorization: "Bearer " + env.CLOUDFLARE_API_TOKEN },
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json();
    if (!response.ok || !data.success)
      throw Error("Pages API failed (" + response.status + ")");
    return data;
  }
  const api = {
    current: async () => (await pages()).result.canonical_deployment,
    async *history() {
      for (let page = 1; ; page++) {
        const data = await pages(
          "/deployments?env=production&page=" + page + "&per_page=20",
        );
        yield* data.result.sort(
          (a, b) => Date.parse(b.created_on) - Date.parse(a.created_on),
        );
        if (
          !data.result.length ||
          page >= data.result_info.total_pages ||
          data.result.length < data.result_info.per_page
        )
          return;
      }
    },
    passed(hash, message) {
      const path =
        "repos/" +
        env.GITHUB_REPOSITORY +
        "/actions/workflows/pages.yml/runs?branch=main&status=success&head_sha=" +
        hash;
      const runs = JSON.parse(
        execFileSync("gh", ["api", path], { encoding: "utf8" }),
      ).workflow_runs;
      // Older releases predate the run marker. Match them by commit.
      return runs.some(
        (run) =>
          run.head_sha === hash &&
          run.head_branch === "main" &&
          ["push", "workflow_dispatch"].includes(run.event) &&
          run.conclusion === "success" &&
          (!message?.startsWith("pages-run-") ||
            message === "pages-run-" + run.id + "-" + run.run_attempt),
      );
    },
    restore: (id) =>
      pages("/deployments/" + encodeURIComponent(id) + "/rollback", "POST"),
  };
  const mode = process.argv[2];
  if (!["check", "restore"].includes(mode))
    throw Error("Expected check or restore");
  console.log(
    await recover(api, env.GITHUB_SHA, env.RELEASE_TAG, mode === "check"),
  );
}
