import type { ResolvedKeybindingsConfig } from "@t3tools/contracts";
import {
  resolveThreadListStatus,
  type ThreadListStatus,
  type ThreadListStatusInput,
} from "@t3tools/client-runtime/state/thread-status";

export type MissionControlColumn = "working" | "needsYou" | "done";

export const MAX_PINNED_THREADS = 4;

const COLUMN_BY_STATUS: Record<ThreadListStatus, MissionControlColumn> = {
  approval: "needsYou",
  input: "needsYou",
  action: "needsYou",
  request: "needsYou",
  preparing: "working",
  working: "working",
  waiting: "working",
  // Only threads that were at work follow their connection.
  connecting: "working",
  reconnecting: "working",
  offline: "working",
  failed: "done",
  limited: "done",
  ready: "done",
};

export function missionControlColumn(thread: ThreadListStatusInput): MissionControlColumn {
  return COLUMN_BY_STATUS[resolveThreadListStatus(thread)];
}

/**
 * Pins or unpins a thread. `listedKeys` drops pins whose thread is gone, so they
 * do not hold a slot; pass null while threads are still loading.
 */
export function togglePinnedThread(
  pins: ReadonlyArray<string>,
  key: string,
  listedKeys: ReadonlySet<string> | null,
): ReadonlyArray<string> {
  if (pins.includes(key)) return pins.filter((pin) => pin !== key);
  const held = listedKeys === null ? pins : pins.filter((pin) => listedKeys.has(pin));
  return held.length >= MAX_PINNED_THREADS ? held : [...held, key];
}

/**
 * The bindings that decide whether a chord toggles Mission Control. An older server
 * lists its model picker rule after this client's defaults, where it would win the
 * shared chord, so that command is left out.
 */
export function missionControlKeybindings(
  keybindings: ResolvedKeybindingsConfig,
): ResolvedKeybindingsConfig {
  return keybindings.filter((binding) => binding.command !== "modelPicker.toggle");
}

/** The most recently active thread named as the management session, if any. */
export function findManagementThread<T extends { readonly title: string }>(
  threads: ReadonlyArray<T>,
  activityAt: (thread: T) => string | null,
): T | null {
  let found: T | null = null;
  for (const thread of threads) {
    if (!thread.title.toLowerCase().includes("si management")) continue;
    if (found === null || (activityAt(thread) ?? "") > (activityAt(found) ?? "")) found = thread;
  }
  return found;
}
