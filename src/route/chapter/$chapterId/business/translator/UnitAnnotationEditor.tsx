import { useRef } from "react";
import type { ReactElement } from "react";
import type { UnitDraft } from "@/bridge/generated/bindings";
import { normalizedNote } from "./editor-session";
import type { EditorSession } from "./editor-session";
import { UnitTextarea } from "./UnitTextarea";

type NoteField = "typography_note" | "translation_note";

const fields = [
  {
    field: "typography_note",
    label: "嵌字注释",
    placeholder: "可输入（向嵌字说明的注释）",
  },
  {
    field: "translation_note",
    label: "翻校注释",
    placeholder: "可输入（仅翻校可见的注释）",
  },
] as const satisfies readonly {
  field: NoteField;
  label: string;
  placeholder: string;
}[];

type AnnotationFieldProps = {
  unit: UnitDraft;
  index: number;
  field: NoteField;
  label: string;
  placeholder: string;
  editing: boolean;
  session: EditorSession;
};

function AnnotationField({
  unit,
  index,
  field,
  label,
  placeholder,
  editing,
  session,
}: AnnotationFieldProps): ReactElement {
  const input = useRef<HTMLTextAreaElement>(null);
  const value = unit[field] ?? "";
  return (
    <label className="flex items-start gap-2">
      <span className="shrink-0 text-xs font-semibold italic leading-5 text-stone-700">
        {label}
      </span>
      <div className="min-w-0 flex-1">
        <UnitTextarea
          inputRef={input}
          aria-label={`${label} ${String(index + 1)}`}
          rows={1}
          value={value}
          readOnly={!editing}
          placeholder={placeholder}
          className="text-sm leading-5 text-stone-600 placeholder:text-gray-300"
          session={session}
          onTextChange={(content) => {
            const next = content === "" ? null : content;
            session.edit(
              unit.id,
              field === "typography_note"
                ? { typography_note: next }
                : { translation_note: next },
            );
          }}
        />
      </div>
    </label>
  );
}

type UnitAnnotationEditorProps = {
  unit: UnitDraft;
  index: number;
  editing: boolean;
  session: EditorSession;
};

export function UnitAnnotationEditor({
  unit,
  index,
  editing,
  session,
}: UnitAnnotationEditorProps): ReactElement | null {
  const visible = fields.filter(
    ({ field }) => editing || normalizedNote(unit[field]) !== null,
  );
  if (visible.length === 0) return null;
  return (
    <div id={`unit-notes-${unit.id}`} data-editor-shortcuts-ignore>
      <div className="mx-auto my-2 h-px w-4/5 bg-stone-300" />
      <div className="flex flex-col gap-1">
        {visible.map((item) => (
          <AnnotationField
            key={item.field}
            unit={unit}
            index={index}
            field={item.field}
            label={item.label}
            placeholder={item.placeholder}
            editing={editing}
            session={session}
          />
        ))}
      </div>
    </div>
  );
}
