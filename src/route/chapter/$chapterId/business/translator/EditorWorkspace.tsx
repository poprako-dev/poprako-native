import { useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useStore } from "zustand";
import { SquareArrowRight } from "lucide-react";
import type {
  ApplicationPreference,
  ChapterDetail,
  TerminologyContext,
} from "@/bridge/generated/bindings";
import type { CanvasZoom } from "@/shared/utility/page-zoom";
import { TerminologyLookup } from "@/route/business/terminology/TerminologyLookup";
import { useTermbaseExport } from "@/route/business/terminology/use-termbase-export";
import { TermbaseExportNotice } from "@/route/business/terminology/TermbaseExportNotice";
import { TermbaseAppendNotice } from "@/route/business/terminology/TermbaseAppendNotice";
import { useTermbaseAppend } from "@/route/business/terminology/use-termbase-append";
import { useTerminology } from "@/route/business/terminology/use-terminology";
import { usePreference } from "@/route/business/preference-context";
import { PreferenceDialog } from "@/route/business/component/PreferenceDialog";
import { Button } from "@/shared/component/Button";
import { IconButton } from "@/shared/component/IconButton";
import { Appearance } from "@/shared/component/Appearance";
import { Dialog } from "@/shared/component/Dialog";
import type { EditorSession } from "./editor-session";
import { Canvas } from "./Canvas";
import { UnitList } from "./UnitList";
import { EditorToolbar } from "./EditorToolbar";
import { EditorToolbox } from "./EditorToolbox";
import { EditorPaginator } from "./EditorPaginator";
import { CanvasActionBar } from "./CanvasActionBar";
import { PageZoomBar } from "@/shared/component/PageZoomBar";
import { pageStatistics } from "./page-statistic";
import { usePageImage } from "./use-page-image";
import { SearchDialog } from "./SearchDialog";
import { useDetachableSpecialCharsBar } from "./use-detachable-special-chars-bar";
import { SpecialCharsBar } from "./SpecialCharsBar";
import type { SymbolRequest } from "./SpecialCharsBar";
import { useEditorShortcuts } from "./use-editor-shortcuts";
import type { CopyRequest } from "./use-copy-from-translation";
import { ButtonGroup } from "@/shared/component/ButtonGroup";

type EditorWorkspaceProps = {
  session: EditorSession;
  detail: ChapterDetail;
  onPage: (id: string) => void;
  onExit: () => void;
  onRefresh: (changedPageIds: string[]) => Promise<void>;
};

