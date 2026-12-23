import { describe, expect, it } from "vite-plus/test";

import { togglePinnedThread } from "./missionControl.logic";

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
