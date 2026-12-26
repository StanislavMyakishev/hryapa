import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";
test.setTimeout(120_000);
test.use({ launchOptions: { args: ["--enable-unsafe-swiftshader"] } });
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
      await page.locator("#how").click();
      await expect(page.locator("#info")).toContainText("Break the gold spots");
      await expect(page.locator("#info")).toContainText("14 m");
      await expect(page.locator("#info")).toContainText(
        touch ? "tap SPIN" : "press E",
      );
      await page.locator("#ok").click();
      await expect(page.locator("#ammo")).toHaveText("6 / 6");
      if (touch) {
        await page.screenshot({ path: "/tmp/phone.png" });
        const client = await page.context().newCDPSession(page);
        const send = (type: any, touchPoints: any[]) =>
          client.send("Input.dispatchTouchEvent", { type, touchPoints });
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
        await page.locator("#pause").tap();
      } else {
        await page.keyboard.down("KeyD");
        await page.mouse.move(500, 326);
        await page.mouse.down();
        await expect(page.locator("#ammo")).not.toHaveText("6 / 6");
        await page.mouse.up();
        await page.keyboard.up("KeyD");
        await page.keyboard.press("Escape");
      }
      await expect(page.locator("h2")).toHaveText("PAUSED");
      await page.locator("#ok").click();
      await expect(page.locator("body")).toHaveAttribute("data-state", "play");
      await page.keyboard.press("KeyP");
      await page.locator("#back").click();
      await expect(
        page.getByRole("button", { name: "Winter Edition" }),
      ).toBeVisible();
      const classic = page.getByRole("button", { name: "Classic" });
      if (touch) await classic.tap();
      else await classic.click();
      await expect(page.locator("body")).toHaveAttribute(
        "data-edition",
        "classic",
      );
      await expect(page.locator("#coins")).toHaveText("0 / 3");
      await expect(page.locator("#ammo")).toHaveText("6 / 6");
      expect(errors).toEqual([]);
      await page.close();
    },
  );
