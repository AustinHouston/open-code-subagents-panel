import { avatarKey } from "./avatars"
import { isMeaningfulChange } from "./rows"

/**
 * Persisted change state for one row, keyed like avatars (`seenKey(serverID, sessionID)`).
 * - `signature`: the last observed `changeSignature` of the row.
 * - `unseen`: a meaningful change happened since the user last acknowledged the row.
 * - `at`: when the entry was last written (ms), used for pruning.
 */
export interface SeenEntry {
  key: string
  signature: string
  unseen: boolean
  at: number
}

export interface SeenObservation {
  key: string
  signature: string
}

/** Same key shape as avatars: server ID and session ID. */
export const seenKey = (serverID: string, sessionID: string): string => avatarKey(serverID, sessionID)

/** Entries older than this are pruned unless their row is present. */
export const seenMaxAgeMs = 30 * 24 * 60 * 60 * 1000
/** At most this many entries are kept (present rows always survive). */
export const seenMaxEntries = 500

/**
 * Record the current signatures of the visible rows. A new key is a baseline (not unseen). A changed signature
 * becomes unseen when `isMeaningfulChange(previous, next)`, and stays unseen until acknowledged. `changed` tells
 * whether anything was written, so the caller can skip a store write.
 */
export function observeSeen(
  entries: readonly SeenEntry[],
  rows: readonly SeenObservation[],
  now: number,
): { entries: SeenEntry[]; changed: boolean } {
  const next = entries.map((entry) => ({ ...entry }))
  const index = new Map(next.map((entry, position) => [entry.key, position]))
  let changed = false
  for (const row of rows) {
    const position = index.get(row.key)
    if (position === undefined) {
      index.set(row.key, next.length)
      next.push({ key: row.key, signature: row.signature, unseen: false, at: now })
      changed = true
      continue
    }
    const entry = next[position]!
    if (entry.signature === row.signature) continue
    next[position] = {
      key: entry.key,
      signature: row.signature,
      unseen: entry.unseen || isMeaningfulChange(entry.signature, row.signature),
      at: now,
    }
    changed = true
  }
  return { entries: next, changed }
}

/** Acknowledge one row: store its current signature and clear `unseen`. */
export function acknowledgeSeen(entries: readonly SeenEntry[], key: string, signature: string, now: number): SeenEntry[] {
  return acknowledgeAllSeen(entries, [{ key, signature }], now)
}

/** Acknowledge every given row ("mark all seen"). */
export function acknowledgeAllSeen(entries: readonly SeenEntry[], rows: readonly SeenObservation[], now: number): SeenEntry[] {
  const signatures = new Map(rows.map((row) => [row.key, row.signature]))
  const next = entries.map((entry) =>
    signatures.has(entry.key) ? { key: entry.key, signature: signatures.get(entry.key)!, unseen: false, at: now } : { ...entry },
  )
  const known = new Set(next.map((entry) => entry.key))
  for (const [key, signature] of signatures) {
    if (!known.has(key)) next.push({ key, signature, unseen: false, at: now })
  }
  return next
}

/** Keys currently marked unseen. */
export function unseenKeys(entries: readonly SeenEntry[]): Set<string> {
  return new Set(entries.filter((entry) => entry.unseen).map((entry) => entry.key))
}

/**
 * Drop entries older than `maxAgeMs` and keep at most `maxEntries` (newest first). Keys in `keep` (the rows on
 * screen) always survive. Order of the surviving entries is preserved.
 */
export function pruneSeen(
  entries: readonly SeenEntry[],
  now: number,
  options: { keep?: Iterable<string>; maxAgeMs?: number; maxEntries?: number } = {},
): SeenEntry[] {
  const keep = new Set(options.keep ?? [])
  const maxAge = options.maxAgeMs ?? seenMaxAgeMs
  const maxEntries = options.maxEntries ?? seenMaxEntries
  const fresh = entries.filter((entry) => keep.has(entry.key) || now - entry.at <= maxAge)
  if (fresh.length <= maxEntries) return fresh.map((entry) => ({ ...entry }))
  const kept = fresh.filter((entry) => keep.has(entry.key))
  const room = Math.max(0, maxEntries - kept.length)
  const others = fresh
    .filter((entry) => !keep.has(entry.key))
    .sort((a, b) => b.at - a.at)
    .slice(0, room)
  const survivors = new Set([...kept, ...others])
  return fresh.filter((entry) => survivors.has(entry)).map((entry) => ({ ...entry }))
}
