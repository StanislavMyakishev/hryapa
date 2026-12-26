import { spawn } from "node:child_process";
import { preview, createServer } from "vite";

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
const production = await preview({ preview: { host, port: 0 } });
try {
  const url = production.resolvedUrls.local[0];
  await run(
    "node_modules/@playwright/test/cli.js",
    ["test", "tests/browser.spec.ts"],
    { PREVIEW_URL: url },
  );
  await run("tests/sky.mjs");
  for (const name of ["webkit", "shooting", "poses", "check", "christmas"])
    await run("tests/" + name + ".mjs", [], { GAME_URL: url });
} finally {
  await production.close();
}
const dev = await createServer({ server: { host, port: 0 } });
try {
  await dev.listen();
  await run("tests/roll.mjs", [], { GAME_URL: dev.resolvedUrls.local[0] });
  await run("tests/liquid.mjs", [], { GAME_URL: dev.resolvedUrls.local[0] });
  await run("tests/death.mjs", [], { GAME_URL: dev.resolvedUrls.local[0] });
} finally {
  await dev.close();
}
