// Run from the game checkout. Pass one or two source checkouts as arguments.
// Only these temporary Vite builds expose scene controls.
import { winterScene } from "./bench-winter.mjs";
import { build, preview } from "vite";
import { chromium, webkit } from "playwright";
import { silenceOutput } from "./silent-audio.mjs";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
const winter = !!process.env.WINTER;
const roots = process.argv.slice(2).map((p) => resolve(p));
if (!roots.length) roots.push(process.cwd());
if (process.env.CAPTURE) mkdirSync(process.env.CAPTURE, { recursive: true });
const reference = new Map();
const scratch = mkdtempSync(join(tmpdir(), "classic-"));
const servers = [];
const engine = process.env.BROWSER === "chromium" ? chromium : webkit;
let browser;
try {
  for (const [i, root] of roots.entries()) {
    // Older checkouts keep all farm modules beside main.ts.
    const departure = existsSync(join(root, "src/farm/barn/departure.ts"))
      ? "./farm/barn/departure"
      : "./departure";
    const outDir = join(scratch, String(i));
    await build({
      root,
      logLevel: "error",
      build: { outDir },
      plugins: [
        {
          name: "classic-bench",
          enforce: "pre",
          transform(code, id) {
            // Keep Three's UUID allocation off the visual random stream. Packing
            // a mesh directly creates fewer temporary geometries and hence IDs.
            if (id.endsWith("/three/build/three.core.js")) {
              const start = code.indexOf("function generateUUID()");
              const end = code.indexOf("\n}", start);
              if (start < 0 || end < 0)
                throw Error("Three UUID helper changed");
              return (
                code.slice(0, start) +
                "let idSeed=91;function idRandom(){return (idSeed=idSeed*16807%2147483647)/2147483647}\n" +
                code
                  .slice(start, end)
                  .replaceAll("Math.random()", "idRandom()") +
                code.slice(end)
              );
            }
            if (id === join(root, "src/main.ts"))
              return (
                code +
                `\nimport {Departure} from "${departure}";` +
                "\nwindow.bench={Game,render,draw,ready,setEdition,hud,drawSmoke," +
                (code.includes("prepareWinter") ? "prepareWinter," : "") +
                (winter
                  ? `winterScene:(name)=>(${winterScene})(name,Game,Departure)`
                  : "") +
                "};"
              );
          },
        },
      ],
    });
    servers.push(
      await preview({
        root,
        logLevel: "error",
        build: { outDir },
        preview: { host: "127.0.0.1", port: 5190 + i },
      }),
    );
  }
  browser = await engine.launch(
    engine === chromium ? { args: ["--enable-unsafe-swiftshader"] } : {},
  );
  for (let run = 0; run < Number(process.env.RUNS || 1); run++) {
    for (let j = 0; j < servers.length; j++) {
      const index = run % 2 ? servers.length - 1 - j : j;
      const server = servers[index];
      const mobile = !process.env.DESKTOP;
      const page = await browser.newPage({
        viewport: mobile
          ? { width: 844, height: 390 }
          : { width: 960, height: 540 },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: mobile ? 3 : 1,
      });
      const errors = [];
      await page.addInitScript(silenceOutput);
      page.on("pageerror", (e) => errors.push(String(e)));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text().slice(0, 250));
      });
      await page.addInitScript(() => {
        let seed = 237;
        window.resetRandom = () => (seed = 511);
        Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        window.nextFrame = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = () => 0;
        window.images = [];
        const create = document.createElementNS.bind(document);
        document.createElementNS = (ns, name, ...rest) => {
          const el = create(ns, name, ...rest);
          if (name === "img") {
            window.images.push(el);
            el.loaded = new Promise((res, rej) => {
              el.addEventListener("load", () => res(el.decode()), {
                once: true,
              });
              el.addEventListener("error", () => rej(Error(el.src)), {
                once: true,
              });
            });
          }
          return el;
        };
      });
      await page.goto(server.resolvedUrls.local[0], {
        waitUntil: "domcontentloaded",
      });
      const loading = await page.evaluate(async (winterOnly) => {
        const { Game, render, draw, ready, setEdition } = window.bench;
        await ready;
        await window.bench.prepareWinter?.();
        await document.fonts.ready;
        const gl = render.getContext();
        const pixel = new Uint8Array(4);
        window.fence = () =>
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        const textures = () =>
          Promise.all(window.images.filter((i) => i.src).map((i) => i.loaded));
        await textures();
        const classicMenu = document.body.dataset.edition === "classic";
        setEdition("winter");
        const winter = new Game("winter");
        draw(winter, true, 1 / 60);
        window.fence();
        const menu = performance.now();
        if (!classicMenu && window.images.some((i) => i.src.includes("fair-")))
          throw Error("Winter requested a Classic texture");
        document.body.dataset.state = "play";
        document.querySelector("#panel").hidden = true;
        const start = performance.now();
        if (winterOnly) {
          draw(winter, false, 1 / 60);
          window.fence();
          render.info.autoReset = false;
          return {
            menu,
            firstFight: performance.now() - start,
            size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          };
        }
        setEdition("classic");
        const g = new Game("classic");
        g.beginFeeding("car");
        const setup = performance.now() - start;
        await textures();
        const decoded = performance.now() - start;
        draw(g, false, 1 / 60);
        window.fence();
        const classic = performance.now() - start;
        render.info.autoReset = false;
        const fair = window.images.filter((i) => i.src.includes("fair-"));
        // The procedural field no longer uses the old corn billboard.
        // Check the five actual maps, including when comparing older builds.
        for (const map of ["vista", "soil", "grass", "foliage", "barnskin"]) {
          if (!fair.some((img) => img.src.includes("fair-" + map)))
            throw Error("Missing Classic image " + map);
        }
        return {
          menu,
          setup,
          decoded,
          classic,
          size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          images: fair.length,
        };
      }, winter);
      console.log(JSON.stringify({ index, run, loading }));
      const scenes = (
        process.env.SCENES ||
        (winter
          ? "menu,winter,near,turn,away,tree,timber,roll,wave,gun1,gun2,gun3,gun4,gun5,quiet,santa,barn,gate,road,switch,return"
          : "car,yard,barn,window,away,classic,turn,roll,wave,near,dusk,night,reaction,winter,return")
      ).split(",");
      for (const name of scenes) {
        const { png, ...row } = await page.evaluate(
          async ({ name, frames, warm, capture, mobile }) => {
            const { Game, render, draw, setEdition, hud, drawSmoke } =
              window.bench;
            window.resetRandom();
            const g = window.bench.winterScene
              ? window.bench.winterScene(name)
              : new Game(name === "winter" ? "winter" : "classic");
            setEdition(g.edition);
            if (!window.bench.winterScene) {
              if (name === "car") {
                g.beginFeeding("car");
                g.feeding.arrival.time = 3;
              }
              if (name === "yard" || name === "barn" || name === "window")
                g.beginFeeding();
              if (name === "barn")
                Object.assign(g.p, {
                  x: 15.36,
                  z: -4.87,
                  pitch: -0.29,
                  yaw: 0.31,
                });
              if (name === "window")
                Object.assign(g.p, { x: 17, z: -10, pitch: 0.42, yaw: 1.88 });
              if (name === "away") g.p.yaw = Math.PI;
              if (name === "near") g.p.z = 12;
              if (name === "roll") g.bs[1].act = "Roll";
              if (name === "wave") g.bs[0].act = "Shockwave";
            }
            const phase =
              name === "night" ? 1 : name === "dusk" ? 0.69 : undefined;
            const frame = (i) => {
              const t = i / 60;
              g.t = 2 + t;
              if (g.feeding) g.feeding.time = 3 + t;
              if (name === "car") g.feeding.arrival.time = 3 + t;
              if (name === "turn") g.p.yaw = 0.36 + 1.6 * t;
              if (name === "roll") g.bs[1].time = 0.4 + t;
              if (name === "wave") g.bs[0].time = 0.4 + t;
              render.info.reset();
              if (name !== "menu") {
                hud(g, mobile, 0, 0);
                drawSmoke(g);
              }
              const cut =
                name === "reaction"
                  ? { active: true, cast: [0, 2], frame: 30 + i }
                  : undefined;
              draw(g, name === "menu", 1 / 60, cut, phase);
            };
            frame(-warm - 1);
            await Promise.all(
              window.images.filter((i) => i.src).map((i) => i.loaded),
            );
            for (let i = -warm; i < 0; i++) frame(i);
            frame(0);
            const gl = render.getContext();
            const pixels = new Uint8Array(
              gl.drawingBufferWidth * gl.drawingBufferHeight * 4,
            );
            const fingerprint = async () => {
              gl.readPixels(
                0,
                0,
                gl.drawingBufferWidth,
                gl.drawingBufferHeight,
                gl.RGBA,
                gl.UNSIGNED_BYTE,
                pixels,
              );
              return Array.from(
                new Uint8Array(await crypto.subtle.digest("SHA-256", pixels)),
                (x) => x.toString(16).padStart(2, "0"),
              ).join("");
            };
            const png = capture ? render.domElement.toDataURL() : null;
            const hash = await fingerprint();
            const { triangles, calls } = render.info.render;
            const start = performance.now();
            for (let i = 1; i <= frames; i++) {
              await new Promise(window.nextFrame);
              frame(i);
            }
            window.fence();
            const elapsed = performance.now() - start;
            const last = frames ? await fingerprint() : hash;
            return {
              name,
              triangles,
              calls,
              hash,
              last,
              png,
              frames,
              elapsed,
              fps: frames ? (1000 * frames) / elapsed : null,
            };
          },
          {
            name,
            mobile,
            frames: Number(process.env.FRAMES ?? 12),
            warm: Number(process.env.WARM ?? 3),
            capture: !!process.env.CAPTURE && run === 0,
          },
        );
        if (png)
          writeFileSync(
            join(process.env.CAPTURE, index + "-" + name + ".png"),
            Buffer.from(png.split(",")[1], "base64"),
          );
        console.log(JSON.stringify({ index, run, ...row }));
        const key = run + "/" + name;
        const fingerprint = row.hash + row.last;
        if (reference.has(key) && reference.get(key) !== fingerprint)
          errors.push("Pixel mismatch in " + name);
        reference.set(key, fingerprint);
      }
      await page.close();
      if (errors.length) throw Error(errors.join("\n"));
    }
  }
} finally {
  await browser?.close();
  for (const s of servers) await s.close();
  rmSync(scratch, { recursive: true, force: true });
}
