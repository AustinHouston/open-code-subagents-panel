import { formatDuration } from "../core/format"

const planTools = new Set(["subagent_plan", "todowrite", "todoread"])

const toolVerbs: Record<string, string> = {
  read: "Reading files",
  grep: "Searching the code",
  glob: "Searching the code",
  list: "Searching the code",
  ls: "Searching the code",
  codesearch: "Searching the code",
  edit: "Editing files",
  multiedit: "Editing files",
  write: "Editing files",
  patch: "Editing files",
  apply_patch: "Editing files",
  bash: "Running a command",
  webfetch: "Reading a web page",
  websearch: "Searching the web",
  task: "Delegating",
  subagent: "Delegating",
  question: "Asking a question",
  skill: "Loading a skill",
  lsp: "Checking the code",
}

/**
 * The current tool as a verb phrase ("Searching the code"). Plan bookkeeping tools return undefined: the plan
 * already shows that work.
 */
export function toolActivity(name: string | undefined): string | undefined {
  const tool = name?.trim()
  if (!tool || planTools.has(tool)) return undefined
  return toolVerbs[tool] ?? `Using ${tool}`
}

/** How long ago a moment was, for finished rows ("now", "45s ago", "3m ago", "2h ago", "4d ago"). */
export function formatAgo(at: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - at) / 1000))
  if (seconds < 10) return "now"
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** Elapsed or total run time between two moments. */
export const runTime = (start: number, end: number) => formatDuration(end - start)
