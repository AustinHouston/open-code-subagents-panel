import type { OpenCodeEvent } from "@opencode/client"
import type { MessageActivity } from "./activity"
import type { PendingInput } from "./pending"
import { planFromMetadata, planFromTool } from "./plan"
import type { Lifecycle, MonitorState, PlanSnapshot, RunState } from "./types"

export const emptyRun = (): RunState => ({ lifecycle: "unknown", steps: 0, tools: 0, modelActive: false })

export const initialMonitorState = (): MonitorState => ({
  jobs: {},
  runs: {},
  plans: {},
  toolNames: {},
  permissions: {},
  forms: {},
})

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

const errorMessage = (value: unknown): string | undefined => {
  if (!isRecord(value)) return undefined
  const message = value.message
  return typeof message === "string" ? message : undefined
}

function run(state: MonitorState, sessionID: string, update: (run: RunState) => RunState): MonitorState {
  return {
    ...state,
    runs: {
      ...state.runs,
      [sessionID]: update(state.runs[sessionID] ?? emptyRun()),
    },
  }
}

function plan(state: MonitorState, sessionID: string, value: MonitorState["plans"][string] | undefined): MonitorState {
  if (!value) return state
  return { ...state, plans: { ...state.plans, [sessionID]: value } }
}

function pendingInput(state: MonitorState, sessionID: string): "permission" | "form" | undefined {
  if (Object.values(state.permissions).includes(sessionID)) return "permission"
  if (Object.values(state.forms).includes(sessionID)) return "form"
  return undefined
}

function clearInput(state: MonitorState, sessionID: string): MonitorState {
  if (!state.runs[sessionID]) return state
  return run(state, sessionID, (current) => ({ ...current, needsInput: pendingInput(state, sessionID) }))
}

function clearSessionInputs(state: MonitorState, sessionID: string) {
  return {
    permissions: Object.fromEntries(Object.entries(state.permissions).filter(([, id]) => id !== sessionID)),
    forms: Object.fromEntries(Object.entries(state.forms).filter(([, id]) => id !== sessionID)),
  }
}

function finishRun(state: MonitorState, sessionID: string, update: (run: RunState) => RunState): MonitorState {
  const next = run(state, sessionID, update)
  return { ...next, ...clearSessionInputs(next, sessionID) }
}

function planUpdate(
  state: MonitorState,
  sessionID: string,
  value: PlanSnapshot | undefined,
  clear: boolean,
): MonitorState {
  if (value) return { ...state, plans: { ...state.plans, [sessionID]: value } }
  if (!clear) return state
  const plans = { ...state.plans }
  delete plans[sessionID]
  return { ...state, plans }
}

