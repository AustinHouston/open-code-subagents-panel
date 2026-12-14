import type { JobSubagent, SessionInfo, TokenUsageInfo } from "@opencode/client"

export type PlanStatus = "pending" | "in_progress" | "completed" | "cancelled"

export interface PlanItem {
  title: string
  status: PlanStatus
}

export interface PlanSnapshot {
  items: PlanItem[]
  source: "subagent_plan" | "todowrite"
  updatedAt?: number
}

/**
 * Row lifecycle.
 * - `idle` ("Waiting"): the session is not executing and no outcome is recorded by the run, the job or the
 *   session. Usually the subagent has stopped between turns or has not been resumed; it is not finished.
 * - `interrupted` ("Cancelled"): the execution or job was interrupted or cancelled before it finished.
 * - `unknown`: only the placeholder of an empty run; `lifecycleOf` never returns it.
 */
export type Lifecycle = "starting" | "running" | "retrying" | "needsInput" | "idle" | "succeeded" | "failed" | "interrupted" | "unknown"

export interface RunState {
  lifecycle: Lifecycle
  startedAt?: number
  endedAt?: number
  steps: number
  tools: number
  modelActive: boolean
  currentTool?: string
  currentToolID?: string
  retryAttempt?: number
  /** Why the latest retry was scheduled (provider message), while or after retrying. */
  retryReason?: string
  needsInput?: "permission" | "form"
  /** Failure reason of the latest failed execution. */
  error?: string
}

export interface MonitorState {
  jobs: Record<string, JobSubagent>
  runs: Record<string, RunState>
  plans: Record<string, PlanSnapshot>
  toolNames: Record<string, string>
  permissions: Record<string, string>
  forms: Record<string, string>
}

export interface PlanProgress {
  completed: number
  /** Items that are not cancelled. */
  total: number
  /** Cancelled items, shown in the list but excluded from `total`. */
  cancelled: number
  current?: string
  fraction: number
}

export interface SubagentView {
  id: string
  parentID: string
  rootID: string
  title: string
  goal: string
  agent: string
  session: SessionInfo
  job?: JobSubagent
  run: RunState
  lifecycle: Lifecycle
  plan?: PlanSnapshot
  progress?: PlanProgress
  avatar: string
  tokens: TokenUsageInfo
  cost: number
  startedAt?: number
  endedAt?: number
}