import { useRef } from "react";
import type { ReactElement, SetStateAction } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { PageTransform } from "@/shared/utility/page-zoom";
import { useCanvasPinch } from "./use-canvas-pinch";

class TouchPointerEvent extends MouseEvent {
  readonly pointerId: number;
  readonly pointerType = "touch";
  constructor(
    type: string,
    init: { pointerId: number; clientX: number; clientY: number },
  ) {
    super(type, { bubbles: true, cancelable: true });
    this.pointerId = init.pointerId;
    Object.defineProperty(this, "clientX", { value: init.clientX });
    Object.defineProperty(this, "clientY", { value: init.clientY });
  }
}

let transforms: PageTransform[];
let pinchStarts = 0;

function setTransform(action: SetStateAction<PageTransform>): void {
  const current: PageTransform = { scale: 1, x: 0, y: 0 };
  transforms.push(typeof action === "function" ? action(current) : action);
}

function onPinchStart(): void {
  pinchStarts += 1;
}

function Harness(): ReactElement {
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  useCanvasPinch({
    containerRef,
    imageRef,
    setTransform,
    onPinchStart,
  });
  return (
    <div ref={containerRef} data-testid="pinch-container">
      <img ref={imageRef} alt="页面" />
    </div>
  );
}

function pointer(
  target: Element,
  type: string,
  pointerId: number,
  x: number,
  y: number,
): void {
  target.dispatchEvent(
    new TouchPointerEvent(type, { pointerId, clientX: x, clientY: y }),
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("two-finger pinch cancels single-finger gestures and zooms around the midpoint", () => {
  transforms = [];
  pinchStarts = 0;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  const view = render(<Harness />);
  const container = view.getByTestId("pinch-container");
  pointer(container, "pointerdown", 1, 40, 50);
  pointer(container, "pointerdown", 2, 60, 50);
  expect(pinchStarts).toBe(1);
  pointer(container, "pointermove", 2, 80, 50);
  expect(transforms).toHaveLength(1);
  expect(transforms[0]?.scale).toBeCloseTo(2);
  pointer(container, "pointerup", 2, 80, 50);
  pointer(container, "pointermove", 1, 40, 50);
  expect(transforms).toHaveLength(1);
});
