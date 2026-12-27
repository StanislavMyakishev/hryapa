import test from "node:test";
import assert from "node:assert/strict";
import { recover } from "./rollback.mjs";
const sha = "a".repeat(40);
const tag = "pages-run-42-1";
function deployment(id, hash, day) {
  return {
    id,
    created_on: "2026-01-0" + day,
    environment: "production",
    latest_stage: { status: "success" },
    deployment_trigger: {
      metadata: { branch: "main", commit_hash: hash, commit_message: tag },
    },
  };
}
function fixture() {
  const live = deployment("live", sha, 7),
    good = deployment("good", "b".repeat(40), 1);
  let active = live;
  const restored = [];
  return {
    restored,
    current: () => active,
    async *history() {
      yield deployment("later", "f".repeat(40), 8);
      yield live;
      yield deployment("same", sha, 6);
      yield {
        ...deployment("preview", "b".repeat(40), 5),
        environment: "preview",
      };
      yield {
        ...deployment("broken", "b".repeat(40), 4),
        latest_stage: { status: "failure" },
      };
      yield deployment("untested", "c".repeat(40), 3);
      yield good;
    },
    passed: (hash) => hash === "b".repeat(40),
    restore(id) {
      restored.push(id);
      active = good;
    },
  };
}
test("restore the most recent earlier verified production release", async () => {
  const api = fixture();
  await recover(api, sha, tag, false);
  assert.deepEqual(api.restored, ["good"]);
});
test("a check, another attempt or a later release cannot trigger a rollback", async () => {
  const api = fixture();
  await recover(api, sha, tag, true);
  await recover(api, sha, "pages-run-42-2", false);
  let n = 0;
  const current = api.current;
  api.current = () => (n++ ? { id: "new" } : current());
  await recover(api, sha, tag, false);
  assert.deepEqual(api.restored, []);
});
test("no verified fallback leaves production untouched and reports failure", async () => {
  const api = fixture();
  api.passed = () => false;
  await assert.rejects(recover(api, sha, tag, false), /No earlier/);
  assert.deepEqual(api.restored, []);
});
