import type { SessionMessageInfo } from "@opencode/client"
import { failureFromMessages } from "./activity"
import { firstLine } from "./format"
import type { Lifecycle, PlanProgress, RunState } from "./types"

/** Display labels for each lifecycle. `idle` is "Waiting" (not executing, no outcome); `interrupted` is "Cancelled". */
export const lifecycleLabels: Readonly<Record<Lifecycle, string>> = {
  starting: "Starting",
  running: "Running",
  retrying: "Retrying",
  needsInput: "Needs input",
  idle: "Waiting",
  succeeded: "Done",
  failed: "Failed",
  interrupted: "Cancelled",
  unknown: "Unknown",
}

/** One-line explanations, e.g. for a status tooltip. */
export const lifecycleDescriptions: Readonly<Record<Lifecycle, string>> = {
  starting: "The subagent job was created and has not started its first step yet.",
  running: "The subagent is working.",
  retrying: "The last model request failed and will be retried.",
  needsInput: "The subagent is waiting for you to answer a permission request or form.",
  idle: "Not working right now and no outcome is recorded yet; it may be waiting to be resumed.",
  succeeded: "Finished successfully.",
  failed: "Stopped because of an error.",
  interrupted: "Cancelled or interrupted before it finished.",
  unknown: "No status information is available yet.",
}

export const needsInputLabels: Readonly<Record<"permission" | "form", string>> = {
  permission: "Needs permission",
  form: "Needs answer",
}

/**
 * The status cell text: the lifecycle label, made specific for needs-input ("Needs permission" / "Needs answer")
 * and retries ("Retry 2").
 */
export function statusLabel(lifecycle: Lifecycle, run?: Pick<RunState, "needsInput" | "retryAttempt">): string {
  if (lifecycle === "needsInput" && run?.needsInput) return needsInputLabels[run.needsInput]
  if (lifecycle === "retrying" && run?.retryAttempt) return `Retry ${run.retryAttempt}`
  return lifecycleLabels[lifecycle]
}

/**
 * Short single-line failure reason: the live `run.error` first, else the failed execution's error in the loaded
 * transcript. Undefined when no reason is known. Meant for rows whose lifecycle is `failed`.
 */
export function failureReason(
  run: Pick<RunState, "error"> | undefined,
  messages?: readonly SessionMessageInfo[],
  max = 140,
): string | undefined {
  return firstLine(run?.error, max) ?? (messages ? firstLine(failureFromMessages(messages), max) : undefined)
}

/** The retry reason as one short line, when the row is retrying and a reason is known. */
export function retryReason(run: Pick<RunState, "retryReason"> | undefined, max = 140): string | undefined {
  return firstLine(run?.retryReason, max)
}

/** Agent names as shown in sentences: first letter capitalised ("general" -> "General"). */
export function displayAgent(agent: string): string {
  const name = agent.trim()
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "Agent"
}

// ---------------------------------------------------------------------------------------------------------------
// Change ("seen") signature

export type ChangeBucket = "open" | "needsInput" | "failed" | "succeeded" | "interrupted"

const notableBuckets = new Set<ChangeBucket>(["needsInput", "failed", "succeeded", "interrupted"])

/** Lifecycle bucket for change tracking: starting/running/retrying/idle/unknown all fall into `open`. */
export function changeBucket(lifecycle: Lifecycle): ChangeBucket {
  switch (lifecycle) {
    case "needsInput":
    case "failed":
    case "succeeded":
    case "interrupted":
      return lifecycle
    default:
      return "open"
  }
}

export interface ChangeSignatureInput {
  lifecycle: Lifecycle
  goal: string
  progress?: Pick<PlanProgress, "completed">
}

/**
 * The one definition of a row's change signature: lifecycle bucket, plan completed count and goal. It deliberately
 * ignores the current tool, plan.updatedAt, tokens, steps and tools. A JSON string, safe to persist.
 */
export function changeSignature(row: ChangeSignatureInput): string {
  return JSON.stringify([changeBucket(row.lifecycle), row.progress?.completed ?? 0, row.goal])
}

function parseSignature(signature: string): [ChangeBucket, number, string] | undefined {
  try {
    const value: unknown = JSON.parse(signature)
    if (!Array.isArray(value) || value.length !== 3) return undefined
    const [bucket, completed, goal] = value
    if (typeof bucket !== "string" || typeof completed !== "number" || typeof goal !== "string") return undefined
    return [bucket as ChangeBucket, completed, goal]
  } catch {
    return undefined
  }
}

