import { launchOptions } from "../support/chromium.mjs";
import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

// Step both opening volleys between real inputs. Otherwise a hit can
// extinguish the cigarette while Playwright is finding the second touch.
async function controlFrames(page: import("@playwright/test").Page) {
  await page.evaluate(
    () =>
      new Promise<void>((ready) => {
        const next = requestAnimationFrame.bind(window);
        let frames: FrameRequestCallback[] = [];
        window.requestAnimationFrame = (fn) => frames.push(fn);
        next((time) => {
          Object.assign(window, {
            resumeFrames() {
              window.requestAnimationFrame = next;
              for (const fn of frames) next(fn);
              frames = [];
            },
            advance(count: number) {
              for (let i = 0; i < count; i++) {
                const pending = frames;
                frames = [];
                time += 100;
                for (const fn of pending) fn(time);
              }
            },
          });
          ready();
        });
      }),
  );
  return (count: number) =>
    page.evaluate(
      (n) => (window as Window & { advance(count: number): void }).advance(n),
      count,
    );
}
test.setTimeout(300_000);
test.use({ launchOptions });
for (const touch of [false, true])
  test(
    touch ? "mobile touch controls" : "desktop mouse and keyboard",
    async ({ browser }) => {
      const page = await browser.newPage({
        viewport: touch
          ? { width: 844, height: 390 }
          : { width: 1000, height: 650 },
        hasTouch: touch,
        isMobile: touch,
      });
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      await page.goto(
        process.env.GAME_URL ??
          (touch
            ? (process.env.PREVIEW_URL ?? "http://127.0.0.1:4173")
            : pathToFileURL(process.cwd() + "/Triple Trouble.html").href),
      );
      await expect(page).toHaveTitle("Triple Trouble");
      await page.locator("#farm-loading").waitFor({ state: "detached" });
      const fullscreen = page.locator("#fullscreen");
      await expect(fullscreen).toBeVisible();
      const subtitle = page.locator(".violent");
      const piglets = page.locator(".classic-subtitle");
      await expect(subtitle).toBeHidden();
      await expect(piglets).toBeVisible();
      if (!touch) {
        await page.locator("#classic").hover();
        await expect(subtitle).toBeHidden();
        await expect(piglets).toBeVisible();
        await page.locator("#start").hover();
        await expect(subtitle).toBeVisible();
        await expect(piglets).toBeHidden();
        await page.mouse.move(0, 0);
        await expect(piglets).toBeVisible();
        await page.locator("#classic").focus();
        await expect(subtitle).toBeHidden();
        await page.keyboard.press("Tab");
        await expect(subtitle).toBeVisible();
      }
      const toggle = () => (touch ? fullscreen.tap() : fullscreen.click());
      const counter = page.locator("#fps");
      const fpsButton = page.locator("#fps-toggle");
      const quality = page.locator("#fps-quality");
      const expectQuality = async () => {
        await expect(quality).toBeVisible({ timeout: 15000 });
        await expect(quality).toHaveText(
          /^AUTO ([45] · 100|3 · 90|2 · 80|1 · 70)%$/,
        );
      };
      await expect(counter).toBeHidden();
      await page.keyboard.press("f");
      await expect(counter).toBeVisible();
      await expect(quality).toBeHidden();
      await expect(fpsButton).toHaveAttribute("aria-pressed", "true");
      await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
      await toggle();
      await expect(fullscreen).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(
        true,
      );
      await toggle();
      await expect(fullscreen).toHaveAttribute("aria-pressed", "false");
      if (page.url().startsWith("file:")) {
        await expect(page.locator('link[rel="manifest"]')).toHaveCount(0);
        await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
          "href",
          /^data:image/,
        );
      } else {
        const manifestUrl = await page
          .locator('link[rel="manifest"]')
          .evaluate((link: HTMLLinkElement) => link.href);
        const manifest = await (await page.request.get(manifestUrl)).json();
        expect(manifest).toMatchObject({
          name: "Triple Trouble",
          orientation: "landscape",
          display: "fullscreen",
        });
        for (const icon of manifest.icons) {
          expect(
            (await page.request.get(new URL(icon.src, manifestUrl).href)).ok(),
          ).toBe(true);
        }
      }
      const screenNote = page.locator("#screen-note");
      await page.evaluate(() =>
        document.dispatchEvent(new Event("fullscreenerror")),
      );
      await expect(screenNote).toBeVisible();
      const lens = page.getByRole("button", { name: "FISHEYE" });
      const how = page.getByRole("button", { name: "HOW TO PLAY" });
      const help = page.locator("#pause-help");
      const openHelp = async () => {
        await expect(page.locator("#panel-title")).toHaveText("PAUSED");
        await expect(page.locator("#info")).toBeHidden();
        await expect(help).toBeHidden();
        if (touch) await how.tap();
        else await how.click();
        await expect(help).toBeVisible();
        await expect(page.locator("#ok")).toBeHidden();
        await expect(page.locator("body")).toHaveAttribute(
          "data-state",
          "pause",
        );
        await expect(page.locator("#help-back")).toBeInViewport();
      };
      const closeHelp = async () => {
        if (touch) await page.locator("#help-back").tap();
        else await page.keyboard.press("Escape");
        await expect(help).toBeHidden();
        await expect(how).toBeVisible();
        await expect(page.locator("#ok")).toHaveText("RESUME");
        await expect(page.locator("body")).toHaveAttribute(
          "data-state",
          "pause",
        );
      };
      await expect(how).toBeHidden();
      const winterFrames = await controlFrames(page);
      await page.locator("#start").click();
      await winterFrames(1);
      await expect(screenNote).toHaveJSProperty("hidden", true);
      await expect(page.locator("#control-tip")).toContainText(
        touch ? "Left pad" : "WASD",
      );
      const arsenal = page.locator("#arsenal");
      const pause = page.locator("#pause");
      const expectFight = async (edition: "winter" | "classic") => {
        await expect(page.locator("#slot-hud")).toBeHidden();
        await expect(pause).toBeVisible({ visible: touch });
        await expect(page.locator("body")).toHaveAttribute(
          "data-edition",
          edition,
        );
        await expect(page.locator("#ammo")).toHaveText("6 / 6");
        await expect(page.locator("#ammo")).toBeHidden();
        await expect(page.locator("#hud")).toHaveAttribute(
          "data-phase",
          "fight",
        );
        await expect(page.locator("#bosses .boss:visible")).toHaveCount(3);
        await expect(page.locator("#hud")).not.toContainText(/PIGS \d/);
        if (edition === "winter") {
          await expect(arsenal).toBeVisible();
          await expect(arsenal).toContainText("REVOLVER");
        } else await expect(arsenal).toBeHidden();
        await expect(page.locator("#ember")).toBeVisible({
          visible: edition === "winter",
        });
      };
      const client = touch ? await page.context().newCDPSession(page) : null;
      const send = (
        type: "touchStart" | "touchMove" | "touchEnd",
        touchPoints: { id: number; x: number; y: number }[],
      ) => client!.send("Input.dispatchTouchEvent", { type, touchPoints });
      const smoke = page.locator("#smoke");
      const light = () => (touch ? smoke.tap() : page.keyboard.press("KeyC"));
      const expectHand = async (phase: string, left: string) => {
        await expect(smoke).toHaveAttribute("data-phase", phase);
        await expect(smoke).toHaveAttribute("data-left", left);
      };
      const checkCigarette = async (
        edition: "winter" | "classic",
        advance: (frames: number) => Promise<void>,
      ) => {
        await expect(smoke).toHaveAttribute("data-lit", "false");
        await light();
        await advance(1);
        await expect(smoke).toHaveAttribute("data-lit", "true");
        await expect(smoke).toHaveAttribute("data-phase", "lighting");
        await advance(28);
        await expectHand("hold", "3");
        expect(
          await smoke.evaluate((button) =>
            ["::before", "::after"].map(
              (part) => getComputedStyle(button, part).content,
            ),
          ),
        ).toEqual(["none", "none"]);
        await expect(page.locator("#ember")).toBeVisible({
          visible: edition === "winter",
        });
        if (touch) {
          const { x, y, width, height } = (await smoke.boundingBox())!;
          const pad = { id: 1, x: 110, y: 303 };
          const dodge = { ...pad, x: 70 };
          await send("touchStart", [pad]);
          await send("touchMove", [dodge]);
          await send("touchStart", [
            dodge,
            { id: 2, x: x + width / 2, y: y + height / 2 },
          ]);
        } else {
          await page.keyboard.down("KeyA");
          await page.keyboard.down("KeyC");
        }
        await advance(8);
        await expectHand("puff", "2");
        if (touch) await send("touchEnd", []);
        else {
          await page.keyboard.up("KeyC");
          await page.keyboard.up("KeyA");
        }
        await advance(7);
        await expectHand("hold", "2");
        await expect(page.locator("#ammo")).toHaveText("6 / 6");
      };
      await expectFight("winter");
      await expect(page.locator("#cross span")).toBeHidden();
      await expect(page.locator("#sights")).toBeVisible({ visible: touch });
      await expect(page.locator("#hud[data-mounted]")).toBeVisible();
      await checkCigarette("winter", winterFrames);
      await page.evaluate(() =>
        (window as Window & { resumeFrames(): void }).resumeFrames(),
      );
      await expect(fullscreen).toBeHidden();
      if (touch) await arsenal.tap();
      else await page.keyboard.press("2");
      await expect(arsenal).toContainText("CANDY");
      await expect(page.locator("#ammo")).toBeVisible();
      await page.keyboard.press("1");
      await expect(arsenal).toContainText("REVOLVER");
      await expect(page.locator("#ammo")).toBeHidden();
      await expect(page.locator("#fps-now")).toHaveText(/^\d+$/);
      await expectQuality();
      const weaponBox = (await arsenal.boundingBox())!;
      expect((await counter.boundingBox())!.y).toBeGreaterThan(
        weaponBox.y + weaponBox.height,
      );
      await page.keyboard.press("f");
      await expect(counter).toBeHidden();
      expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(
        false,
      );
      if (touch) {
        await page.screenshot({ path: "/tmp/phone.png" });
        const move = { id: 1, x: 110, y: 303 };
        await send("touchStart", [move]);
        await send("touchMove", [{ ...move, x: 150 }]);
        await send("touchStart", [
          { ...move, x: 150 },
          { id: 2, x: 760, y: 310 },
        ]);
        await send("touchMove", [
          { ...move, x: 150 },
          { id: 2, x: 650, y: 280 },
        ]);
        await expect(page.locator("#ammo")).not.toHaveText("6 / 6");
        await send("touchEnd", []);
        await expect
          .poll(() => page.evaluate(() => visualViewport?.scale))
          .toBe(1);
        await page.locator("#fire").tap();
        await page.locator("#fire").tap();
        expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
        await pause.tap();
      } else {
        await page.keyboard.down("KeyD");
        await page.mouse.move(500, 326);
        await page.mouse.down();
        await expect(page.locator("#ammo")).not.toHaveText("6 / 6");
        await page.mouse.up();
        await page.keyboard.up("KeyD");
        await page.keyboard.press("Escape");
      }
      await openHelp();
      await expect(help).toContainText("Break the gold spots");
      await expect(help).toContainText("14 m");
      await expect(help).toContainText("VIOLENT NIGHT");
      await expect(help).not.toContainText(/HOG SPIN|coins|2× damage/i);
      await closeHelp();
      await expect(lens).toBeInViewport();
      await expect(lens).toHaveAttribute("aria-pressed", "true");
      if (touch) await lens.tap();
      else await lens.click();
      await expect(lens).toHaveAttribute("aria-pressed", "false");
      await expect(fullscreen).toBeVisible();
      await (touch ? fpsButton.tap() : fpsButton.click());
      await expect(fpsButton).toHaveAttribute("aria-pressed", "true");
      await page.locator("#ok").click();
      await expect(page.locator("body")).toHaveAttribute("data-state", "play");
      await expect(counter).toBeVisible();
      await page.keyboard.press("f");
      await page.keyboard.press("KeyP");
      await page.locator("#back").click();
      await expect(
        page.getByRole("button", { name: "Winter Edition" }),
      ).toBeVisible();
      const classic = page.getByRole("button", { name: "Classic" });
      if (touch) await classic.tap();
      else await classic.click();
      await expect(page.locator("#arrival")).toBeVisible();
      await page.keyboard.press("f");
      await expectQuality();
      await page.keyboard.press("f");
      await expect(smoke).toBeHidden();
      if (touch) await page.locator("#skip-trip").tap();
      else await page.keyboard.press("Space");
      await expect(page.locator("#hud")).toHaveAttribute(
        "data-phase",
        "feeding",
        { timeout: 15_000 },
      );
      await expect(smoke).toBeVisible();
      await expect(page.locator("#ammo")).toBeHidden();
      const tasks = page.locator("#day-list");
      await expect(tasks).toBeVisible();
      await expect(tasks.locator("li")).toHaveCount(4);
      await expect(tasks).toContainText("Shooting range");
      await expect(tasks).toContainText("Feed the pigs");
      await expect(tasks).toContainText("Fix the bike");
      await expect(tasks).toContainText("Sweep the barn");
      await expect(page.locator("#objective-step")).toBeHidden();
      await expect(page.locator("#notice")).toBeHidden();
      const tip = page.locator("#control-tip");
      await expect(tip).toContainText(touch ? "Left pad" : "WASD");
      const { width, height } = page.viewportSize()!;
      const goal = (await tasks.boundingBox())!;
      expect(goal.x + goal.width).toBeGreaterThan(width * 0.9);
      expect(goal.y).toBeLessThan(height * 0.1);
      const hint = (await tip.boundingBox())!;
      expect(Math.abs(hint.x + hint.width / 2 - width / 2)).toBeLessThan(1);
      expect(hint.y).toBeGreaterThan(goal.y + goal.height);
      await expect(page.locator("#slot-hud")).toBeHidden();
      await expect(pause).toBeVisible({ visible: touch });
      if (touch) {
        await expect(pause).toHaveAccessibleName("Pause");
        await expect(pause).toHaveText("");
        const icon = (await pause.locator("svg").boundingBox())!;
        expect(icon.x).toBeLessThan(width * 0.1);
        expect(icon.y).toBeLessThan(height * 0.1);
        await pause.tap();
      } else await page.keyboard.press("KeyP");
      await openHelp();
      await expect(help).toContainText("Check the barn.");
      await expect(help).not.toContainText(/apples|basket/i);
      await expect(help).not.toContainText("VIOLENT NIGHT");
      await closeHelp();
      // The lens choice carries across the two editions.
      await expect(lens).toBeInViewport();
      await expect(lens).toHaveAttribute("aria-pressed", "false");
      await expect(lens).toContainText("OFF");
      if (touch) await lens.tap();
      else await lens.click();
      await expect(lens).toHaveAttribute("aria-pressed", "true");
      const skip = page.getByRole("button", { name: "SKIP INTRO" });
      const advance = await controlFrames(page);
      if (touch) await skip.tap();
      else await skip.click();
      // Step off the line of the opening jet before lighting up.
      if (touch) {
        await send("touchStart", [{ id: 1, x: 110, y: 303 }]);
        await send("touchMove", [{ id: 1, x: 70, y: 303 }]);
      } else await page.keyboard.down("KeyA");
      await advance(12);
      await expectFight("classic");
      await expect(tasks).toBeHidden();
      await expect(page.locator("#warning")).toBeHidden();
      await expect(page.locator("#notice")).toBeHidden();
      await expect(page.locator("#control-tip")).toBeHidden();
      await expect(page.locator("#objective")).toBeHidden();
      await expect(page.locator("#hud[data-mounted]")).toBeVisible();
      await expect(page.locator("#cross span")).toBeHidden();
      await expect(page.locator("#sights")).toBeVisible({ visible: touch });
      if (!touch) {
        await expect(smoke).toBeHidden();
        await expect(page.locator("#bosses")).toHaveCSS("opacity", "0");
        await page.keyboard.press("KeyH");
        await advance(1);
        await expect(page.locator("#bosses")).toHaveCSS("opacity", "1");
      }
      await expect(smoke).toBeVisible({ timeout: 15_000 });
      if (touch) await send("touchEnd", []);
      else await page.keyboard.up("KeyA");
      await expect(page.locator("#coins, #wallet")).toHaveCount(0);
      await checkCigarette("classic", advance);
      // Spend three rounds, then interrupt the first insertion with a tap.
      // The short press closes the drum without firing another shot.
      const ammo = page.locator("#ammo");
      if (touch) {
        const { x, y, width, height } = (await page
          .locator("#fire")
          .boundingBox())!;
        await send("touchStart", [
          { id: 1, x: x + width / 2, y: y + height / 2 },
        ]);
      } else {
        await page.mouse.move(400, 200);
        await page.mouse.down();
      }
      await advance(8);
      if (touch) await send("touchEnd", []);
      else await page.mouse.up();
      await expect(ammo).toHaveText("3 / 6");
      if (touch) await page.locator("#reload").tap();
      else await page.keyboard.press("KeyR");
      await advance(7);
      await expect(ammo).toHaveText("RELOADING");
      await expect(page.locator("#warning")).toBeHidden();
      if (touch) await page.locator("#fire").tap();
      else await page.mouse.click(400, 200);
      await advance(5);
      await expect(ammo).toHaveText("RELOADING");
      await advance(3);
      await expect(ammo).toHaveText("4 / 6");
      // Reload again. A quick follow-up click during extraction must not
      // close the cylinder after the fifth round.
      if (touch) await page.locator("#reload").tap();
      else await page.keyboard.press("KeyR");
      await advance(1);
      if (touch) await page.locator("#fire").tap();
      else await page.mouse.click(400, 200);
      await advance(19);
      await expect(ammo).toHaveText("6 / 6");
      await expect(ammo).toBeHidden();
      await page.keyboard.press("KeyP");
      await openHelp();
      await expect(help).toContainText("Reload one round at a time");
      await expect(help).not.toContainText("VIOLENT NIGHT");
      await expect(help).not.toContainText("Back away");
      await closeHelp();
      await expect(lens).toHaveAttribute("aria-pressed", "true");
      await page.locator("#back").click();
      await expect(classic).toBeVisible();
      await expect(subtitle).toBeHidden();
      await expect(piglets).toBeVisible();
      expect(errors).toEqual([]);
      await page.close();
    },
  );
