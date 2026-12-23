import { DEFAULT_RESOLVED_KEYBINDINGS } from "@t3tools/shared/keybindings";
import { describe, expect, it } from "vite-plus/test";

import { resolveShortcutCommand } from "../../keybindings";
import { missionControlKeybindings, togglePinnedThread } from "./missionControl.logic";

describe("togglePinnedThread", () => {
  const full = ["a", "b", "c", "d"];

  it("refuses a fifth pin and unpins on a second toggle", () => {
    expect(togglePinnedThread(full, "e", new Set([...full, "e"]))).toEqual(full);
    expect(togglePinnedThread(full, "b", null)).toEqual(["a", "c", "d"]);
  });

  it("frees the slot of a thread that is gone, once threads have loaded", () => {
    expect(togglePinnedThread(full, "e", null)).toEqual(full);
    expect(togglePinnedThread(full, "e", new Set(["a", "c", "d", "e"]))).toEqual([
      "a",
      "c",
      "d",
      "e",
    ]);
  });
});

describe("missionControlKeybindings", () => {
  it("toggles outside the composer, even behind an older server's model picker rule", () => {
    // An older server's rules merge in after this client's new default.
    const modelPicker = DEFAULT_RESOLVED_KEYBINDINGS.find(
      (binding) => binding.command === "modelPicker.toggle",
    )!;
    const bindings = missionControlKeybindings([...DEFAULT_RESOLVED_KEYBINDINGS, modelPicker]);
    const press = (composerFocus: boolean) =>
      resolveShortcutCommand(
        { key: "m", code: "KeyM", metaKey: true, ctrlKey: false, shiftKey: true, altKey: false },
        bindings,
        { platform: "MacIntel", context: { composerFocus } },
      );

    expect(press(false)).toBe("missionControl.toggle");
    expect(press(true)).toBeNull();
  });
});
