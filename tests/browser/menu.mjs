import { launchChromium } from "../support/chromium.mjs";
const c = await launchChromium();
try {
  const p = await c.newPage({ viewport: { width: 1080, height: 670 } });
  p.on("pageerror", console.error);
  p.on("console", (m) => {
    if (m.type() !== "log") console.log(m.text().slice(0, 500));
  });
  await p.goto(process.env.GAME_URL ?? "http://127.0.0.1:4173");
  await p.waitForTimeout(1000);
  await p.screenshot({ path: "/tmp/title.png" });
  await p.click("#start", { timeout: 20000 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: "/tmp/fight.png" });
} finally {
  await c.close();
}
