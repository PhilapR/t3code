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
