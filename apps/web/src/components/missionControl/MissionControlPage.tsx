import { useAtomValue } from "@effect/atom-react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import type { EnvironmentThreadShell } from "@t3tools/client-runtime/state/shell";
import { filterVisibleThreadListThreads } from "@t3tools/client-runtime/state/thread-list";
import { effectiveSnoozed } from "@t3tools/client-runtime/state/thread-settled";
import { resolveThreadActivityTimestamp } from "@t3tools/client-runtime/state/thread-sort";
import type { EnvironmentId } from "@t3tools/contracts";
import { useNavigate } from "@tanstack/react-router";
import * as Schema from "effect/Schema";
import { useGT, useMessages } from "gt-react";
import {
  FolderGit2Icon,
  GitBranchIcon,
  PinIcon,
  PinOffIcon,
  SquareArrowOutUpRightIcon,
  StarIcon,
  WorkflowIcon,
} from "lucide-react";
import { useState } from "react";

import { isElectron } from "~/env";
import { useLocalStorage } from "~/hooks/useLocalStorage";
import { useSidebarProjectGroups } from "~/hooks/useSidebarProjectGroups";
import { workspaceAreaProps } from "~/lib/workspaceFocus";
import { cn } from "~/lib/utils";
import { textDirection } from "~/textDirection";
import { buildThreadRouteParams } from "~/threadRoutes";
import {
  useAllEnvironmentShellsBootstrapped,
  useDelegatedUnderParent,
  useQuietThreadShells,
  useThreadShell,
  useThreadVisibleTurnItems,
} from "~/state/entities";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { sidebarProviderEntriesAtom } from "../Sidebar";
import { resolveThreadStatusPill, useSnoozeWakeClock } from "../Sidebar.logic";
import type { SidebarProviderEntry } from "../sidebar/SidebarThreadRow";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { SidebarInset } from "../ui/sidebar";
import { Toggle, ToggleGroup } from "../ui/toggle-group";
import { WorkspaceBreadcrumb, WorkspaceBreadcrumbItem } from "../WorkspaceBreadcrumb";
import { useWorkflowEnvironmentIds } from "../workflows/useWorkflowEnvironmentIds";
import { WorkspacePageHeader } from "../WorkspacePageHeader";
import {
  findManagementThread,
  MAX_PINNED_THREADS,
  missionControlColumn,
  togglePinnedThread,
  type MissionControlColumn,
} from "./missionControl.logic";

const ALL_PROJECTS = "all";
const COLUMN_PAGE_SIZE = 30;
const NO_EXCLUDED_ENVIRONMENTS: ReadonlySet<EnvironmentId> = new Set();
const Pins = Schema.Array(Schema.String);
const View = Schema.Literals(["board", "grid"]);

const threadKeyOf = (thread: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

interface ThreadItem {
  readonly thread: EnvironmentThreadShell;
  readonly key: string;
  readonly projectName: string | null;
  readonly provider: SidebarProviderEntry | null;
}

function useOpenThread() {
  const navigate = useNavigate();
  return (thread: EnvironmentThreadShell) =>
    void navigate({
      to: "/$environmentId/$threadId",
      params: buildThreadRouteParams(scopeThreadRef(thread.environmentId, thread.id)),
    });
}

function ThreadStatus({ thread }: { thread: EnvironmentThreadShell }) {
  const gt = useGT();
  const m = useMessages();
  const pill = resolveThreadStatusPill({ thread });
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 text-xs",
        pill?.colorClass ?? "text-muted-foreground",
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", pill?.dotClass ?? "bg-border")} />
      {pill ? m(pill.label) : gt({ context: "thread status, nothing running" })`Idle`}
    </span>
  );
}

