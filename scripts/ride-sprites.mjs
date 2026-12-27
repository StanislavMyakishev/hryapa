// Bake the orthographic views once. The game only needs two 2D strips.
import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
try {
  await server.listen();
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage();
    await page.route("**/studio", (route) =>
      route.fulfill({ contentType: "text/html", body: "<!doctype html>" }),
    );
    await page.goto(server.resolvedUrls.local[0] + "studio");
    const frames = await page.evaluate(async () => {
      // Re-create the same worn material grain across consecutive exports.
      let seed = 1207;
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const { bakeSprites } = await import("/scripts/ride-studio.ts");
      return bakeSprites();
    });
    for (const [name, url] of Object.entries(frames)) {
      await writeFile(
        "src/assets/textures/" +
          (name === "handlebars" ? "classic/" : "winter/") +
          name +
          ".png",
        Buffer.from(url.split(",")[1], "base64"),
      );
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
