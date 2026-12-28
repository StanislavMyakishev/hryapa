import { spawn } from "node:child_process";
import { preview, createServer } from "vite";
import { selectSuites } from "./browser-suites.mjs";

const selected = selectSuites(process.argv[2]);
const productionTests = selected.flatMap(({ preview = [], shard }) =>
  preview.map((file) => ({ file, shard })),
);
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
    for (const { file, shard } of productionTests) {
      // Desktop and the sky capture open the standalone HTML from disk.
      if (file.endsWith(".spec.ts"))
        await run(
          "node_modules/@playwright/test/cli.js",
          [
            "test",
            "tests/" + file,
            ...(shard ? ["--fully-parallel", "--shard=" + shard] : []),
          ],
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
  // This server runs one fixed checkout. A reload would discard a stepped scene.
  const dev = await createServer({
    server: { host, port: 0, watch: null, hmr: false },
  });
  try {
    await dev.listen();
    for (const file of devTests)
      await run("tests/" + file, [], { GAME_URL: dev.resolvedUrls.local[0] });
  } finally {
    await dev.close();
  }
}