function ThreadBadges({ item }: { item: ThreadItem }) {
  const { thread, provider } = item;
  const model = thread.modelSelection.model;
  const modelName = provider?.models.find((candidate) => candidate.slug === model)?.name ?? model;
  const worktreeName = thread.worktreePath?.split(/[\\/]/).findLast(Boolean);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <Badge variant="outline" size="sm">
        {provider ? (
          <ProviderInstanceIcon
            driverKind={provider.driverKind}
            displayName={provider.displayName}
            accentColor={provider.accentColor}
            acpRegistryAgentId={provider.acpRegistryAgentId}
            acpRegistryIconUrl={provider.acpRegistryIconUrl}
            size="compact"
            iconClassName="size-3"
          />
        ) : null}
        {modelName}
      </Badge>
      {thread.branch ? (
        <Badge variant="secondary" size="sm" title={thread.branch}>
          <GitBranchIcon />
          <span className="max-w-40 truncate">{thread.branch}</span>
        </Badge>
      ) : null}
      {worktreeName ? (
        <Badge variant="secondary" size="sm" title={thread.worktreePath ?? undefined}>
          <FolderGit2Icon />
          <span className="max-w-40 truncate">{worktreeName}</span>
        </Badge>
      ) : null}
    </div>
  );
}

function ThreadCard({
  item,
  pinned,
  pinDisabled,
  onTogglePin,
}: {
  item: ThreadItem;
  pinned: boolean;
  pinDisabled: boolean;
  onTogglePin: (key: string) => void;
}) {
  const gt = useGT();
  const openThread = useOpenThread();
  const { thread } = item;
  return (
    <li className="relative flex flex-col gap-2 rounded-lg border border-border bg-card p-3 text-card-foreground hover:bg-accent/50">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={() => openThread(thread)}
          dir={textDirection(thread.title)}
          className="min-w-0 flex-1 cursor-pointer text-left text-sm font-medium outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
        >
          <span className="line-clamp-2 break-words">{thread.title}</span>
        </button>
        <Button
          variant="ghost-muted"
          size="icon-micro"
          className="relative"
          disabled={pinDisabled}
          aria-pressed={pinned}
          aria-label={pinned ? gt`Unpin from grid` : gt`Pin to grid`}
          title={
            pinDisabled ? gt`The grid is full` : pinned ? gt`Unpin from grid` : gt`Pin to grid`
          }
          onClick={() => onTogglePin(item.key)}
        >
          {pinned ? <PinOffIcon /> : <PinIcon />}
        </Button>
      </div>
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate text-xs text-muted-foreground">{item.projectName}</span>
        <ThreadStatus thread={thread} />
      </div>
      <ThreadBadges item={item} />
    </li>
  );
}

