import type { SessionMessageInfo } from "@opencode/client"
import type { PlanItem, PlanProgress, PlanSnapshot, PlanStatus } from "./types"

const statuses = new Set<PlanStatus>(["pending", "in_progress", "completed", "cancelled"])
const promptPrefix = "You are a subagent spawned by another session.\n"
const clearPlan = Symbol("clearPlan")

type PlanToolResult = PlanSnapshot | typeof clearPlan | undefined

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null

export function parsePlanItems(value: unknown): PlanItem[] {
  const list = Array.isArray(value) ? value : isRecord(value) && Array.isArray(value.items) ? value.items : []
  return list.flatMap((entry) => {
    if (!isRecord(entry)) return []
    const title = typeof entry.title === "string" ? entry.title.trim() : typeof entry.content === "string" ? entry.content.trim() : ""
    const status = entry.status
    if (!title || typeof status !== "string" || !statuses.has(status as PlanStatus)) return []
    return [{ title: title.slice(0, 160), status: status as PlanStatus }]
  })
}

export function planFromMetadata(metadata: unknown): PlanSnapshot | undefined {
  if (!isRecord(metadata)) return undefined
  const plan = metadata.subagentPlan
  if (!isRecord(plan)) return undefined
  const items = parsePlanItems(plan.items)
  if (items.length === 0) return undefined
  return {
    items,
    source: "subagent_plan",
    updatedAt: typeof plan.updatedAt === "number" ? plan.updatedAt : undefined,
  }
}

const hasEmptyItems = (value: unknown): boolean =>
  (Array.isArray(value) && value.length === 0) ||
  (isRecord(value) && Array.isArray(value.items) && value.items.length === 0)

const hasEmptySubagentPlan = (metadata: unknown): boolean => {
  if (!isRecord(metadata)) return false
  const plan = metadata.subagentPlan
  return isRecord(plan) && Array.isArray(plan.items) && plan.items.length === 0
}

function readPlanFromTool(name: string | undefined, metadata: unknown, input?: unknown): PlanToolResult {
  if (name === "subagent_plan") {
    const direct = planFromMetadata(metadata)
    if (direct) return direct
    const items = parsePlanItems(input)
    if (items.length) return { items, source: "subagent_plan" }
    return hasEmptyItems(input) || hasEmptySubagentPlan(metadata) ? clearPlan : undefined
  }
  if (name === "todowrite") {
    if (isRecord(metadata) && Array.isArray(metadata.todos)) {
      const items = parsePlanItems(metadata.todos)
      if (items.length) return { items, source: "todowrite" }
      return metadata.todos.length === 0 ? clearPlan : undefined
    }
    const todos = isRecord(input) ? input.todos : undefined
    const items = parsePlanItems(todos)
    if (items.length) return { items, source: "todowrite" }
    return Array.isArray(todos) && todos.length === 0 ? clearPlan : undefined
  }
  return undefined
}

export function planFromTool(name: string | undefined, metadata: unknown, input?: unknown): PlanSnapshot | undefined {
  const result = readPlanFromTool(name, metadata, input)
  return result === clearPlan ? undefined : result
}

export function extractPlanFromMessages(messages: readonly SessionMessageInfo[]): PlanSnapshot | undefined {
  let start = 0
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index]?.type === "user") {
      start = index + 1
      break
    }
  }

  let plan: PlanSnapshot | undefined
  for (const message of messages.slice(start)) {
    if (message.type !== "assistant") continue
    for (const part of message.content) {
      if (part.type !== "tool" || part.state.status !== "completed") continue
      const result = readPlanFromTool(part.name, part.state.metadata, part.state.input)
      if (result === clearPlan) plan = undefined
      else if (result) plan = result
    }
  }
  return plan
}

/** Progress over non-cancelled items; `cancelled` counts the items the list still shows as cancelled. */
export function planProgress(plan: PlanSnapshot | undefined): PlanProgress | undefined {
  if (!plan) return undefined
  const active = plan.items.filter((item) => item.status !== "cancelled")
  if (active.length === 0) return undefined
  const completed = active.filter((item) => item.status === "completed").length
  return {
    completed,
    total: active.length,
    cancelled: plan.items.length - active.length,
    current: active.find((item) => item.status === "in_progress")?.title,
    fraction: completed / active.length,
  }
}

export function extractDelegatedPrompt(messages: readonly SessionMessageInfo[]): string | undefined {
  const first = messages.find((message) => message.type === "user")
  if (!first || first.type !== "user") return undefined
  const text = first.text.trim()
  if (!text) return undefined
  return text.startsWith(promptPrefix.trim()) ? text.slice(promptPrefix.trim().length).trim() : text
}