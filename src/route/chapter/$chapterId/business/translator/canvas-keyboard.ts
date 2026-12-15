import type { Dispatch, KeyboardEvent, SetStateAction } from "react";
import type { PageTransform } from "@/shared/utility/page-zoom";

const PAN_STEP = 24;

export function handleCanvasKey(
  event: KeyboardEvent<HTMLDivElement>,
  cancel: () => void,
  setTransform: Dispatch<SetStateAction<PageTransform>>,
): void {
  if (event.key === "Escape" && !event.nativeEvent.isComposing) {
    cancel();
    return;
  }
  if (
    event.target !== event.currentTarget ||
    event.nativeEvent.isComposing ||
    event.altKey ||
    event.metaKey ||
    event.ctrlKey
  )
    return;
  const direction = {
    ArrowLeft: [PAN_STEP, 0],
    ArrowRight: [-PAN_STEP, 0],
    ArrowUp: [0, PAN_STEP],
    ArrowDown: [0, -PAN_STEP],
  }[event.key];
  if (direction) {
    event.preventDefault();
    setTransform((current) => ({
      ...current,
      x: current.x + (direction[0] ?? 0),
      y: current.y + (direction[1] ?? 0),
    }));
  }
}
