import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { createEditorSession } from "./editor-session";
import { editorFixture } from "./editor-test-fixture";
import { detail, preference } from "./editor-shortcut-test-fixture";
import { useEditorShortcuts } from "./use-editor-shortcuts";

afterEach(cleanup);

function setup(): {
  onCopy: ReturnType<typeof vi.fn<() => void>>;
  session: ReturnType<typeof createEditorSession>;
  view: ReturnType<typeof render>;
} {
  const session = createEditorSession(editorFixture(), "translation", {
    save: vi.fn(),
  });
  const onCopy = vi.fn<() => void>();
  const Hook = (): null => {
    useEditorShortcuts({
      session,
      detail,
      preference,
      disabled: false,
      onPage: vi.fn(),
      onRelocation: vi.fn(),
      onPreview: vi.fn(),
      onCopyFromTranslation: onCopy,
      onSymbol: vi.fn(),
    });
    return null;
  };
  return { onCopy, session, view: render(<Hook />) };
}

function key(
  target: Element,
  value: string,
  modifiers: KeyboardEventInit = {},
): boolean {
  return fireEvent.keyDown(target, {
    key: value,
    code: `Key${value.toUpperCase()}`,
    ...modifiers,
  });
}

test("copy-from-translation shortcut is active only in proofreading and respects notes isolation", () => {
  const { onCopy, session, view } = setup();
  const unitInput = document.createElement("textarea");
  const unit = document.createElement("div");
  unit.dataset["unitId"] = "a";
  unit.append(unitInput);
  const noteContainer = document.createElement("div");
  noteContainer.dataset["editorShortcutsIgnore"] = "";
  const noteInput = document.createElement("textarea");
  noteContainer.append(noteInput);
  unit.append(noteContainer);
  view.container.append(unit);
  expect(key(unitInput, "e", { ctrlKey: true })).toBe(true);
  expect(onCopy).not.toHaveBeenCalled();
  session.setMode("proofreading");
  expect(key(unitInput, "e", { ctrlKey: true })).toBe(false);
  expect(onCopy).toHaveBeenCalledOnce();
  session.setMode("readonly");
  expect(key(unitInput, "e", { ctrlKey: true })).toBe(true);
  expect(onCopy).toHaveBeenCalledOnce();
  session.setMode("proofreading");
  expect(key(noteInput, "m", { ctrlKey: true })).toBe(true);
  expect(session.store.getState().mode).toBe("proofreading");
  session.dispose();
});
