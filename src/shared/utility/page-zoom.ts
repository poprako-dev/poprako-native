export type PageTransform = {
  scale: number;
  x: number;
  y: number;
};

export type PageZoomAnchor = { clientX: number; clientY: number };

export type PageZoomRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type CanvasZoom = {
  scale: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
};

export const MIN_SCALE = 0.5;
export const MAX_SCALE = 5;
export const ZOOM_STEP = 0.08;
export const ZOOM_BUTTON_STEP = 0.2;

export function clampScale(scale: number): number {
  return Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
}

/** Zoom around an anchor, keeping the point under it fixed within the container. */
export function zoomAt(
  transform: PageTransform,
  factor: number,
  anchor: PageZoomAnchor,
  containerRect: PageZoomRect,
): PageTransform {
  const scale = clampScale(transform.scale * factor);
  if (scale === transform.scale) return transform;

  const actualFactor = scale / transform.scale;
  const centerX = containerRect.left + containerRect.width / 2;
  const centerY = containerRect.top + containerRect.height / 2;
  const anchorX = anchor.clientX - centerX - transform.x;
  const anchorY = anchor.clientY - centerY - transform.y;

  return {
    scale,
    x: transform.x - anchorX * (actualFactor - 1),
    y: transform.y - anchorY * (actualFactor - 1),
  };
}
