import { spawn } from "node:child_process";
import { preview, createServer } from "vite";
import { metal } from "../tests/support/chromium.mjs";
import { selectSuites } from "./browser-suites.mjs";

const selected = selectSuites(process.argv[2]);
const productionTests = selected.flatMap(({ preview = [], shard }) =>
  preview.map((file) => ({ file, shard })),
);
const devTests = selected.flatMap(({ dev = [], variant }) =>
  dev.map((file) => ({ file, variant })),
);
const host = "127.0.0.1";
const env = { ...process.env };
delete env.GAME_URL;
function run(file, args = [], overrides = {}) {
  console.log("Running", file, ...args);
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [file, ...args], {
      stdio: "inherit",
      env: { ...env, ...overrides },
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(file + " exited with " + code)),
    );
  });
}
async function runScenario({ file, shard, variant }, url) {
  const path = "tests/browser/" + file;
  if (file.endsWith(".spec.ts")) {
    return run(
      "node_modules/@playwright/test/cli.js",
      [
        "test",
        path,
        ...(shard ? ["--fully-parallel", "--shard=" + shard] : []),
      ],
      { PREVIEW_URL: url },
    );
  }
  // Sky opens the standalone HTML from disk.
  return run(
    path,
    variant ? [variant] : [],
    file === "sky.mjs" ? {} : { GAME_URL: url },
  );
}

// Each scenario owns its browser. Share one server of each kind and run
// at most two browsers on Metal. Software rendering stays serial.
const started = performance.now();
const queue = [];
let production, dev;
try {
  if (productionTests.length) {
    production = await preview({ preview: { host, port: 0 } });
    for (const test of productionTests)
      queue.push(() => runScenario(test, production.resolvedUrls.local[0]));
  }
  if (devTests.length) {
    // A reload would discard a stepped scene.
    dev = await createServer({
      server: { host, port: 0, watch: null, hmr: false },
    });
    await dev.listen();
    for (const test of devTests)
      queue.push(() => runScenario(test, dev.resolvedUrls.local[0]));
  }
  async function worker() {
    while (queue.length) await queue.shift()();
  }
  // Do not tear down the servers while another browser is still running.
  const results = await Promise.allSettled(
    metal ? [worker(), worker()] : [worker()],
  );
  for (const result of results)
    if (result.status === "rejected") throw result.reason;
} finally {
  await Promise.all([production?.close(), dev?.close()]);
}
console.log(
  "Browser checks passed in",
  ((performance.now() - started) / 1000).toFixed(1) + "s",
);
