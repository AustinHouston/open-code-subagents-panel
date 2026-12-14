import type { SessionMessageInfo } from "@opencode/client"

/** What the loaded transcript says about the current execution. */
export interface MessageActivity {
  /** Completed model steps (assistant messages that finished without an error). */
  steps: number
  /** Tool calls that were actually called (running, completed or errored). */
  tools: number
  /** Failure message of the current execution, when it ended in failure. */
  error?: string
}

const calledToolStates = new Set(["running", "completed", "error"])

/** Messages of the current execution: everything after the last user message. */
export function currentExecution(messages: readonly SessionMessageInfo[]): readonly SessionMessageInfo[] {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index]?.type === "user") return messages.slice(index + 1)
  }
  return messages
}

/**
 * The failure message of the current execution, read from the transcript: the last `idle` message decides the
 * outcome; a failed idle uses its own error, then the last assistant error. With no idle message yet, the last
 * assistant error is used. Returns undefined when the execution did not fail or carries no message.
 */
export function failureFromMessages(messages: readonly SessionMessageInfo[]): string | undefined {
  const window = currentExecution(messages)
  let idle: Extract<SessionMessageInfo, { type: "idle" }> | undefined
  let assistantError: string | undefined
  for (const message of window) {
    if (message.type === "idle") idle = message
    else if (message.type === "assistant" && message.error?.message) assistantError = message.error.message
    else if (message.type === "compaction" && message.status === "failed" && message.error?.message) {
      assistantError = message.error.message
    }
  }
  if (idle && idle.outcome !== "failed") return undefined
  return idle?.error?.message || assistantError || undefined
}

/**
 * Step and tool counts of the current execution, derived from loaded messages so rows that were not watched live
 * still show them. Only the loaded message window is counted, so very long runs may be undercounted.
 */
export function activityFromMessages(messages: readonly SessionMessageInfo[]): MessageActivity {
  let steps = 0
  let tools = 0
  for (const message of currentExecution(messages)) {
    if (message.type !== "assistant") continue
    if (message.time?.completed !== undefined && !message.error) steps++
    for (const part of message.content ?? []) {
      if (part.type === "tool" && calledToolStates.has(part.state?.status)) tools++
    }
  }
  const error = failureFromMessages(messages)
  return error ? { steps, tools, error } : { steps, tools }
}
