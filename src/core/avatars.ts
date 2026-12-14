import { raccoons } from "../assets/raccoons"

export interface AvatarEntry {
  key: string
  avatar: string
}

export function avatarKey(serverID: string, sessionID: string): string {
  return `${serverID}\n${sessionID}`
}

export function hashString(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Whether an avatar id is in the current roster. Ids from an older roster are treated as unassigned. */
export function isKnownAvatar(id: string): boolean {
  return raccoons.some((raccoon) => raccoon.id === id)
}

export function fallbackAvatar(key: string): string {
  return raccoons[hashString(key) % raccoons.length]!.id
}

/** What a row says about its work: the agent name and the delegated goal. Used to pick a fitting raccoon. */
export interface AvatarHint {
  agent?: string
  goal?: string
}

interface AffinityRule {
  avatars: readonly string[]
  pattern: RegExp
  /** A generic signal ("general", "build"): it only counts after every specific one. */
  weak?: boolean
}

/**
 * Dev-role affinities, matched at word starts in the agent name and goal. The crew raccoons claim a role; the
 * woodland trades make no claim and are the fallback.
 */
export const affinityRules: readonly AffinityRule[] = [
  { avatars: ["scout", "cartographer"], pattern: /\b(explor|search|find|scout|map|discover|investigat|locat|look)/ },
  { avatars: ["reviewer"], pattern: /\b(review|audit|critiqu|inspect)/ },
  { avatars: ["tester"], pattern: /\b(test|qa\b|verif|e2e)/ },
  { avatars: ["debugger"], pattern: /\b(debug|fix(?!ture)|lint|bug|error|crash|diagnos|broken)/ },
  { avatars: ["planner"], pattern: /\b(plan|design|architect|roadmap|strateg|scope)/ },
  { avatars: ["scribe"], pattern: /\b(docs?\b|document|note|draft|readme|changelog|summar|explain)/ },
  { avatars: ["archivist"], pattern: /\b(archiv|histor|backup|migrat)/ },
  { avatars: ["messenger"], pattern: /\b(messag|notif|e-?mail|slack|announc|send)/ },
  { avatars: ["builder"], pattern: /\b(build|implement|general|code|creat|add|refactor|develop)/, weak: true },
  { avatars: ["scribe"], pattern: /\bwrit/, weak: true },
]

/** Raccoon ids for a text, in the order their keywords first appear. */
function matches(text: string | undefined, weak: boolean): string[] {
  const source = (text ?? "").toLowerCase()
  const found: Array<{ at: number; avatars: readonly string[] }> = []
  for (const rule of affinityRules) {
    if (!!rule.weak !== weak) continue
    const match = rule.pattern.exec(source)
    if (match) found.push({ at: match.index, avatars: rule.avatars })
  }
  return found.sort((a, b) => a.at - b.at).flatMap((entry) => entry.avatars)
}

/**
 * The raccoons that fit a row, best first: specific roles named by the agent ("explore", "code-reviewer"), then
 * specific roles named by the goal, then generic verbs in the goal ("add", "write"), then the generic agent names
 * ("general", "build"). Unique, roster-only.
 */
export function affinityFor(hint: AvatarHint | undefined): string[] {
  if (!hint) return []
  const ordered = [
    ...matches(hint.agent, false),
    ...matches(hint.goal, false),
    ...matches(hint.goal, true),
    ...matches(hint.agent, true),
  ]
  return [...new Set(ordered)].filter(isKnownAvatar)
}

const woodland = () => raccoons.filter((raccoon) => raccoon.group === "woodland").map((raccoon) => raccoon.id)

/**
 * Assign each currently visible key a stable raccoon, avoiding duplicates until the roster is exhausted.
 * - Existing entries with a roster id keep their raccoon (never reshuffled). Entries whose avatar is not in the
 *   current roster (for example from an older cast) are dropped and their keys reassigned.
 * - A new key takes the first free raccoon that fits its `hints` entry (see `affinityFor`), else a free woodland
 *   trade (which makes no dev-role claim), else any free raccoon. `random` picks within the fallback pools.
 * - Once every raccoon is taken, a fitting raccoon is reused if there is one, else any.
 */
export function assignAvatars(
  keys: readonly string[],
  existing: readonly AvatarEntry[],
  random: () => number = Math.random,
  hints: Readonly<Record<string, AvatarHint>> = {},
): { entries: AvatarEntry[]; assignments: Record<string, string> } {
  const entries = existing.filter((entry) => isKnownAvatar(entry.avatar)).map((entry) => ({ ...entry }))
  const assignments = Object.fromEntries(entries.map((entry) => [entry.key, entry.avatar]))
  const used = new Set(entries.map((entry) => entry.avatar))
  const pick = (pool: readonly string[]) => pool[Math.floor(random() * pool.length) % pool.length]!

  for (const key of keys) {
    if (assignments[key]) continue
    const fitting = affinityFor(hints[key])
    const free = (ids: readonly string[]) => ids.filter((id) => !used.has(id))
    const freeWoodland = free(woodland())
    const freeAny = free(raccoons.map((raccoon) => raccoon.id))
    const avatar =
      free(fitting)[0] ??
      (freeWoodland.length > 0 ? pick(freeWoodland) : undefined) ??
      (freeAny.length > 0 ? pick(freeAny) : undefined) ??
      fitting[0] ??
      pick(raccoons.map((raccoon) => raccoon.id))
    assignments[key] = avatar
    entries.push({ key, avatar })
    used.add(avatar)
  }
  return { entries, assignments }
}

export function avatarFor(key: string, entries: readonly AvatarEntry[]): string {
  const stored = entries.find((entry) => entry.key === key)?.avatar
  return stored && isKnownAvatar(stored) ? stored : fallbackAvatar(key)
}