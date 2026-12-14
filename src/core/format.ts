import type { TokenUsageInfo } from "@opencode/client"

export const emptyTokens = (): TokenUsageInfo => ({ input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } })

/** Headline token count: input + output + reasoning. Cache reads and writes stay in `tokenBreakdown`. */
export function headlineTokens(tokens: TokenUsageInfo | undefined): number {
  if (!tokens) return 0
  return tokens.input + tokens.output + tokens.reasoning
}

/** Every token the session touched, cache reads and writes included. Prefer `headlineTokens` for readouts. */
export function tokenTotal(tokens: TokenUsageInfo | undefined): number {
  if (!tokens) return 0
  return tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
}

export function addTokens(a: TokenUsageInfo, b: TokenUsageInfo): TokenUsageInfo {
  return {
    input: a.input + b.input,
    output: a.output + b.output,
    reasoning: a.reasoning + b.reasoning,
    cache: { read: a.cache.read + b.cache.read, write: a.cache.write + b.cache.write },
  }
}

export function formatTokens(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "0"
  if (value < 1000) {
    const rounded = Math.round(value)
    return rounded < 1000 ? rounded.toString() : "1k"
  }
  if (value < 1_000_000) {
    const digits = value < 10_000 ? 1 : 0
    const formatted = (value / 1000).toFixed(digits).replace(/\.0$/, "")
    return formatted === "1000" ? "1M" : `${formatted}k`
  }
  const digits = value < 10_000_000 ? 2 : 1
  const formatted = (value / 1_000_000).toFixed(digits).replace(/\.?0+$/, "")
  return `${formatted}M`
}

export function formatCost(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "$0.00"
  if (value < 0.01) return `$${value.toFixed(4)}`
  if (value < 1) return `$${value.toFixed(3)}`
  return `$${value.toFixed(2)}`
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return "0s"
  const seconds = Math.max(0, Math.floor(ms / 1000))
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

export function tokenBreakdown(tokens: TokenUsageInfo): Array<{ label: string; value: number }> {
  return [
    { label: "input", value: tokens.input },
    { label: "output", value: tokens.output },
    { label: "reasoning", value: tokens.reasoning },
    { label: "cache read", value: tokens.cache.read },
    { label: "cache write", value: tokens.cache.write },
  ]
}

/** Collapse text to its first non-empty line, trimmed and capped at `max` characters (with an ellipsis). */
export function firstLine(text: string | undefined, max = 140): string | undefined {
  if (!text) return undefined
  const line = text
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find((part) => part.length > 0)
  if (!line) return undefined
  const compact = line.replace(/\s+/g, " ")
  return compact.length > max ? `${compact.slice(0, Math.max(1, max - 1)).trimEnd()}…` : compact
}
