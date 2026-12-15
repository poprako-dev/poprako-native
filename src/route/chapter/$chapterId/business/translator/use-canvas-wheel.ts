import { useEffect } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import {
  ZOOM_STEP,
  zoomAt,
  type PageTransform,
} from "@/shared/utility/page-zoom";

export type CanvasTransform = PageTransform;

export function useCanvasWheel(
  container: RefObject<HTMLDivElement | null>,
  image: RefObject<HTMLImageElement | null>,
  setTransform: Dispatch<SetStateAction<CanvasTransform>>,
): void {
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    function wheel(event: WheelEvent): void {
      const rectangle = image.current?.getBoundingClientRect();
      if (
        !rectangle ||
        event.clientX < rectangle.left ||
        event.clientX > rectangle.right ||
        event.clientY < rectangle.top ||
        event.clientY > rectangle.bottom
      )
        return;
      event.preventDefault();
      const bounds = node?.getBoundingClientRect();
      if (!bounds) return;
      const direction = event.deltaY < 0 ? 1 : -1;
      const factor = 1 + ZOOM_STEP * direction;
      const anchor = { clientX: event.clientX, clientY: event.clientY };
      setTransform((current) => zoomAt(current, factor, anchor, bounds));
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => {
      node.removeEventListener("wheel", wheel);
    };
  }, [container, image, setTransform]);
}
