import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { PageZoomBar } from "./PageZoomBar";

afterEach(cleanup);

test("exposes zoom steps, current percentage and reset through accessible buttons", () => {
  const controls = {
    scale: 1.2,
    canZoomIn: true,
    canZoomOut: true,
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    reset: vi.fn(),
  };
  render(<PageZoomBar controls={controls} />);
  expect(screen.getByRole("group", { name: "画布缩放" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "缩小画布" }));
  fireEvent.click(
    screen.getByRole("button", { name: "当前缩放 120%，点击重置" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "放大画布" }));
  expect(controls.zoomOut).toHaveBeenCalledOnce();
  expect(controls.reset).toHaveBeenCalledOnce();
  expect(controls.zoomIn).toHaveBeenCalledOnce();
});

test("disables unavailable zoom steps at the bounds", () => {
  const controls = {
    scale: 0.5,
    canZoomIn: true,
    canZoomOut: false,
    zoomIn: vi.fn(),
    zoomOut: vi.fn(),
    reset: vi.fn(),
  };
  render(<PageZoomBar controls={controls} />);
  const zoomOut = screen.getByRole("button", { name: "缩小画布" });
  expect(zoomOut instanceof HTMLButtonElement && zoomOut.disabled).toBe(true);
  const zoomIn = screen.getByRole("button", { name: "放大画布" });
  expect(zoomIn instanceof HTMLButtonElement && zoomIn.disabled).toBe(false);
});
