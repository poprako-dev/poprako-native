import { useCallback, useMemo } from "react";
import type { Dispatch, RefObject, SetStateAction } from "react";
import {
  MAX_SCALE,
  MIN_SCALE,
  ZOOM_BUTTON_STEP,
  zoomAt,
  type CanvasZoom,
  type PageTransform,
} from "@/shared/utility/page-zoom";

const RESET_TRANSFORM: PageTransform = { scale: 1, x: 0, y: 0 };

export function useCanvasZoom(
  containerRef: RefObject<HTMLDivElement | null>,
  transform: PageTransform,
  setTransform: Dispatch<SetStateAction<PageTransform>>,
): CanvasZoom {
  const scale = transform.scale;
  const zoomBy = useCallback(
    (factor: number): void => {
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const anchor = {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      };
      setTransform((previous) => zoomAt(previous, factor, anchor, rect));
    },
    [containerRef, setTransform],
  );
  const zoomIn = useCallback((): void => {
    zoomBy(1 + ZOOM_BUTTON_STEP);
  }, [zoomBy]);
  const zoomOut = useCallback((): void => {
    zoomBy(1 - ZOOM_BUTTON_STEP);
  }, [zoomBy]);
  const reset = useCallback((): void => {
    setTransform(RESET_TRANSFORM);
  }, [setTransform]);
  return useMemo(
    () => ({
      scale,
      canZoomIn: scale < MAX_SCALE,
      canZoomOut: scale > MIN_SCALE,
      zoomIn,
      zoomOut,
      reset,
    }),
    [scale, zoomIn, zoomOut, reset],
  );
}
