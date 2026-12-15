import { useStore } from "zustand";
import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { Canvas } from "./Canvas";
import { createEditorSession } from "./editor-session";
import type { EditorSession } from "./editor-session";
import { editorFixture } from "./editor-test-fixture";

class TestPointerEvent extends MouseEvent {
  readonly pointerId = 1;
}

let session: EditorSession;
const save = vi.fn(() => Promise.reject(new Error("unused")));

function Harness({
  autoFocusOnCreate = true,
  onZoomChange,
}: {
  autoFocusOnCreate?: boolean;
  onZoomChange?: (zoom: { scale: number }) => void;
}): ReactElement {
  const state = useStore(session.store);
  return (
    <Canvas
      state={state}
      session={session}
      imageUrl="test.png"
      imageError=""
      opacity={1}
      relocation={false}
      preview={true}
      highQuality={false}
      creationEnabled={true}
      autoFocusOnCreate={autoFocusOnCreate}
      onZoomChange={onZoomChange}
      onDelete={() => undefined}
    />
  );
}

function point(x: number, options: { shiftKey?: boolean } = {}): void {
  const canvas = screen.getByRole("application");
  fireEvent.pointerDown(canvas, {
    button: 0,
    clientX: x,
    clientY: 50,
    shiftKey: options.shiftKey ?? false,
  });
  fireEvent.pointerUp(canvas, {
    button: 0,
    clientX: x,
    clientY: 50,
  });
}

beforeEach(() => {
  vi.stubGlobal("PointerEvent", TestPointerEvent);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.setPointerCapture = vi.fn();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  session = createEditorSession(
    { ...editorFixture(), units: [] },
    "translation",
    { save },
  );
});

afterEach(() => {
  cleanup();
  session.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("a plain canvas click selects the new unit only when auto focus is enabled", () => {
  render(<Harness />);
  point(20);
  const created = session.store.getState().draft[0];
  expect(created).toMatchObject({
    is_bubble: true,
    typography_note: null,
    translation_note: null,
  });
  expect(session.store.getState().selected).toBe(created?.id);
});

test("disabling auto focus creates a unit without changing the current focus", () => {
  render(<Harness autoFocusOnCreate={false} />);
  point(20);
  expect(session.store.getState().draft).toHaveLength(1);
  expect(session.store.getState().selected).toBe("");
});

test("shift-click creates a unit without moving focus even when auto focus is enabled", () => {
  session = createEditorSession(editorFixture(), "translation", { save });
  session.select("a");
  render(<Harness />);
  point(70, { shiftKey: true });
  expect(session.store.getState().draft).toHaveLength(4);
  expect(session.store.getState().selected).toBe("a");
});

test("panning begins after the click slop while smaller movement stays a click", () => {
  render(<Harness />);
  const canvas = screen.getByRole("application");
  fireEvent.pointerDown(canvas, { button: 0, clientX: 50, clientY: 50 });
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 54, clientY: 50 });
  const wrapper = canvas.querySelector<HTMLElement>('[style*="translate("]');
  expect(wrapper?.style.transform).toContain("translate(0px, 0px)");
  fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 55, clientY: 50 });
  expect(wrapper?.style.transform).toContain("translate(5px");
  fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 55, clientY: 50 });
  expect(session.store.getState().draft).toHaveLength(0);
});

test("wheel zoom reports updated controls through onZoomChange", () => {
  const onZoomChange = vi.fn<(zoom: { scale: number }) => void>();
  render(<Harness onZoomChange={onZoomChange} />);
  expect(onZoomChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ scale: 1 }),
  );
  const canvas = screen.getByRole("application");
  fireEvent.wheel(canvas, {
    deltaY: -100,
    clientX: 50,
    clientY: 50,
  });
  expect(onZoomChange.mock.calls.at(-1)?.[0].scale).toBeCloseTo(1.08);
});