export function EditorWorkspace({
  session,
  detail,
  onPage,
  onExit,
  onRefresh,
}: EditorWorkspaceProps): ReactElement {
  const state = useStore(session.store);
  const terminologyAccess = useMemo<TerminologyContext>(
    () => ({ kind: "chapter", chapter_id: detail.chapter.id }),
    [detail.chapter.id],
  );
  const exports = useTermbaseExport(terminologyAccess);
  const terminology = useTerminology(terminologyAccess);
  const appends = useTermbaseAppend(
    terminologyAccess,
    terminology.appendedTerms,
  );
  const { preference, save } = usePreference();
  const resource = usePageImage(detail.chapter.id, state.baseline.page.id);
  const [flagged, setFlagged] = useState(false);
  const [highQuality, setHighQuality] = useState(false);
  const [creationEnabled, setCreationEnabled] = useState(true);
  const [annotationEditing, setAnnotationEditing] = useState(false);
  const [copyRequest, setCopyRequest] = useState<CopyRequest | null>(null);
  const [zoom, setZoom] = useState<CanvasZoom | null>(null);
  const [deleting, setDeleting] = useState("");
  const [preferenceError, setPreferenceError] = useState("");
  const [settings, setSettings] = useState<
    "general" | "character" | "shortcut" | null
  >(null);
  const [search, setSearch] = useState(false);
  const [terminologyActive, setTerminologyActive] = useState(false);
  const [symbolRequest, setSymbolRequest] = useState<SymbolRequest | null>(
    null,
  );
  const locked = state.locked || state.uncertain;
  const { floatingRef, ...characterBar } = useDetachableSpecialCharsBar({
    enabled: state.mode !== "readonly" && !locked && state.selected !== "",
    interactionKey: `${state.mode}:${state.selected}`,
  });
  const stats = pageStatistics(detail.pages, state);
  const previewVisible = preference.proofread_preview_visibility === "visible";
  const autoFocusOnCreate = preference.auto_focus_on_create;

  function updatePreference(patch: Partial<ApplicationPreference>): void {
    void save({ ...preference, ...patch })
      .then(() => {
        setPreferenceError("");
      })
      .catch((error: unknown) => {
        setPreferenceError(
          error instanceof Error ? error.message : "设置保存失败，请重试。",
        );
      });
  }

  function toggleRelocation(): void {
    updatePreference({ relocation_enabled: !preference.relocation_enabled });
  }

  function togglePreview(): void {
    updatePreference({
      proofread_preview_visibility: previewVisible ? "dimmed" : "visible",
    });
  }

  function toggleAutoFocus(): void {
    updatePreference({ auto_focus_on_create: !autoFocusOnCreate });
  }

  function requestSymbol(text: string): void {
    setSymbolRequest({
      id: crypto.randomUUID(),
      unitId: session.store.getState().selected,
      text,
    });
  }

  function requestCopyFromTranslation(): void {
    const unitId = session.store.getState().selected;
    if (!unitId) return;
    setCopyRequest({ id: crypto.randomUUID(), unitId });
  }

  useEditorShortcuts({
    session,
    detail,
    preference,
    disabled:
      settings !== null || search || deleting !== "" || terminologyActive,
    onPage,
    onRelocation: toggleRelocation,
    onPreview: togglePreview,
    onCopyFromTranslation: requestCopyFromTranslation,
    onSymbol: requestSymbol,
  });

  return (
    <Appearance
      surface="translator"
      className="flex h-full w-full overflow-hidden portrait:flex-col"
    >
      <div className="@container relative min-h-0 min-w-0 flex-1 bg-stone-100">
        <Canvas
          key={state.baseline.page.id}
          state={state}
          session={session}
          imageUrl={resource.url}
          imageError={resource.error}
          opacity={preference.marker_opacity}
          relocation={preference.relocation_enabled}
          preview={previewVisible}
          highQuality={highQuality}
          creationEnabled={creationEnabled}
          autoFocusOnCreate={autoFocusOnCreate}
          onZoomChange={setZoom}
          onDelete={setDeleting}
        />
        {state.mode !== "readonly" && (
          <TerminologyLookup
            key={detail.chapter.id}
            state={terminology}
            locked={locked || appends.locked}
            onInteraction={setTerminologyActive}
            exports={exports}
            appends={appends}
          />
        )}
        <div className="pointer-events-none absolute top-12 left-2 z-40 max-w-[calc(100%-1rem)] space-y-1">
          <TermbaseExportNotice exports={exports} />
          <TermbaseAppendNotice appends={appends} />
        </div>
        <div className="absolute top-2 left-2 flex items-center gap-2">
          <EditorToolbox
            readonly={state.mode === "readonly"}
            locked={locked}
            flagged={flagged}
            onFlagged={() => {
              setFlagged(!flagged);
            }}
            onSettings={setSettings}
            onSearch={() => {
              setSearch(true);
            }}
          />
          <IconButton
            label="退出翻校工作台"
            onClick={onExit}
            className="translator-floating-button"
          >
            <SquareArrowRight size={20} aria-hidden="true" />
          </IconButton>
        </div>
        <div className="absolute top-2 right-2 flex items-start gap-1.5">
          {zoom && <PageZoomBar controls={zoom} />}
          <EditorPaginator
            pages={stats}
            currentId={state.baseline.page.id}
            locked={locked}
            onPage={onPage}
          />
        </div>
        <CanvasActionBar
          state={state}
          session={session}
          pages={stats}
          currentId={state.baseline.page.id}
          locked={locked || state.busy}
          onPage={onPage}
        />
      </div>
      <aside
        aria-label="单元编辑栏"
        className="flex min-h-0 shrink-0 flex-col overflow-hidden border-unit-border bg-panel portrait:h-2/5 portrait:border-t landscape:w-1/3 landscape:min-w-95 landscape:border-l sm:portrait:h-50"
      >
        <EditorToolbar
          state={state}
          session={session}
          relocation={preference.relocation_enabled}
          onRelocation={toggleRelocation}
          preview={previewVisible}
          onPreview={togglePreview}
          highQuality={highQuality}
          onQuality={() => {
            setHighQuality(!highQuality);
          }}
          creationEnabled={creationEnabled}
          onCreation={() => {
            setCreationEnabled(!creationEnabled);
          }}
          autoFocusOnCreate={autoFocusOnCreate}
          onAutoFocus={toggleAutoFocus}
          annotationEditing={annotationEditing}
          onAnnotationEditing={() => {
            setAnnotationEditing(!annotationEditing);
          }}
        />
        {(state.error || preferenceError) && (
          <div
            role="alert"
            className="border-b border-unit-border p-2 text-xs text-destructive"
          >
            {state.error || preferenceError}
            {state.error && (
              <Button
                variant="ghost"
                onClick={() => {
                  void session.save();
                }}
              >
                {state.uncertain ? "核实写入结果" : "重试保存"}
              </Button>
            )}
          </div>
        )}
        <UnitList
          key={state.baseline.page.id}
          state={state}
          session={session}
          flagged={flagged}
          characters={preference.special_character}
          characterBar={characterBar}
          symbolRequest={symbolRequest}
          onSymbolInserted={(id) => {
            setSymbolRequest((request) =>
              request?.id === id ? null : request,
            );
          }}
          annotationEditing={annotationEditing}
          copyRequest={copyRequest}
          onCopyHandled={(id) => {
            setCopyRequest((request) => (request?.id === id ? null : request));
          }}
          onDelete={setDeleting}
        />
      </aside>
      {characterBar.position && characterBar.isEnabled && (
        <div
          ref={floatingRef}
          className="fixed z-40"
          style={{
            left: characterBar.position.x,
            top: characterBar.position.y,
            width: characterBar.position.width,
          }}
        >
          <SpecialCharsBar
            characters={preference.special_character}
            controller={characterBar}
            floating={true}
            disabled={!characterBar.isEnabled}
            onInsert={requestSymbol}
          />
        </div>
      )}
      {settings && (
        <PreferenceDialog
          initialTab={settings}
          onClose={() => {
            setSettings(null);
          }}
        />
      )}
      {search && (
        <SearchDialog
          session={session}
          onRefresh={onRefresh}
          onClose={() => {
            setSearch(false);
          }}
        />
      )}
      <Dialog
        open={deleting !== ""}
        onOpenChange={(open) => {
          if (!open) setDeleting("");
        }}
        title="删除单元？"
        description="标记及翻译、校对文本将被删除，可在当前页编辑会话内使用万能回退恢复；切页、离开或替换当前页内容后不可恢复。"
        className=""
      >
        <ButtonGroup>
          <Button
            variant="danger"
            disabled={locked || state.mode === "readonly"}
            onClick={() => {
              session.replace(
                state.draft.filter((unit) => unit.id !== deleting),
              );
              setDeleting("");
            }}
          >
            删除单元
          </Button>
        </ButtonGroup>
      </Dialog>
    </Appearance>
  );
}