export function reduceMonitor(state: MonitorState, event: OpenCodeEvent): MonitorState {
  switch (event.type) {
    case "session.execution.started": {
      const sessionID = event.data.sessionID
      const next = run(state, sessionID, () => ({
        ...emptyRun(),
        lifecycle: "running",
        startedAt: event.created,
      }))
      const plans = { ...next.plans }
      delete plans[sessionID]
      return { ...next, ...clearSessionInputs(next, sessionID), plans }
    }
    case "session.execution.succeeded":
      return finishRun(state, event.data.sessionID, (current) => ({
        ...current,
        lifecycle: "succeeded",
        endedAt: event.created,
        modelActive: false,
        currentTool: undefined,
        currentToolID: undefined,
        needsInput: undefined,
      }))
    case "session.execution.failed":
      return finishRun(state, event.data.sessionID, (current) => ({
        ...current,
        lifecycle: "failed",
        endedAt: event.created,
        modelActive: false,
        currentTool: undefined,
        currentToolID: undefined,
        needsInput: undefined,
        error: errorMessage(event.data.error),
      }))
    case "session.execution.interrupted":
      return finishRun(state, event.data.sessionID, (current) => ({
        ...current,
        lifecycle: "interrupted",
        endedAt: event.created,
        modelActive: false,
        currentTool: undefined,
        currentToolID: undefined,
        needsInput: undefined,
      }))
    case "session.status": {
      const status = event.data.status
      if (status.type === "retry") {
        return run(state, event.data.sessionID, (current) => ({
          ...current,
          lifecycle: "retrying",
          retryAttempt: status.attempt,
          retryReason: status.message?.trim() || current.retryReason,
        }))
      }
      if (status.type === "busy") {
        return run(state, event.data.sessionID, (current) =>
          current.lifecycle === "succeeded" || current.lifecycle === "failed" || current.lifecycle === "interrupted"
            ? { ...current, lifecycle: "running", endedAt: undefined }
            : { ...current, lifecycle: current.lifecycle === "retrying" ? "retrying" : "running" },
        )
      }
      return run(state, event.data.sessionID, (current) =>
        current.lifecycle === "running" || current.lifecycle === "retrying" || current.lifecycle === "starting"
          ? { ...current, lifecycle: "idle", modelActive: false }
          : current,
      )
    }
    case "session.retry.scheduled":
      return run(state, event.data.sessionID, (current) => ({
        ...current,
        lifecycle: "retrying",
        retryAttempt: event.data.attempt,
        retryReason: errorMessage(event.data.error) ?? current.retryReason,
      }))
    case "session.step.started":
      return run(state, event.data.sessionID, (current) => ({ ...current, modelActive: true }))
    case "session.step.ended":
      // A step that ends after a retry means the retry went through.
      return run(state, event.data.sessionID, (current) => ({
        ...current,
        modelActive: false,
        steps: current.steps + 1,
        ...(current.lifecycle === "retrying" ? { lifecycle: "running" as const, retryAttempt: undefined, retryReason: undefined } : {}),
      }))
    case "session.tool.input.started":
      return {
        ...run(state, event.data.sessionID, (current) => ({
          ...current,
          currentTool: event.data.name,
          currentToolID: event.data.id,
        })),
        toolNames: { ...state.toolNames, [event.data.id]: event.data.name },
      }
    case "session.tool.called":
      return run(state, event.data.sessionID, (current) => ({ ...current, tools: current.tools + 1 }))
    case "session.tool.progress": {
      const next = state.runs[event.data.sessionID] ? run(state, event.data.sessionID, (current) => ({ ...current })) : state
      const metadata = event.data.metadata
      const clear = isRecord(metadata) && "subagentPlan" in metadata
      return planUpdate(next, event.data.sessionID, planFromMetadata(metadata), clear)
    }
    case "session.tool.success": {
      const name = state.toolNames[event.data.id]
      const next = run(state, event.data.sessionID, (current) => ({
        ...current,
        currentTool: current.currentToolID === event.data.id ? undefined : current.currentTool,
        currentToolID: current.currentToolID === event.data.id ? undefined : current.currentToolID,
      }))
      const toolNames = { ...next.toolNames }
      delete toolNames[event.data.id]
      const direct = planFromMetadata(event.data.metadata)
      const snapshot = name ? planFromTool(name, event.data.metadata) : direct
      const clear = name === "subagent_plan" || name === "todowrite" || !!direct
      return planUpdate({ ...next, toolNames }, event.data.sessionID, snapshot, clear)
    }
    case "session.tool.failed": {
      const next = run(state, event.data.sessionID, (current) => ({
        ...current,
        currentTool: current.currentToolID === event.data.id ? undefined : current.currentTool,
        currentToolID: current.currentToolID === event.data.id ? undefined : current.currentToolID,
      }))
      const toolNames = { ...next.toolNames }
      delete toolNames[event.data.id]
      return { ...next, toolNames }
    }
    case "permission.asked":
      return {
        ...run(state, event.data.sessionID, (current) => ({ ...current, needsInput: "permission" })),
        permissions: { ...state.permissions, [event.data.id]: event.data.sessionID },
      }
    case "permission.replied": {
      const sessionID = state.permissions[event.data.requestID]
      if (!sessionID) return state
      const permissions = { ...state.permissions }
      delete permissions[event.data.requestID]
      return clearInput({ ...state, permissions }, sessionID)
    }
    case "form.created":
      return {
        ...run(state, event.data.form.sessionID, (current) => ({ ...current, needsInput: "form" })),
        forms: { ...state.forms, [event.data.form.id]: event.data.form.sessionID },
      }
    case "form.replied":
    case "form.cancelled": {
      const sessionID = state.forms[event.data.id]
      if (!sessionID) return state
      const forms = { ...state.forms }
      delete forms[event.data.id]
      return clearInput({ ...state, forms }, sessionID)
    }
    case "experimental.job.updated": {
      const info = event.data.info
      if (info.kind !== "subagent") return state
      const jobs = { ...state.jobs, [info.childSessionID]: info }
      if (info.status === "running" && !state.runs[info.childSessionID]) {
        return { ...state, jobs, runs: { ...state.runs, [info.childSessionID]: { ...emptyRun(), lifecycle: "starting", startedAt: info.time.started } } }
      }
      return { ...state, jobs }
    }
    case "session.deleted": {
      const sessionID = event.data.sessionID
      const jobs = { ...state.jobs }
      const runs = { ...state.runs }
      const plans = { ...state.plans }
      const permissions = Object.fromEntries(Object.entries(state.permissions).filter(([, id]) => id !== sessionID))
      const forms = Object.fromEntries(Object.entries(state.forms).filter(([, id]) => id !== sessionID))
      delete jobs[sessionID]
      delete runs[sessionID]
      delete plans[sessionID]
      return { ...state, jobs, runs, plans, permissions, forms }
    }
    default:
      return state
  }
}

