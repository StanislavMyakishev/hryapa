import { spawn } from "node:child_process";
import { preview, createServer } from "vite";
import { suites } from "./browser-suites.mjs";

const suite = process.argv[2];
if (suite !== undefined && !Object.hasOwn(suites, suite))
  throw new Error(`Unknown browser suite: ${suite}`);
const selected = suite ? [suites[suite]] : Object.values(suites);
const productionTests = selected.flatMap((group) => group.preview ?? []);
const devTests = selected.flatMap((group) => group.dev ?? []);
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
if (productionTests.length) {
  const production = await preview({ preview: { host, port: 0 } });
  try {
    const url = production.resolvedUrls.local[0];
    for (const file of productionTests) {
      // Desktop and the sky capture open the standalone HTML from disk.
      if (file.endsWith(".spec.ts"))
        await run(
          "node_modules/@playwright/test/cli.js",
          ["test", "tests/" + file],
          {
            PREVIEW_URL: url,
          },
        );
      else if (file === "sky.mjs") await run("tests/" + file);
      else await run("tests/" + file, [], { GAME_URL: url });
    }
  } finally {
    await production.close();
  }
}
if (devTests.length) {
  const dev = await createServer({ server: { host, port: 0 } });
  try {
    await dev.listen();
    for (const file of devTests)
      await run("tests/" + file, [], { GAME_URL: dev.resolvedUrls.local[0] });
  } finally {
    await dev.close();
  }
}
