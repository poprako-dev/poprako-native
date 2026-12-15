import { Loader2, Save } from "lucide-react";
import type { ReactElement } from "react";
import { FloatingActionGroup } from "@/shared/component/FloatingActionGroup";
import type { EditorSession, EditorState } from "./editor-session";
import { isDirty } from "./editor-session";
import { PageStatisticActions } from "./PageStatisticActions";
import type { PageStatistic } from "./page-statistic";

type CanvasActionBarProps = {
  state: EditorState;
  session: EditorSession;
  pages: PageStatistic[];
  currentId: string;
  locked: boolean;
  onPage: (id: string) => void;
};

const cellClass =
  "flex h-8 w-8 items-center justify-center text-stone-600 transition-colors hover:bg-stone-400/40 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

function saveStatus(state: EditorState): string {
  if (state.error) return "保存失败，修改已保留";
  if (state.busy) return "保存中";
  return isDirty(state) ? "待保存" : "已保存";
}

export function CanvasActionBar({
  state,
  session,
  pages,
  currentId,
  locked,
  onPage,
}: CanvasActionBarProps): ReactElement {
  const status = saveStatus(state);
  return (
    <FloatingActionGroup label="页面操作" className="absolute right-2 bottom-2">
      {state.mode !== "readonly" && (
        <button
          type="button"
          title={`保存，${status}`}
          aria-label={`保存，${status}`}
          disabled={state.locked || state.busy}
          onClick={() => {
            void session.save();
          }}
          className={cellClass}
        >
          {state.busy ? (
            <Loader2 size={18} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={20} strokeWidth={2.25} aria-hidden="true" />
          )}
        </button>
      )}
      <PageStatisticActions
        pages={pages}
        currentId={currentId}
        locked={locked}
        showNextEditedPage={state.mode === "readonly"}
        onPage={onPage}
      />
      <span role="status" className="sr-only">
        {status}
      </span>
    </FloatingActionGroup>
  );
}
