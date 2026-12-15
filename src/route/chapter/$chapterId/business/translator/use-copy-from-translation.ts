import { useCallback, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import type { UnitDraft } from "@/bridge/generated/bindings";
import type { EditorSession } from "./editor-session";

export type CopyRequest = { id: string; unitId: string };

type Options = {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  unit: UnitDraft;
  selected: boolean;
  readonly: boolean;
  proofreading: boolean;
  session: EditorSession;
  copyRequest: CopyRequest | null;
  onCopyHandled: ((id: string) => void) | undefined;
};

export function useCopyFromTranslation({
  textareaRef,
  unit,
  selected,
  readonly,
  proofreading,
  session,
  copyRequest,
  onCopyHandled,
}: Options): () => void {
  const pendingText = useRef<string | null>(null);
  const lastRequest = useRef("");
  const copyFromTranslation = useCallback((): void => {
    if (
      !proofreading ||
      readonly ||
      !selected ||
      session.isComposing() ||
      unit.translated_text.trim() === "" ||
      unit.proofread_text.trim() !== ""
    )
      return;
    pendingText.current = unit.translated_text;
    // 校对文本与校对状态完全独立：复制文本不得切换 is_proofread。
    session.edit(unit.id, { proofread_text: unit.translated_text });
  }, [
    proofreading,
    readonly,
    selected,
    session,
    unit.id,
    unit.translated_text,
    unit.proofread_text,
  ]);

  useLayoutEffect(() => {
    const copied = pendingText.current;
    if (copied === null) return;
    const textarea = textareaRef.current;
    if (!textarea || readonly || !selected || unit.proofread_text !== copied)
      return;
    pendingText.current = null;
    const end = copied.length;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(end, end);
  }, [unit, readonly, selected, textareaRef]);

  useLayoutEffect(() => {
    const request = copyRequest;
    if (request === null) return;
    if (
      request.unitId !== unit.id ||
      request.id === lastRequest.current ||
      !selected ||
      readonly ||
      !proofreading
    )
      return;
    lastRequest.current = request.id;
    copyFromTranslation();
    onCopyHandled?.(request.id);
  }, [
    copyRequest,
    unit.id,
    selected,
    readonly,
    proofreading,
    copyFromTranslation,
    onCopyHandled,
  ]);

  return copyFromTranslation;
}