/**
 * Seed pending permission and form requests loaded on refresh (see `loadPendingInput`). For every session in
 * `pending.sessions` the stored requests are replaced by the loaded ones and `run.needsInput` is recomputed exactly
 * as the live `permission.*` / `form.*` events do; sessions that were not loaded keep their current state. A run is
 * created only when a session has pending input.
 */
export function seedPendingInput(state: MonitorState, pending: PendingInput): MonitorState {
  const loaded = new Set(pending.sessions)
  if (loaded.size === 0) return state
  const keep = (entries: Record<string, string>) => Object.entries(entries).filter(([, id]) => !loaded.has(id))
  const loadedOnly = (entries: Record<string, string>) => Object.entries(entries).filter(([, id]) => loaded.has(id))
  let next: MonitorState = {
    ...state,
    permissions: Object.fromEntries([...keep(state.permissions), ...loadedOnly(pending.permissions)]),
    forms: Object.fromEntries([...keep(state.forms), ...loadedOnly(pending.forms)]),
  }
  for (const sessionID of loaded) {
    const needsInput = pendingInput(next, sessionID)
    if (!next.runs[sessionID] && !needsInput) continue
    if (next.runs[sessionID]?.needsInput === needsInput) continue
    next = run(next, sessionID, (current) => ({ ...current, needsInput }))
  }
  return next
}

/**
 * Seed step/tool counts and the failure reason derived from a session's loaded messages (see
 * `activityFromMessages`). Counts never go down, so live counting since mount wins when it saw more; an existing
 * live error is kept. Does not create a run when there is nothing to record.
 */
export function seedRunActivity(state: MonitorState, sessionID: string, activity: MessageActivity): MonitorState {
  const current = state.runs[sessionID]
  if (!current && activity.steps === 0 && activity.tools === 0 && !activity.error) return state
  const base = current ?? emptyRun()
  const steps = Math.max(base.steps, activity.steps)
  const tools = Math.max(base.tools, activity.tools)
  const error = base.error ?? activity.error
  if (current && steps === current.steps && tools === current.tools && error === current.error) return state
  return run(state, sessionID, (existing) => ({ ...existing, steps, tools, ...(error ? { error } : {}) }))
}

/**
 * Derive a row's lifecycle. `idle` means: not executing now, and no outcome is known from the run, the job or the
 * session (the UI labels it "Waiting"). It is not a finished state.
 */
export function lifecycleOf(input: {
  running: boolean
  job?: MonitorState["jobs"][string]
  run?: RunState
  outcome?: "succeeded" | "failed" | "interrupted"
}): Lifecycle {
  const run = input.run
  if (run?.needsInput) return "needsInput"
  if (input.running) {
    if (run?.lifecycle === "retrying") return "retrying"
    return "running"
  }
  if (run?.lifecycle === "succeeded" || run?.lifecycle === "failed" || run?.lifecycle === "interrupted") return run.lifecycle
  if (input.job?.status === "completed") return "succeeded"
  if (input.job?.status === "error") return "failed"
  if (input.job?.status === "cancelled") return "interrupted"
  if (input.outcome) return input.outcome
  if (run?.lifecycle === "starting") return "starting"
  if (run?.lifecycle === "needsInput") return "needsInput"
  if (run?.lifecycle === "retrying") return "retrying"
  if (run?.lifecycle === "running") return "idle"
  return "idle"
}