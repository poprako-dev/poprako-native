import { expect, test } from "vitest";
import { MAX_SCALE, MIN_SCALE, clampScale, zoomAt } from "./page-zoom";

const rect = { left: 0, top: 0, width: 200, height: 100 };

test("clampScale keeps scales within the supported range", () => {
  expect(clampScale(0.1)).toBe(MIN_SCALE);
  expect(clampScale(2)).toBe(2);
  expect(clampScale(20)).toBe(MAX_SCALE);
});

test("zoomAt keeps the anchor point fixed and leaves bounded transforms untouched", () => {
  const anchor = { clientX: 150, clientY: 50 };
  const zoomed = zoomAt({ scale: 1, x: 0, y: 0 }, 2, anchor, rect);
  expect(zoomed).toEqual({ scale: 2, x: -50, y: 0 });
  expect(
    ((anchor.clientX - rect.width / 2 - zoomed.x) / zoomed.scale).toFixed(5),
  ).toBe("50.00000");
  const maxed = { scale: MAX_SCALE, x: 12, y: -4 };
  expect(zoomAt(maxed, 2, anchor, rect)).toBe(maxed);
});
