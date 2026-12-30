import { chromium } from "playwright";
import assert from "node:assert/strict";

// Walk straight from Skip Intro to Stas. No attack, damage or position overrides.
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 667, height: 375 }
        : { width: 960, height: 540 },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: mobile ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      let frames = [],
        clock = performance.now();
      window.requestAnimationFrame = (f) => frames.push(f);
      window.advance = (n) => {
        for (let i = 0; i < n; i++) {
          const pending = frames;
          frames = [];
          clock += 100;
          for (const f of pending) f(clock);
        }
      };
    });
    await page.goto(process.env.GAME_URL || "http://127.0.0.1:5181");
    await page.waitForFunction(
      () => document.body.style.visibility !== "hidden",
      null,
      { polling: 100 },
    );
    await page.evaluate(async () => {
      const loaded = (path) =>
        performance
          .getEntriesByType("resource")
          .find((r) => new URL(r.name).pathname === path).name;
      const { scene, render, cam } = await import(loaded("/src/farm/view.ts"));
      const { Game } = await import(loaded("/src/farm/sim.ts"));
      window.previewCount = 0;
      const shot = Game.prototype.shot;
      Game.prototype.shot = function (preview) {
        if (preview) {
          window.previewCount++;
          window.fight = this;
        }
        return shot.call(this, preview);
      };
      window.fieldOfView = () => cam.fov;
      window.corner = () => {
        // Read in the same frame, before the browser clears the back buffer.
        const gl = render.getContext();
        const pixel = new Uint8Array(4);
        // A dark tree can cover the upper left at the end of the approach.
        const luminance = (x, y) => {
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
          return pixel[0] + pixel[1] + pixel[2];
        };
        const right = gl.drawingBufferWidth - 6;
        const top = gl.drawingBufferHeight - 6;
        return Math.max(
          luminance(5, top),
          luminance(right, top),
          luminance(5, 5),
          luminance(right, 5),
        );
      };
      window.plate = () =>
        scene.getObjectsByProperty("name", "Throat target")[1].visible;
      window.spinRing = () =>
        scene.children.some(
          (m) =>
            m.visible &&
            m.geometry?.type === "RingGeometry" &&
            m.scale.x === 7 &&
            m.material.color.getHex() === 0xffc13e,
        );
      const hog = scene.children.flatMap(
        (n) => n.getObjectByName("hog") || [],
      )[1];
      window.shoulders = () =>
        [0, 1, 2, 3].map(
          (i) => hog.skeleton.getBoneByName("upper" + i).rotation.z,
        );
      // Reject from the first request. A native lock during the intro can
      // otherwise finish asynchronously after the simulated Skip Intro.
      if (!matchMedia("(pointer:coarse)").matches) {
        window.lockRequests = 0;
        render.domElement.requestPointerLock = () => {
          window.lockRequests++;
          return Promise.reject(new DOMException("Lock unavailable"));
        };
      }
      advance(2);
      document.getElementById("classic").click();
      advance(1);
      document.getElementById("pause").click();
      document.getElementById("restart").click();
      advance(1);
    });
    if (!mobile)
      assert.equal(await page.evaluate(() => window.lockRequests), 2);
    const touch = mobile ? await page.context().newCDPSession(page) : null;
    const move = async (direction) => {
      if (!touch) {
        if (direction) await page.keyboard.down(direction > 0 ? "w" : "s");
        else await page.keyboard.up("w");
        return;
      }
      const stick = await page.locator("#stick").boundingBox();
      const x = stick.x + stick.width / 2,
        y = stick.y + stick.height / 2;
      if (direction) {
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchStart",
          touchPoints: [{ x, y }],
        });
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [{ x, y: y - 44 * direction }],
        });
      } else
        await touch.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
    };
    await move(1);
    if (!mobile)
      assert.equal(await page.evaluate(() => window.lockRequests), 3);
    await page.evaluate(() => advance(26));
    await move(0);
    const [masked, previews] = await page.evaluate(() => {
      window.previewCount = 0;
      advance(5);
      return [corner(), window.previewCount];
    });
    assert.equal(
      previews,
      5,
      "The front sight and HUD share one ray per frame",
    );
    assert(masked < 15, "Fisheye masks the corner");
    assert.equal(await page.evaluate(() => fieldOfView()), mobile ? 86 : 94);
    assert.equal(await page.evaluate(() => plate()), false);
    const warning = page.locator("#warning");
    assert(await page.evaluate(() => spinRing()));
    assert(await warning.isHidden());
    assert(await page.locator("#notice").isHidden());
    const hp = async () => Number(await page.locator("#hp").textContent());
    const before = await hp();
    const open = await page.evaluate(() => {
      document.getElementById("pause").click();
      document.getElementById("fisheye").click();
      advance(12);
      document.getElementById("ok").click();
      advance(1);
      return corner();
    });
    assert(open > 30, "Disabling fisheye reveals the farm in the corners");
    assert.equal(await page.evaluate(() => fieldOfView()), 72);
    assert.equal(await page.locator("#hud[data-mounted]").count(), 1);
    assert.equal(await hp(), before);
    assert(await page.evaluate(() => spinRing()));
    assert(await warning.isHidden());
    if (mobile) await move(-1);
    await page.evaluate(() => advance(8));
    if (mobile) await move(0);
    const limbs = await page.evaluate(() => shoulders());
    assert(!(await page.evaluate(() => spinRing())));
    assert(await warning.isHidden());
    assert(
      limbs.every((z, i) => (i < 2 ? z < -1 : z > 1)),
      "All four hooves should swing out",
    );
    await page.evaluate(() => advance(10));
    assert.equal(await hp(), before - (mobile ? 0 : 10));
    if (!mobile) assert(await page.locator("#distance").isVisible());
    assert.equal(await warning.textContent(), "");
    assert(
      (await page.evaluate(() => shoulders())).every((z) => Math.abs(z) < 0.3),
    );
    assert.equal(await page.evaluate(() => plate()), true);
    await page.evaluate(() => advance(11));
    assert.equal(await page.evaluate(() => plate()), false);
    if (!mobile) {
      assert.equal(await page.evaluate(() => document.fullscreenElement), null);
      await page.mouse.move(400, 270);
      const yaw = await page.evaluate(() => fight.p.yaw);
      await page.mouse.move(650, 270);
      assert(
        (await page.evaluate(() => fight.p.yaw)) - yaw > 0.5,
        "Look without clicking after Skip Intro",
      );
      assert.equal(await page.evaluate(() => fight.shotsFired), 0);
    }
    assert.deepEqual(errors, []);
    console.log(mobile ? "Touch retreat" : "Desktop knockback", "passed");
    await page.close();
  }
} finally {
  await browser.close();
}