function BoardColumn({
  title,
  items,
  pinnedKeys,
  gridFull,
  onTogglePin,
}: {
  title: string;
  items: ReadonlyArray<ThreadItem>;
  pinnedKeys: ReadonlySet<string>;
  gridFull: boolean;
  onTogglePin: (key: string) => void;
}) {
  const gt = useGT();
  const [limit, setLimit] = useState(COLUMN_PAGE_SIZE);
  return (
    <section aria-label={title} className="flex min-h-0 flex-col gap-2 rounded-xl bg-muted/40 p-2">
      <h2 className="flex items-center gap-2 px-1 text-sm font-medium">
        {title}
        <Badge variant="secondary" size="sm">
          {items.length}
        </Badge>
      </h2>
      <ul className="flex min-h-0 flex-col gap-2 md:overflow-y-auto">
        {items.slice(0, limit).map((item) => (
          <ThreadCard
            key={item.key}
            item={item}
            pinned={pinnedKeys.has(item.key)}
            pinDisabled={gridFull && !pinnedKeys.has(item.key)}
            onTogglePin={onTogglePin}
          />
        ))}
        {items.length === 0 ? (
          <li className="px-1 py-3 text-xs text-muted-foreground">{gt`No threads`}</li>
        ) : null}
        {items.length > limit ? (
          <li>
            <Button
              variant="ghost-muted"
              size="compact"
              onClick={() => setLimit(limit + COLUMN_PAGE_SIZE)}
            >
              {gt`Show more`}
            </Button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/** The tile's newest message. Only pinned threads load their timeline. */
function LatestMessage({ thread }: { thread: EnvironmentThreadShell }) {
  const gt = useGT();
  const items = useThreadVisibleTurnItems(scopeThreadRef(thread.environmentId, thread.id));
  let text: string | null = null;
  for (let index = items.length - 1; index >= 0 && text === null; index -= 1) {
    const { item } = items[index]!;
    if (item.type === "assistant_message" || item.type === "user_message") {
      text = item.text.trim() || null;
    }
  }
  return (
    // Bottom-aligned, so a long or streaming message shows its newest lines.
    <div className="flex min-h-24 flex-1 flex-col justify-end overflow-hidden text-sm text-muted-foreground">
      <p dir={textDirection(text ?? "")} className="whitespace-pre-wrap break-words">
        {text?.slice(-2000) ?? gt`No messages to show yet`}
      </p>
    </div>
  );
}

function GridTile({ item, onUnpin }: { item: ThreadItem; onUnpin: (key: string) => void }) {
  const gt = useGT();
  const openThread = useOpenThread();
  // The grid's list holds through streaming ticks; a tile follows its thread live.
  const thread =
    useThreadShell(scopeThreadRef(item.thread.environmentId, item.thread.id)) ?? item.thread;
  return (
    <article className="flex min-h-64 flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card p-3 text-card-foreground md:min-h-0">
      <div className="flex items-center gap-2">
        <h2
          dir={textDirection(thread.title)}
          className="min-w-0 flex-1 truncate text-sm font-medium"
        >
          {thread.title}
        </h2>
        <ThreadStatus thread={thread} />
        <Button
          variant="ghost-muted"
          size="icon-micro"
          aria-label={gt`Open thread`}
          title={gt`Open thread`}
          onClick={() => openThread(thread)}
        >
          <SquareArrowOutUpRightIcon />
        </Button>
        <Button
          variant="ghost-muted"
          size="icon-micro"
          aria-label={gt`Unpin from grid`}
          title={gt`Unpin from grid`}
          onClick={() => onUnpin(item.key)}
        >
          <PinOffIcon />
        </Button>
      </div>
      <span className="truncate text-xs text-muted-foreground">{item.projectName}</span>
      <ThreadBadges item={{ ...item, thread }} />
      <LatestMessage thread={thread} />
    </article>
  );
}

export function MissionControlPage() {
  const gt = useGT();
  const threads = useQuietThreadShells();
  const delegatedUnderParent = useDelegatedUnderParent();
  const bootstrapped = useAllEnvironmentShellsBootstrapped();
  const projectGroups = useSidebarProjectGroups(NO_EXCLUDED_ENVIRONMENTS);
  const providers = useAtomValue(sidebarProviderEntriesAtom);
  const [view, setView] = useLocalStorage("t3code:mission-control:view", "board", View);
  const [pins, setPins] = useLocalStorage("t3code:mission-control:pins", [], Pins);
  const [projectFilter, setProjectFilter] = useState(ALL_PROJECTS);
  // Re-renders when a snoozed thread is due to wake.
  const wakeClockMs = useSnoozeWakeClock(threads);
  const navigate = useNavigate();
  const openThread = useOpenThread();
  const workflowsReachable = useWorkflowEnvironmentIds().length > 0;

  const groupByProject = new Map(
    projectGroups.flatMap((group) =>
      group.memberProjectRefs.map(
        (ref) => [`${ref.environmentId}:${ref.projectId}`, group] as const,
      ),
    ),
  );
  const now = new Date(wakeClockMs).toISOString();
  const listed = filterVisibleThreadListThreads(threads, { delegatedUnderParent });
  const items = listed.map((thread): ThreadItem => {
    const group = groupByProject.get(`${thread.environmentId}:${thread.projectId}`);
    const instanceId = thread.runtime?.providerInstanceId ?? thread.modelSelection.instanceId;
    return {
      thread,
      key: threadKeyOf(thread),
      projectName: group?.displayName ?? null,
      provider: providers.get(thread.environmentId)?.get(instanceId) ?? null,
    };
  });
  const itemByKey = new Map(items.map((item) => [item.key, item] as const));
  const listedKeys = bootstrapped ? new Set(itemByKey.keys()) : null;
  const pinned = pins.flatMap((key) => itemByKey.get(key) ?? []).slice(0, MAX_PINNED_THREADS);
  const pinnedKeys = new Set(pinned.map((item) => item.key));
  const togglePin = (key: string) => setPins((held) => togglePinnedThread(held, key, listedKeys));

  const projectsWithThreads = projectGroups.filter((group) =>
    listed.some(
      (thread) =>
        groupByProject.get(`${thread.environmentId}:${thread.projectId}`)?.projectKey ===
        group.projectKey,
    ),
  );
  // A filtered project can lose its last thread; fall back to showing everything.
  const activeFilter = projectsWithThreads.some((group) => group.projectKey === projectFilter)
    ? projectFilter
    : ALL_PROJECTS;

  const managementThread = findManagementThread(listed, resolveThreadActivityTimestamp);

  const columns: Record<MissionControlColumn, ThreadItem[]> = {
    working: [],
    needsYou: [],
    done: [],
  };
  const sorted = items
    .filter(
      ({ thread }) =>
        !effectiveSnoozed(thread, { now }) &&
        (activeFilter === ALL_PROJECTS ||
          groupByProject.get(`${thread.environmentId}:${thread.projectId}`)?.projectKey ===
            activeFilter),
    )
    .map((item) => ({ item, at: resolveThreadActivityTimestamp(item.thread) ?? "" }))
    .toSorted((left, right) => right.at.localeCompare(left.at));
  for (const { item } of sorted) columns[missionControlColumn(item.thread)].push(item);

  const columnTitles: ReadonlyArray<readonly [MissionControlColumn, string]> = [
    ["working", gt`Working / Running`],
    ["needsYou", gt`Needs You`],
    ["done", gt`Done / Idle`],
  ];

  return (
    <SidebarInset
      {...workspaceAreaProps("mission-control", 1)}
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <WorkspacePageHeader electron={isElectron} className="border-b">
        <WorkspaceBreadcrumb ariaLabel={gt`Mission Control breadcrumb`} className="flex-1">
          <WorkspaceBreadcrumbItem current>
            <h1 className="truncate">{gt`Mission Control`}</h1>
          </WorkspaceBreadcrumbItem>
        </WorkspaceBreadcrumb>
        {managementThread ? (
          <Button
            variant="outline"
            size="compact"
            aria-label={gt`Open the management session`}
            title={managementThread.title}
            onClick={() => openThread(managementThread)}
          >
            <StarIcon />
            <span className="max-sm:sr-only">{gt`Management Session`}</span>
          </Button>
        ) : null}
        {workflowsReachable ? (
          <Button
            variant="ghost-muted"
            size="compact"
            aria-label={gt`Workflows`}
            onClick={() => void navigate({ to: "/workflows" })}
          >
            <WorkflowIcon />
            <span className="max-sm:sr-only">{gt`Workflows`}</span>
          </Button>
        ) : null}
        <ToggleGroup
          aria-label={gt`Mission Control view`}
          value={[view]}
          onValueChange={([next]) => {
            if (next === "board" || next === "grid") setView(next);
          }}
        >
          <Toggle value="board">{gt({ context: "kanban view" })`Board`}</Toggle>
          <Toggle value="grid">{gt({ context: "split view of pinned threads" })`Grid`}</Toggle>
        </ToggleGroup>
      </WorkspacePageHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 md:overflow-hidden">
        {view === "board" ? (
          <>
            <ToggleGroup
              aria-label={gt`Filter by project`}
              variant="default"
              size="xs"
              className="max-w-full shrink-0 flex-wrap"
              value={[activeFilter]}
              onValueChange={([next]) => setProjectFilter(next ?? ALL_PROJECTS)}
            >
              <Toggle variant="pill" value={ALL_PROJECTS}>
                {gt`All projects`}
              </Toggle>
              {projectsWithThreads.map((group) => (
                <Toggle key={group.projectKey} variant="pill" value={group.projectKey}>
                  {group.displayName}
                </Toggle>
              ))}
            </ToggleGroup>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-3 md:grid-rows-1">
              {columnTitles.map(([column, title]) => (
                <BoardColumn
                  // Reset paging when the filter changes.
                  key={`${column}:${activeFilter}`}
                  title={title}
                  items={columns[column]}
                  pinnedKeys={pinnedKeys}
                  gridFull={pinned.length >= MAX_PINNED_THREADS}
                  onTogglePin={togglePin}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-2 md:grid-rows-2">
            {pinned.map((item) => (
              <GridTile key={item.key} item={item} onUnpin={togglePin} />
            ))}
            {Array.from({ length: MAX_PINNED_THREADS - pinned.length }, (_, slot) => (
              <div
                key={slot}
                className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border p-3 text-center text-sm text-muted-foreground"
              >
                {gt`Empty slot`}
                <Button variant="ghost-muted" size="compact" onClick={() => setView("board")}>
                  {gt`Pin a thread from the board`}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </SidebarInset>
  );
}
