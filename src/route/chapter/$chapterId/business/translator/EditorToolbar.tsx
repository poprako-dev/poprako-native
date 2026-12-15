import {
  CheckCheck,
  CircleSlash,
  Eye,
  FileType,
  Focus,
  Image,
  Lock,
  MapPin,
  MessageSquareMore,
} from "lucide-react";
import type { ComponentProps, ReactElement } from "react";
import type { EditorSession, EditorState } from "./editor-session";

type ToolbarButtonProps = ComponentProps<"button"> & {
  label: string;
  title?: string;
  active: boolean;
};

function ToolbarButton({
  label,
  title,
  active,
  className = "",
  ...props
}: ToolbarButtonProps): ReactElement {
  return (
    <button
      type="button"
      title={title ?? label}
      aria-label={label}
      aria-pressed={active}
      className={`flex flex-1 items-center justify-center py-2 text-stone-600 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${active ? "bg-green-50 hover:bg-green-100" : "bg-white hover:bg-stone-100"} ${className}`}
      {...props}
    />
  );
}

type EditorToolbarProps = {
  state: EditorState;
  session: EditorSession;
  relocation: boolean;
  onRelocation: () => void;
  preview: boolean;
  onPreview: () => void;
  highQuality: boolean;
  onQuality: () => void;
  creationEnabled: boolean;
  onCreation: () => void;
  autoFocusOnCreate: boolean;
  onAutoFocus: () => void;
  annotationEditing: boolean;
  onAnnotationEditing: () => void;
};

export function EditorToolbar({
  state,
  session,
  relocation,
  onRelocation,
  preview,
  onPreview,
  highQuality,
  onQuality,
  creationEnabled,
  onCreation,
  autoFocusOnCreate,
  onAutoFocus,
  annotationEditing,
  onAnnotationEditing,
}: EditorToolbarProps): ReactElement {
  const label =
    state.mode === "translation"
      ? "翻译"
      : state.mode === "proofreading"
        ? "校对"
        : "只读";
  const next =
    state.mode === "translation"
      ? "proofreading"
      : state.mode === "proofreading"
        ? "readonly"
        : "translation";
  return (
    <div className="flex shrink-0 items-center border-b-2 border-unit-border bg-panel">
      <div className="flex w-full divide-x divide-stone-200">
        <ToolbarButton
          label={`当前${label}模式，切换模式`}
          active={true}
          disabled={state.locked || state.uncertain}
          onClick={() => {
            session.setMode(next);
          }}
        >
          {state.mode === "translation" ? (
            <FileType size={18} aria-hidden="true" />
          ) : state.mode === "proofreading" ? (
            <CheckCheck size={18} aria-hidden="true" />
          ) : (
            <Lock size={18} aria-hidden="true" />
          )}
        </ToolbarButton>
        <ToolbarButton
          label="切换重定位模式"
          active={relocation}
          onClick={onRelocation}
        >
          <MapPin size={18} aria-hidden="true" />
        </ToolbarButton>
        {state.mode !== "readonly" && (
          <>
            <ToolbarButton
              label={creationEnabled ? "禁用标记创建" : "启用标记创建"}
              active={!creationEnabled}
              onClick={onCreation}
              className="hidden [@media(any-pointer:coarse)]:flex"
            >
              <CircleSlash size={18} aria-hidden="true" />
            </ToolbarButton>
            <ToolbarButton
              label="创建标记后自动聚焦"
              title={autoFocusOnCreate ? "关闭自动聚焦" : "开启自动聚焦"}
              active={autoFocusOnCreate}
              onClick={onAutoFocus}
            >
              <Focus size={18} aria-hidden="true" />
            </ToolbarButton>
          </>
        )}
        <ToolbarButton
          label={highQuality ? "切换到预览图片" : "切换到高清图块"}
          active={highQuality}
          disabled={state.locked}
          onClick={onQuality}
        >
          <Image size={18} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label={preview ? "隐藏预览" : "显示预览"}
          active={preview}
          onClick={onPreview}
        >
          <Eye size={18} aria-hidden="true" />
        </ToolbarButton>
        <ToolbarButton
          label="注释编辑"
          title={annotationEditing ? "关闭注释编辑" : "开启注释编辑"}
          active={annotationEditing}
          onClick={onAnnotationEditing}
        >
          <MessageSquareMore size={18} aria-hidden="true" />
        </ToolbarButton>
      </div>
    </div>
  );
}
