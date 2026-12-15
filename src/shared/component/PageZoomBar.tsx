import { Minus, Plus } from "lucide-react";
import type { ReactElement } from "react";
import type { CanvasZoom } from "@/shared/utility/page-zoom";
import { FloatingActionGroup } from "./FloatingActionGroup";

type PageZoomBarProps = {
  controls: CanvasZoom;
};

const stepCellClass =
  "flex h-8 w-8 shrink-0 items-center justify-center text-stone-600 transition-colors hover:bg-stone-400/40 hover:text-stone-900 active:bg-stone-400/60 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

const percentageCellClass =
  "flex h-8 w-10 shrink-0 items-center justify-center text-xs font-normal tabular-nums text-stone-600 transition-colors hover:bg-stone-400/40 active:bg-stone-400/60";

export function PageZoomBar({ controls }: PageZoomBarProps): ReactElement {
  const percentage = Math.round(controls.scale * 100);
  return (
    <FloatingActionGroup label="画布缩放">
      <button
        type="button"
        title="缩小画布"
        aria-label="缩小画布"
        disabled={!controls.canZoomOut}
        onClick={controls.zoomOut}
        className={stepCellClass}
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        title="重置缩放"
        aria-label={`当前缩放 ${String(percentage)}%，点击重置`}
        onClick={controls.reset}
        className={percentageCellClass}
      >
        {percentage}%
      </button>
      <button
        type="button"
        title="放大画布"
        aria-label="放大画布"
        disabled={!controls.canZoomIn}
        onClick={controls.zoomIn}
        className={stepCellClass}
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </FloatingActionGroup>
  );
}