/**
 * Whether moving from `previous` to `next` signature deserves the "changed" marker: the goal or the completed count
 * changed, or the lifecycle moved INTO needs-input, failed, succeeded or interrupted. Leaving one of those for an
 * open state (for example a permission answered, the run continuing) is not a change. An unreadable previous
 * signature is treated as a baseline, not a change.
 */
export function isMeaningfulChange(previous: string, next: string): boolean {
  if (previous === next) return false
  const before = parseSignature(previous)
  const after = parseSignature(next)
  if (!before || !after) return false
  if (before[2] !== after[2] || before[1] !== after[1]) return true
  return before[0] !== after[0] && notableBuckets.has(after[0])
}

// ---------------------------------------------------------------------------------------------------------------
// Announcements

export interface AnnouncedRow {
  agent: string
  goal: string
  lifecycle: Lifecycle
  run?: Pick<RunState, "needsInput" | "error">
}

/**
 * Screen-reader announcement for a lifecycle transition, or undefined when it is not meaningful. Announces moving
 * into needs-input ("General · Draft plan needs input: permission"), failed ("… failed: <reason>"), succeeded
 * ("… is done") and interrupted ("… was cancelled"). `previous` undefined means first sight: no announcement.
 * `reason` overrides the failure reason (default: first line of `row.run.error`).
 */
export function lifecycleAnnouncement(
  previous: Lifecycle | undefined,
  row: AnnouncedRow,
  reason?: string,
): string | undefined {
  if (previous === undefined || previous === row.lifecycle) return undefined
  const subject = `${displayAgent(row.agent)} · ${firstLine(row.goal, 80) ?? "Subagent task"}`
  switch (row.lifecycle) {
    case "needsInput":
      return row.run?.needsInput ? `${subject} needs input: ${row.run.needsInput}` : `${subject} needs input`
    case "failed": {
      const why = firstLine(reason ?? row.run?.error, 120)
      return why ? `${subject} failed: ${why}` : `${subject} failed`
    }
    case "succeeded":
      return `${subject} is done`
    case "interrupted":
      return `${subject} was cancelled`
    default:
      return undefined
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Ordering and filtering

const groupOrder: Readonly<Record<Lifecycle, number>> = {
  needsInput: 0,
  failed: 1,
  starting: 2,
  running: 2,
  retrying: 2,
  idle: 3,
  succeeded: 4,
  interrupted: 5,
  unknown: 6,
}

/** Sort group of a lifecycle: needs input 0, failed 1, starting/running/retrying 2, waiting 3, done 4, cancelled 5. */
export function lifecycleGroup(lifecycle: Lifecycle): number {
  return groupOrder[lifecycle]
}

/** The fields the comparator reads; `SubagentView` satisfies it. */
export interface SortableRow {
  id: string
  lifecycle: Lifecycle
  startedAt?: number
  session: { time: { created: number } }
}

/**
 * Build a stable row comparator. Rows sort by lifecycle group (see `lifecycleGroup`); inside the failed group,
 * rows for which `isUnseen(id)` is true come first. Within a group: earliest `startedAt` first (missing start
 * sorts after known starts), then `session.time.created`, then ID. It never reads `time.updated`, so activity
 * does not reshuffle rows.
 */
export function rowComparator(isUnseen?: (id: string) => boolean): (a: SortableRow, b: SortableRow) => number {
  return (a, b) => {
    const group = lifecycleGroup(a.lifecycle) - lifecycleGroup(b.lifecycle)
    if (group !== 0) return group
    if (isUnseen && a.lifecycle === "failed") {
      const unseen = Number(isUnseen(b.id)) - Number(isUnseen(a.id))
      if (unseen !== 0) return unseen
    }
    const aStart = a.startedAt ?? Number.POSITIVE_INFINITY
    const bStart = b.startedAt ?? Number.POSITIVE_INFINITY
    if (aStart !== bStart) return aStart < bStart ? -1 : 1
    const created = a.session.time.created - b.session.time.created
    if (created !== 0) return created
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  }
}

/** `rowComparator()` without the unseen preference. */
export const compareRows = rowComparator()

/** Rows the "hide finished" toggle may hide: only succeeded. Failed and cancelled rows stay visible. */
export function isHideableFinished(lifecycle: Lifecycle): boolean {
  return lifecycle === "succeeded"
}

/** Whether a row is listed, given the "show finished" preference (`prefs.showCompleted`). */
export function shouldShowRow(lifecycle: Lifecycle, showFinished: boolean): boolean {
  return showFinished || !isHideableFinished(lifecycle)
}
