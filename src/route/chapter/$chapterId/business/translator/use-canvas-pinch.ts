import { useEffect, useLayoutEffect, useRef } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import { zoomAt, type PageTransform } from "@/shared/utility/page-zoom";

type Point = { clientX: number; clientY: number };
type Pinch = { firstId: number; secondId: number; lastDistance: number };

type Options = {
  containerRef: RefObject<HTMLDivElement | null>;
  imageRef: RefObject<HTMLImageElement | null>;
  setTransform: Dispatch<SetStateAction<PageTransform>>;
  onPinchStart: () => void;
};

function distance(first: Point, second: Point): number {
  return Math.hypot(
    first.clientX - second.clientX,
    first.clientY - second.clientY,
  );
}

function midpoint(first: Point, second: Point): Point {
  return {
    clientX: (first.clientX + second.clientX) / 2,
    clientY: (first.clientY + second.clientY) / 2,
  };
}

export function useCanvasPinch({
  containerRef,
  imageRef,
  setTransform,
  onPinchStart,
}: Options): void {
  const pointers = useRef(new Map<number, Point>());
  const pinch = useRef<Pinch | null>(null);
  const cancelRef = useRef(onPinchStart);
  useLayoutEffect(() => {
    cancelRef.current = onPinchStart;
  });

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const element = node;
    const activePointers = pointers.current;

    function down(event: PointerEvent): void {
      if (event.pointerType !== "touch") return;
      activePointers.set(event.pointerId, {
        clientX: event.clientX,
        clientY: event.clientY,
      });
      if (activePointers.size < 2 || pinch.current) return;
      const entries = [...activePointers.entries()].slice(0, 2);
      const first = entries[0];
      const second = entries[1];
      const image = imageRef.current;
      if (!first || !second || !image) return;
      const imageRect = image.getBoundingClientRect();
      const anchor = midpoint(first[1], second[1]);
      if (
        anchor.clientX < imageRect.left ||
        anchor.clientX > imageRect.right ||
        anchor.clientY < imageRect.top ||
        anchor.clientY > imageRect.bottom
      )
        return;
      cancelRef.current();
      event.preventDefault();
      event.stopPropagation();
      pinch.current = {
        firstId: first[0],
        secondId: second[0],
        lastDistance: Math.max(1, distance(first[1], second[1])),
      };
    }

    function move(event: PointerEvent): void {
      const point = activePointers.get(event.pointerId);
      if (point) {
        point.clientX = event.clientX;
        point.clientY = event.clientY;
      }
      const active = pinch.current;
      if (!active) return;
      const first = activePointers.get(active.firstId);
      const second = activePointers.get(active.secondId);
      if (!first || !second) {
        pinch.current = null;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const nextDistance = Math.max(1, distance(first, second));
      const factor = nextDistance / active.lastDistance;
      active.lastDistance = nextDistance;
      const rect = element.getBoundingClientRect();
      const anchor = midpoint(first, second);
      setTransform((previous) => zoomAt(previous, factor, anchor, rect));
    }

    function up(event: PointerEvent): void {
      activePointers.delete(event.pointerId);
      const active = pinch.current;
      if (!active) return;
      if (
        event.pointerId === active.firstId ||
        event.pointerId === active.secondId
      ) {
        pinch.current = null;
        event.preventDefault();
        event.stopPropagation();
      }
    }

    element.addEventListener("pointerdown", down, true);
    element.addEventListener("pointermove", move, true);
    element.addEventListener("pointerup", up, true);
    element.addEventListener("pointercancel", up, true);
    element.addEventListener("lostpointercapture", up, true);
    return () => {
      pinch.current = null;
      activePointers.clear();
      element.removeEventListener("pointerdown", down, true);
      element.removeEventListener("pointermove", move, true);
      element.removeEventListener("pointerup", up, true);
      element.removeEventListener("pointercancel", up, true);
      element.removeEventListener("lostpointercapture", up, true);
    };
  }, [containerRef, imageRef, setTransform]);
}
