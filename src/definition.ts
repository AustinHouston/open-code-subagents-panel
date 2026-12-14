import { Schema } from "effect"
import { Plugin, Store } from "@opencode/plugin/gui"

export const Preferences = Schema.Struct({
  /** Show succeeded rows (the "Done" group is open). Failed and cancelled rows are always listed. */
  showCompleted: Schema.Boolean,
  /** One-line rows with 1× raccoons. */
  compact: Schema.Boolean,
})

export const AvatarBook = Schema.Struct({
  entries: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      avatar: Schema.String,
    }),
  ),
})

/** Persisted change ("seen") state per row; see `src/core/seen.ts`. */
export const SeenBook = Schema.Struct({
  entries: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      signature: Schema.String,
      unseen: Schema.Boolean,
      at: Schema.Number,
    }),
  ),
})

export const definition = Plugin.define({
  stores: {
    prefs: Store.global(Preferences, { showCompleted: true, compact: false }),
    avatars: Store.global(AvatarBook, { entries: [] }),
    seen: Store.global(SeenBook, { entries: [] }),
  },
  i18n: {
    en: {
      "panel.title": "Subagents",
      "panel.emptyTitle": "No subagents yet",
      "panel.emptyBody":
        "When this session hands work to a subagent, it shows up here with its own raccoon, its plan and its status.",
      "panel.loading": "Looking for subagents…",
      "panel.errorTitle": "Couldn't load subagents",
      "panel.errorBody": "The OpenCode server didn't answer. Check that it is running, then try again.",
      "panel.retry": "Try again",
      "panel.showDetails": "Show details",
      "panel.hideDetails": "Hide details",
      "panel.summary.needsYou": "{{count}} needs you",
      "panel.summary.running": "{{count}} running",
      "panel.summary.failed": "{{count}} failed",
      "panel.summary.waiting": "{{count}} waiting",
      "panel.summary.done": "{{count}} done",
      "panel.summary.new": "{{count}} new",
      "panel.summary.idle": "Nothing running",
      "panel.tokens": "{{count}} tokens",
      "panel.tokensNote": "Input, output and reasoning tokens across all subagents. Cache reads and writes are in each row's details.",
      "panel.newNote": "New: the status, goal or plan changed since you last opened the row. Opening it, or Mark all seen, clears the dot.",
      "panel.markAllSeen": "Mark all seen",
      "panel.compact": "Compact rows",
      "panel.refresh": "Refresh",
      "panel.column.crew": "Crew / goal",
      "panel.column.status": "Status",
      "panel.column.time": "Time",
      "panel.finished": "Done ({{count}})",
      "panel.finishedShow": "Show done subagents",
      "panel.finishedHide": "Hide done subagents",
      "panel.allFinished": "Nothing running. Done subagents are tucked away below.",
      "panel.new": "new since you last looked",
      "panel.details": "Subagent details",
      "panel.open": "Open session",
      "panel.openShort": "Open",
      "panel.openRow": "Open {{name}} session",
      "panel.waitingPermission": "Waiting on permission",
      "panel.waitingAnswer": "Waiting on your answer",
      "panel.failedReason": "Failed: {{reason}}",
      "panel.failedNoReason": "Failed. No reason was reported",
      "panel.retryReason": "Retry {{attempt}}: {{reason}}",
      "panel.retryNoReason": "Retrying after a failed model request",
      "panel.thinking": "Thinking",
      "panel.working": "Working",
      "panel.starting": "Starting up",
      "panel.idle": "Paused between turns, no outcome yet",
      "panel.took": "Took {{time}}",
      "panel.cancelledAfter": "Cancelled after {{time}}",
      "panel.ended": "ended {{ago}}",
      "panel.runningFor": "Running for {{time}}",
      "panel.plan": "Plan",
      "panel.planReported": "reported by the agent",
      "panel.planNote": "Agent-reported progress, not independently verified",
      "panel.noPlan": "No plan reported.",
      "panel.noPlanHint":
        "Plans come from the agent's subagent_plan or todo updates. With a remote OpenCode server, that server needs this plugin too.",
      "panel.error": "Error",
      "panel.retrying": "Retry",
      "panel.activity": "Activity",
      "panel.steps.one": "{{count}} step",
      "panel.steps.other": "{{count}} steps",
      "panel.tools.one": "{{count}} tool call",
      "panel.tools.other": "{{count}} tool calls",
      "panel.fullPrompt": "Delegated prompt",
      "panel.showPrompt": "Show full prompt",
      "panel.hidePrompt": "Show less",
      "panel.model": "Model",
      "panel.session": "Session",
      "panel.tokensLabel": "Tokens",
      "panel.time": "Time",
      "command.toggle": "Subagents: Toggle panel",
      "command.group": "View",
      "menu.open": "Subagents",
      "status.starting": "Starting",
      "status.running": "Running",
      "status.retrying": "Retrying",
      "status.needsInput": "Needs you",
      "status.idle": "Waiting",
      "status.succeeded": "Done",
      "status.failed": "Failed",
      "status.interrupted": "Cancelled",
      "status.unknown": "Unknown",
      "avatar.tooltip": "{{job}} raccoon",
    },
  },
})
