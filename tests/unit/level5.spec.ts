import { test, expect } from "@playwright/test";
import { glassForOrder, section } from "../../src/level5/cream-glass";
import { CreamShift } from "../../src/level5/cream-shift";
import { bestScore, finishRun } from "../../src/level5/level5-records";

test("the counter gives exactly 45 seconds and grades the final pour once", () => {
  const shift = new CreamShift();
  for (let i = 0; i < 45 * 60 - 75; i++) shift.step();
  shift.flow = 0.32;
  shift.pressing = true;
  for (let i = 0; i < 74; i++) shift.step();
  expect(shift.time).toBe(1 / 60);
  expect(shift.tips).toBe(0);
  shift.step();
  expect(shift.time).toBe(0);
  expect(shift.tips).toBe(10);
  shift.step();
  expect(shift.tips).toBe(10);
});

test("every glass clears the jet and has an achievable perfect pour", () => {
  const glasses = new Set<number>();
  for (let order = 0; order <= 10; order++) {
    const glass = glassForOrder(order);
    glasses.add(glass);
    let clearance = Infinity;
    for (let i = 0; i <= 128; i++) {
      const { radius, center } = section(glass, i / 128);
      clearance = Math.min(clearance, radius - 0.025 - Math.abs(center));
    }
    expect(clearance).toBeGreaterThan(0.097);
    let perfect = 0;
    for (let hold = 1; hold <= 120; hold++) {
      const shift = new CreamShift();
      shift.orders = order;
      shift.flow = 0.32;
      shift.pressing = true;
      for (let i = 0; i < hold; i++) shift.step();
      shift.pressing = false;
      for (let i = 0; i < 36; i++) shift.step();
      if (shift.earned === 10) perfect++;
    }
    expect(
      perfect,
      "perfect release frames for glass " + glass,
    ).toBeGreaterThanOrEqual(2);
  }
  expect(glasses.size).toBe(11);
});

test("records survive replays without storage and ties do not win", () => {
  const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("storage disabled");
    },
  });
  try {
    expect(finishRun("pie-shift", 0).improved).toBe(false);
    expect(finishRun("pie-shift", 12).improved).toBe(true);
    expect(finishRun("cream-counter", 75).best).toBe(75);
    expect(finishRun("pie-shift", 12).improved).toBe(false);
    expect(finishRun("pie-shift", 8).best).toBe(12);
    expect(finishRun("pie-shift", 13).improved).toBe(true);
    expect(bestScore("cream-counter")).toBe(75);
  } finally {
    if (storage) Object.defineProperty(globalThis, "localStorage", storage);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
