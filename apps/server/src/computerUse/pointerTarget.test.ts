import { expect, it } from "@effect/vitest";
import { windowFor } from "./pointerEvents.ts";
import { captureToScreen, pointerTarget } from "./pointerTarget.ts";

it("keeps logical coordinates on displays above or left of the main display", () => {
  expect(
    pointerTarget(
      { x: -900, y: -400, width: 100, height: 40 },
      { x: -1000, y: -500, width: 500, height: 400 },
    ),
  ).toEqual([-850, -380]);
});

it("refuses off-window, empty and invalid pointer targets instead of clipping them to another control", () => {
  const window = { x: 100, y: 100, width: 400, height: 300 };
  for (const target of [
    null,
    { x: 100, y: 100, width: 0, height: 50 },
    { x: 480, y: 100, width: 100, height: 50 },
    { x: NaN, y: 100, width: 30, height: 30 },
    { x: 100, y: -100, width: 30, height: 30 },
  ]) {
    expect(pointerTarget(target, window)).toBeUndefined();
  }
  expect(pointerTarget(window, null)).toBeUndefined();
});

it("maps capture pixels to screen points through Retina scale and the 1600 px downscale", () => {
  // A 1000x800 pt window on a secondary display, captured at 2x (2000x1600 px)
  // and then downscaled to fit 1600 px.
  const capture = {
    window: { id: 9, bounds: { x: -1200, y: 100, width: 1000, height: 800 } },
    width: 1600,
    height: 1280,
  };
  expect(captureToScreen(capture, { x: 0, y: 0 })).toEqual({ x: -1200, y: 100 });
  expect(captureToScreen(capture, { x: 800, y: 640 })).toEqual({ x: -700, y: 500 });
  // A small Retina window keeps its 2x pixels.
  const small = {
    ...capture,
    window: { id: 9, bounds: { x: 10, y: 20, width: 230, height: 400 } },
    width: 460,
    height: 800,
  };
  expect(captureToScreen(small, { x: 230, y: 100 })).toEqual({ x: 125, y: 70 });
  for (const pixel of [
    { x: 1600, y: 10 },
    { x: 10, y: 1280 },
    { x: -1, y: 10 },
    { x: NaN, y: 10 },
  ])
    expect(captureToScreen(capture, pixel)).toBeUndefined();
});

it("prefers layer-0 windows over overlays, supports floating/modal/popup panels, and refuses points outside a matched window", () => {
  const overlay = { id: 30, layer: 3, bounds: { x: 100, y: 100, width: 600, height: 400 } };
  const status = { id: 25, layer: 25, bounds: { x: 0, y: 0, width: 100, height: 24 } };
  const popup = { id: 20, layer: 101, bounds: { x: 720, y: 150, width: 180, height: 220 } };
  const main = { id: 10, layer: 0, bounds: { x: 100, y: 100, width: 600, height: 400 } };
  const desktop = { id: 1, layer: -1, bounds: { x: 0, y: 0, width: 2000, height: 1200 } };
  const windows = [overlay, status, popup, main, desktop];

  // Layer 0 wins a same-frame tie over a higher-layer overlay listed ahead of it.
  expect(windowFor(windows, main.bounds, { x: 150, y: 200 })).toEqual({
    id: 10,
    bounds: main.bounds,
    layer: 0,
  });
  // A point outside the matched AX window returns undefined rather than routing to another window.
  expect(windowFor(windows, main.bounds, { x: 750, y: 200 })).toBeUndefined();
  // Matching a popup's AX bounds picks the popup window with its layer preserved.
  expect(windowFor(windows, popup.bounds, { x: 750, y: 200 })).toEqual({
    id: 20,
    bounds: popup.bounds,
    layer: 101,
  });
  // Without AX bounds, normal windows beat overlays, panels work outside them, and status/desktop layers are ignored.
  expect(windowFor(windows, null, { x: 150, y: 200 })?.id).toBe(10);
  expect(windowFor(windows, null, { x: 750, y: 200 })?.id).toBe(20);
  expect(windowFor(windows, null, { x: 50, y: 10 })).toBeUndefined();
});
