// Local diagnostic only. Render the same views regardless of combat RNG,
// VSync or adaptive resolution. No test hooks are shipped with the game.
import { webkit } from "playwright";
import { silenceOutput } from "./silent-audio.mjs";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
});
let browser;
try {
  await server.listen();
  browser = await webkit.launch();
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  await page.addInitScript(silenceOutput);
  page.on("pageerror", (e) => errors.push(e.message));
  // Hold the normal menu loop. The samples below own the renderer.
  await page.addInitScript(() => {
    window.nextFrame = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = () => 0;
  });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(
    () => document.body.style.visibility !== "hidden",
    null,
    { polling: 100, timeout: 60000 },
  );
  const report = await page.evaluate(async () => {
    const { Game } = await import("/src/farm/sim.ts");
    const { zone } = await import("/src/farm/actors.ts");
    const { render, draw, ready, prepareWinter, mark, setEdition } =
      await import("/src/farm/view.ts");
    const { hud } = await import("/src/farm/hud.ts");
    const { drawSmoke } = await import("/src/player/smoking/smoke.ts");
    await ready;
    await prepareWinter();
    await document.fonts.ready;
    document.body.dataset.state = "play";
    document.querySelector("#panel").hidden = true;
    if (!matchMedia("(pointer: coarse)").matches)
      throw Error("Touch emulation required");

    const dt = 1 / 60;
    const rows = [];
    const mean = (values) =>
      +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2);
    const percentile = (values, p) =>
      +values
        .toSorted((a, b) => a - b)
        [Math.ceil(values.length * p) - 1].toFixed(2);
    const near = new Game("classic");
    near.p.z = 12;
    render.info.autoReset = false;
    for (const name of [
      "car",
      "yard",
      "barn",
      "away",
      "classic",
      "roll",
      "wave",
      "winter",
      "near",
    ]) {
      const g =
        name === "near"
          ? near
          : new Game(name === "winter" ? "winter" : "classic");
      setEdition(g.edition);
      if (name === "car") {
        g.beginFeeding("car");
        g.feeding.arrival.time = 3;
      }
      if (name === "yard" || name === "barn") g.beginFeeding();
      if (name === "barn")
        Object.assign(g.p, { x: 15.36, z: -4.87, pitch: -0.29, yaw: 0.31 });
      if (name === "away") g.p.yaw = Math.PI;
      if (name === "wave") g.bs[0].act = "Shockwave";
      if (name === "roll") g.bs[1].act = "Roll";

      const calls = [],
        triangles = [],
        work = [];
      for (let frame = -10; frame < 60; frame++) {
        await new Promise(window.nextFrame);
        const t = frame * dt;
        g.t = 2 + t;
        if (g.feeding) g.feeding.time = 3 + t;
        if (name === "wave") g.bs[0].time = 0.4 + t;
        if (name === "roll") g.bs[1].time = 0.4 + t;
        render.info.reset();
        const start = performance.now();
        hud(g, true, 0, 0);
        drawSmoke(g);
        draw(g, false, dt);
        const elapsed = performance.now() - start;
        if (frame < 0) continue;
        work.push(elapsed);
        calls.push(render.info.render.calls);
        triangles.push(render.info.render.triangles);
      }
      rows.push({
        name,
        calls: Math.round(mean(calls)),
        maxCalls: Math.max(...calls),
        triangles: Math.round(mean(triangles)),
        meanMs: mean(work),
        p95Ms: percentile(work, 0.95),
      });
    }

    // Measure the hit event separately. Each sample targets the center
    // pig's weak point at full face detail, without a render or audio call.
    const target = zone(near.bs[1]);
    const hits = [];
    for (let i = -10; i < 50; i++) {
      const start = performance.now();
      mark(1, target.x, target.y, target.z, true);
      if (i >= 0) hits.push(performance.now() - start);
    }
    const gl = render.getContext();
    if (gl.getError() !== gl.NO_ERROR)
      throw Error("WebGL error while profiling");
    return {
      buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      rows,
      hit: {
        meanMs: mean(hits),
        medianMs: percentile(hits, 0.5),
        p95Ms: percentile(hits, 0.95),
      },
    };
  });
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "WebKit",
    browser.version(),
    "· 844 × 390 touch · buffer",
    report.buffer.join(" × "),
  );
  console.log("60 frames per view · HUD + draw submission · no GPU wait");
  console.table(report.rows);
  console.log("50 isolated hits at close range", report.hit);
} finally {
  await browser?.close();
  await server.close();
}
