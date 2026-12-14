import { batch, createEffect, createMemo, createSignal, createUniqueId, For, onCleanup, Show, untrack, type JSX } from "solid-js"
import { createStore } from "solid-js/store"
import { createKeyed, usePanel, usePlugin, type MountedSession } from "@opencode/plugin/gui"
import { definition } from "../definition"
import { belongsToTree, discoverChildren, discoverJobs, goalOf, isSubagentJob, jobRecord } from "../core/discovery"
import { firstLine, formatTokens, headlineTokens, tokenBreakdown } from "../core/format"
import { extractDelegatedPrompt, extractPlanFromMessages, planProgress } from "../core/plan"
import { emptyRun, initialMonitorState, lifecycleOf, reduceMonitor, seedPendingInput, seedRunActivity } from "../core/reducer"
import { loadPendingInput } from "../core/pending"
import { activityFromMessages, failureFromMessages } from "../core/activity"
import {
  changeSignature,
  displayAgent,
  failureReason,
  isHideableFinished,
  lifecycleAnnouncement,
  lifecycleDescriptions,
  retryReason,
  rowComparator,
  statusLabel,
} from "../core/rows"
import { acknowledgeAllSeen, acknowledgeSeen, observeSeen, pruneSeen, seenKey, unseenKeys } from "../core/seen"
import type { Lifecycle, MonitorState, PlanSnapshot, SubagentView } from "../core/types"
import { assignAvatars, avatarFor, avatarKey, isKnownAvatar } from "../core/avatars"
import {
  activeLifecycles,
  finishedLifecycles,
  modelName,
  monoFont,
  paletteFor,
  statusCellStyle,
  type Palette,
} from "./theme"
import { formatAgo, runTime, toolActivity } from "./copy"
import { PlanInline, PlanItems, PlanTrack, planCount } from "./progress"
import { moodFor, raccoonSpec, RaccoonTile } from "./raccoon"

const relevantEvents = new Set([
  "session.created",
  "session.deleted",
  "session.execution.started",
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.status",
  "session.retry.scheduled",
  "session.step.started",
  "session.step.ended",
  "session.tool.input.started",
  "session.tool.called",
  "session.tool.progress",
  "session.tool.success",
  "session.tool.failed",
  "permission.asked",
  "permission.replied",
  "form.created",
  "form.replied",
  "form.cancelled",
  "experimental.job.updated",
])

const active = (lifecycle: Lifecycle) => activeLifecycles.has(lifecycle)
const running = (lifecycle: Lifecycle) => lifecycle === "starting" || lifecycle === "running" || lifecycle === "retrying"

/** Exponential ease-out shared by the panel's motion. */
const settle = "cubic-bezier(0.22, 1, 0.36, 1)"

const reduceMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

const isFocusVisible = (element: Element) => {
  try {
    return element.matches(":focus-visible")
  } catch {
    return true
  }
}

/** Board column widths shared by the column header and every row, so the cells line up. */
const columns = { status: 80, time: 50, caret: 14, gap: 6 }
const boardColumns = `minmax(0, 1fr) ${columns.status}px ${columns.time}px ${columns.caret}px`
const tileSize = { full: 48, compact: 24 }
const rowPad = 12

const labelStyle = (palette: Palette): JSX.CSSProperties => ({
  "font-size": "11px",
  "font-weight": 600,
  "letter-spacing": "0.05em",
  "text-transform": "uppercase",
  "white-space": "nowrap",
  color: palette.faint,
})

const ellipsis: JSX.CSSProperties = {
  overflow: "hidden",
  "text-overflow": "ellipsis",
  "white-space": "nowrap",
  "min-width": 0,
}

export function SubagentsPanel(props: { session: MountedSession }) {
  const ctx = usePlugin<typeof definition>()
  const panel = usePanel()
  const palette = () => paletteFor(ctx.appearance.mode())
  const [childIDs, setChildIDs] = createSignal<string[]>([])
  const [state, setState] = createStore<MonitorState>(initialMonitorState())
  const [loading, setLoading] = createSignal(true)
  const [error, setError] = createSignal<string>()
  const [errorDetails, setErrorDetails] = createSignal(false)
  const [expanded, setExpanded] = createSignal<string>()
  const [now, setNow] = createSignal(Date.now())
  const [announcement, setAnnouncement] = createSignal("")
  const [trackingReady, setTrackingReady] = createSignal(false)
  const [hovering, setHovering] = createSignal(false)
  const [focusWithin, setFocusWithin] = createSignal(false)
  const [activeID, setActiveID] = createSignal<string>()
  const rowElements = new Map<string, HTMLDivElement>()
  const disclosures = new Map<string, HTMLElement>()
  const previousLifecycles = new Map<string, Lifecycle>()
  let controller: AbortController | undefined
  let refreshTimer: ReturnType<typeof setTimeout> | undefined
  let trackingTimer: ReturnType<typeof setTimeout> | undefined

  const serverID = () => props.session.server.id

  async function refresh(reset = false) {
    controller?.abort()
    const current = new AbortController()
    controller = current
    if (reset) {
      if (trackingTimer) clearTimeout(trackingTimer)
      setTrackingReady(false)
      previousLifecycles.clear()
    }
    setLoading(true)
    setError(undefined)
    setErrorDetails(false)
    if (reset) {
      setChildIDs([])
      setExpanded(undefined)
      setState(initialMonitorState())
    }
    try {
      const data = props.session.server.data
      const client = props.session.server.client
      const root = data.session.root(props.session.id)
      await data.session.sync(root, { children: true }).catch(() => undefined)
      await data.job.sync(root).catch(() => undefined)
      const [children, listedJobs] = await Promise.all([
        discoverChildren(client, data, root, current.signal),
        discoverJobs(client, root, current.signal).catch(() => []),
      ])
      if (current.signal.aborted) return
      const jobs = [...data.job.list(root).filter(isSubagentJob), ...listedJobs]
      // Together, so a new row's raccoon is chosen with its job's agent and goal already known.
      batch(() => {
        setChildIDs(children.map((child) => child.id))
        setState("jobs", jobRecord(jobs))
      })
      const hydrate = children.map((child) => child.id)
      const [pending] = await Promise.all([
        loadPendingInput(data, hydrate, current.signal),
        Promise.all(hydrate.map((id) => data.session.message.sync(id).catch(() => undefined))),
      ])
      if (current.signal.aborted) return
      let seeded = seedPendingInput(state, pending)
      const plans = { ...seeded.plans }
      for (const id of hydrate) {
        const messages = data.session.message.list(id) ?? []
        seeded = seedRunActivity(seeded, id, activityFromMessages(messages))
        const plan = extractPlanFromMessages(messages)
        if (plan) plans[id] = plan
        else delete plans[id]
      }
      setState({ ...seeded, plans })
    } catch (cause) {
      if (!current.signal.aborted) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      if (!current.signal.aborted) {
        setLoading(false)
        if (!trackingReady()) {
          if (trackingTimer) clearTimeout(trackingTimer)
          trackingTimer = setTimeout(() => {
            trackingTimer = undefined
            setTrackingReady(true)
          }, 0)
        }
      }
    }
  }

  function scheduleRefresh() {
    if (refreshTimer) clearTimeout(refreshTimer)
    refreshTimer = setTimeout(() => {
      refreshTimer = undefined
      void refresh()
    }, 150)
  }

  createKeyed(
    () => [props.session.key, props.session.server.data] as const,
    ([, data]) => {
      void refresh(true)
      const stop = data.listen(({ details }) => {
        if (!relevantEvents.has(details.type)) return
        const root = data.session.root(props.session.id)
        const known = new Set([root, ...childIDs()])
        if (details.type === "session.created") {
          const parent = details.data.parentID
          if (parent === root || (parent !== undefined && known.has(parent))) scheduleRefresh()
          return
        }
        if (details.type === "experimental.job.updated") {
          const info = details.data.info
          if (info.kind !== "subagent" || !belongsToTree(info, root, known)) return
          setState(reduceMonitor(state, details))
          if (!known.has(info.childSessionID)) scheduleRefresh()
          return
        }
        if (!("sessionID" in details.data) || !known.has(details.data.sessionID)) return
        setState(reduceMonitor(state, details))
        if (details.type === "session.deleted") {
          const id = details.data.sessionID
          setChildIDs((ids) => ids.filter((child) => child !== id))
        }
      })
      onCleanup(() => {
        stop()
        controller?.abort()
        if (refreshTimer) clearTimeout(refreshTimer)
        if (trackingTimer) clearTimeout(trackingTimer)
      })
    },
    { equals: (a, b) => a[0] === b[0] && a[1] === b[1] },
  )

  const clock = setInterval(() => {
    if (panel.visible()) setNow(Date.now())
  }, 1000)
  onCleanup(() => clearInterval(clock))

  const rows = createMemo<SubagentView[]>(() => {
    const data = props.session.server.data
    const root = data.session.root(props.session.id)
    const entries = ctx.stores.avatars.value.entries
    return childIDs().flatMap((id) => {
      const session = data.session.get(id)
      if (!session) return []
      const job = state.jobs[id]
      const run = state.runs[id] ?? emptyRun()
      const lifecycle = lifecycleOf({
        running: data.session.status(id) === "running",
        job,
        run,
        outcome: session.outcome,
      })
      const plan = state.plans[id]
      const startedAt = run.startedAt ?? job?.time.started ?? session.time.busy ?? session.time.created
      const endedAt = active(lifecycle) ? undefined : (run.endedAt ?? job?.time.completed ?? session.time.idle)
      return [
        {
          id,
          parentID: session.parentID ?? root,
          rootID: root,
          title: session.title ?? job?.description ?? "Subagent",
          goal: goalOf(session, job),
          agent: job?.agent ?? session.agent ?? "agent",
          session,
          job,
          run,
          lifecycle,
          plan,
          progress: planProgress(plan),
          avatar: avatarFor(avatarKey(serverID(), id), entries),
          tokens: session.tokens,
          cost: session.cost,
          startedAt,
          endedAt,
        },
      ]
    })
  })

  const rowByID = createMemo(() => new Map(rows().map((row) => [row.id, row])))
  const unseen = createMemo(() => unseenKeys(ctx.stores.seen.value.entries))
  const isUnseen = (id: string) => unseen().has(seenKey(serverID(), id))
  const nameOf = (row: SubagentView) => raccoonSpec(row.avatar).job

  // Schedule order: lifecycle group, then start time. While the pointer or focus is on the board the order holds
  // still, so a row never moves out from under the user; new rows join at the end until it is released.
  const frozen = () => hovering() || focusWithin()
  let heldOrder: string[] = []
  const orderedIDs = createMemo<string[]>(() => {
    const list = rows()
    const sorted = [...list].sort(rowComparator(isUnseen)).map((row) => row.id)
    if (!frozen() || heldOrder.length === 0) {
      heldOrder = sorted
      return sorted
    }
    const present = new Set(sorted)
    const kept = heldOrder.filter((id) => present.has(id))
    const keptSet = new Set(kept)
    heldOrder = [...kept, ...sorted.filter((id) => !keptSet.has(id))]
    return heldOrder
  })

  const compact = () => ctx.stores.prefs.value.compact
  const showFinished = () => ctx.stores.prefs.value.showCompleted
  const boardIDs = createMemo(() => orderedIDs().filter((id) => !isHideableFinished(rowByID().get(id)!.lifecycle)))
  const finishedIDs = createMemo(() => orderedIDs().filter((id) => isHideableFinished(rowByID().get(id)!.lifecycle)))
  const visibleIDs = createMemo(() => (showFinished() ? [...boardIDs(), ...finishedIDs()] : boardIDs()))
  const tabStop = () => {
    const ids = visibleIDs()
    const chosen = activeID()
    return chosen && ids.includes(chosen) ? chosen : ids[0]
  }

  const counts = createMemo(() => {
    const result = { needsYou: 0, running: 0, failed: 0, waiting: 0, unseen: 0, tokens: 0 }
    for (const row of rows()) {
      if (row.lifecycle === "needsInput") result.needsYou++
      else if (running(row.lifecycle)) result.running++
      else if (row.lifecycle === "failed") result.failed++
      else if (row.lifecycle === "idle") result.waiting++
      if (isUnseen(row.id)) result.unseen++
      result.tokens += headlineTokens(row.tokens)
    }
    return result
  })

  // Persisted change tracking: only lifecycle transitions, the goal and the completed count make a row "new".
  createEffect(() => {
    if (!trackingReady()) return
    const id = serverID()
    const observed = rows().map((row) => ({ key: seenKey(id, row.id), signature: changeSignature(row) }))
    const stored = untrack(() => ctx.stores.seen.value.entries)
    const at = Date.now()
    let { entries, changed } = observeSeen(stored, observed, at)
    const open = untrack(expanded)
    const openRow = open ? observed.find((row) => row.key === seenKey(id, open)) : undefined
    if (openRow && entries.some((entry) => entry.key === openRow.key && entry.unseen)) {
      entries = acknowledgeSeen(entries, openRow.key, openRow.signature, at)
      changed = true
    }
    if (!changed) return
    ctx.stores.seen.set({ entries: pruneSeen(entries, at, { keep: observed.map((row) => row.key) }) })
  })

  // Announce lifecycle transitions only: needs input, failed, done, cancelled. First sight is silent.
  createEffect(() => {
    if (!trackingReady()) return
    const messages: string[] = []
    for (const row of rows()) {
      const previous = previousLifecycles.get(row.id)
      previousLifecycles.set(row.id, row.lifecycle)
      const text = lifecycleAnnouncement(
        previous,
        { agent: `${nameOf(row)} · ${displayAgent(row.agent)}`, goal: row.goal, lifecycle: row.lifecycle, run: row.run },
        failureReason(row.run),
      )
      if (text) messages.push(text)
    }
    if (messages.length > 0) setAnnouncement(messages.join(". "))
  })

  // Rerank in place: rows keep their identity while the board reorders.
  let previousRects = new Map<string, DOMRect>()
  let previousOrder = ""
  createEffect(() => {
    const list = visibleIDs()
    const order = list.join("|")
    void expanded()
    void compact()
    const rects = new Map<string, DOMRect>()
    for (const id of list) {
      const element = rowElements.get(id)
      if (element) rects.set(id, element.getBoundingClientRect())
    }
    if (order !== previousOrder && previousOrder !== "" && !reduceMotion()) {
      for (const id of list) {
        const element = rowElements.get(id)
        const before = previousRects.get(id)
        const after = rects.get(id)
        if (!element?.animate || !before || !after) continue
        const delta = before.top - after.top
        if (Math.abs(delta) < 1) continue
        element.animate([{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }], {
          duration: 220,
          easing: settle,
        })
      }
    }
    previousOrder = order
    previousRects = rects
  })

  createEffect(() => {
    const keys = rows().map((row) => avatarKey(serverID(), row.id))
    const current = untrack(() => ctx.stores.avatars.value.entries)
    const assigned = (key: string) => current.some((entry) => entry.key === key && isKnownAvatar(entry.avatar))
    if (keys.every(assigned)) return
    // A new row gets a raccoon whose job fits its agent and goal; assigned rows keep theirs.
    const hints = Object.fromEntries(
      rows().map((row) => [avatarKey(serverID(), row.id), { agent: row.agent, goal: row.goal }]),
    )
    ctx.stores.avatars.set({ entries: assignAvatars(keys, current, Math.random, hints).entries })
  })

  createEffect(() => {
    const id = expanded()
    if (!id) return
    void props.session.server.data.session.message.sync(id).catch(() => undefined)
  })

  const expandedRow = createMemo(() => {
    const id = expanded()
    return id ? rowByID().get(id) : undefined
  })
  const expandedMessages = createMemo(() => {
    const id = expanded()
    return id ? (props.session.server.data.session.message.list(id) ?? []) : []
  })
  const expandedPlan = createMemo<PlanSnapshot | undefined>(() => {
    const row = expandedRow()
    if (!row) return undefined
    return row.plan ?? extractPlanFromMessages(expandedMessages())
  })
  const expandedPrompt = createMemo(() => extractDelegatedPrompt(expandedMessages()))
  const expandedError = createMemo(() => {
    const row = expandedRow()
    if (!row || row.lifecycle !== "failed") return undefined
    return row.run.error?.trim() || failureFromMessages(expandedMessages())?.trim() || undefined
  })

  function acknowledge(id: string) {
    const row = rowByID().get(id)
    if (!row || !isUnseen(id)) return
    const entries = ctx.stores.seen.value.entries
    ctx.stores.seen.set({
      entries: acknowledgeSeen(entries, seenKey(serverID(), id), changeSignature(row), Date.now()),
    })
  }

  function toggleRow(id: string) {
    const opening = expanded() !== id
    setExpanded(opening ? id : undefined)
    setActiveID(id)
    if (opening) acknowledge(id)
  }

  function openRow(id: string) {
    acknowledge(id)
    ctx.tabs.open({ server: serverID(), id }, { focus: true })
  }

  function markAllSeen() {
    const id = serverID()
    const observed = rows().map((row) => ({ key: seenKey(id, row.id), signature: changeSignature(row) }))
    ctx.stores.seen.set({ entries: acknowledgeAllSeen(ctx.stores.seen.value.entries, observed, Date.now()) })
  }

  function focusRow(id: string | undefined) {
    if (!id) return
    setActiveID(id)
    disclosures.get(id)?.focus()
  }

  function navigate(from: string, key: string) {
    const ids = visibleIDs()
    const index = ids.indexOf(from)
    if (key === "Home") return focusRow(ids[0])
    if (key === "End") return focusRow(ids[ids.length - 1])
    const next = ids[index + (key === "ArrowDown" ? 1 : -1)]
    if (next) focusRow(next)
  }

  function collapse(id: string) {
    if (expanded() !== id) return
    setExpanded(undefined)
    focusRow(id)
  }

  const renderRow = (id: string) => (
    <Show when={rowByID().get(id)}>
      {(row) => (
        <SubagentRow
          row={row()}
          name={nameOf(row())}
          palette={palette()}
          now={now()}
          compact={compact()}
          expanded={expanded() === id}
          unseen={isUnseen(id)}
          tabbable={tabStop() === id}
          prompt={expanded() === id ? expandedPrompt() : undefined}
          plan={expanded() === id ? expandedPlan() : undefined}
          error={expanded() === id ? expandedError() : undefined}
          register={(element) => rowElements.set(id, element)}
          registerDisclosure={(element) => disclosures.set(id, element)}
          onToggle={() => toggleRow(id)}
          onOpen={() => openRow(id)}
          onNavigate={(key) => navigate(id, key)}
          onCollapse={() => collapse(id)}
          onFocus={() => setActiveID(id)}
        />
      )}
    </Show>
  )

  const summary = () => {
    const c = counts()
    const parts: Array<{ text: string; tone: "alert" | "normal" | "new" }> = []
    if (c.needsYou) parts.push({ text: ctx.t("panel.summary.needsYou", { count: c.needsYou }), tone: "alert" })
    if (c.running) parts.push({ text: ctx.t("panel.summary.running", { count: c.running }), tone: "normal" })
    if (c.failed) parts.push({ text: ctx.t("panel.summary.failed", { count: c.failed }), tone: "normal" })
    if (c.waiting) parts.push({ text: ctx.t("panel.summary.waiting", { count: c.waiting }), tone: "normal" })
    if (parts.length === 0) parts.push({ text: ctx.t("panel.summary.idle"), tone: "normal" })
    if (c.unseen) parts.push({ text: ctx.t("panel.summary.new", { count: c.unseen }), tone: "new" })
    return parts
  }

  return (
    <div
      style={{
        height: "100%",
        "overflow-y": "auto",
        display: "flex",
        "flex-direction": "column",
        background: palette().bg,
        color: palette().text,
        "color-scheme": ctx.appearance.mode(),
        "font-family": "inherit",
        "font-size": "12px",
        "line-height": "16px",
      }}
    >
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: "absolute",
          width: "1px",
          height: "1px",
          padding: 0,
          margin: "-1px",
          overflow: "hidden",
          clip: "rect(0, 0, 0, 0)",
          "white-space": "nowrap",
          border: 0,
        }}
      >
        {announcement()}
      </div>

      <div
        style={{
          padding: `12px ${panel.reserve() ? 40 : 12}px 10px 12px`,
          display: "flex",
          "flex-direction": "column",
          gap: "4px",
        }}
      >
        <div style={{ display: "flex", "align-items": "center", gap: "4px", "min-height": "24px" }}>
          <span style={{ flex: 1, "font-size": "14px", "line-height": "20px", "font-weight": 650 }}>
            {ctx.t("panel.title")}
          </span>
          <Show when={counts().unseen > 0}>
            <ctx.ui.Button variant="ghost-muted" size="small" onClick={markAllSeen}>
              {ctx.t("panel.markAllSeen")}
            </ctx.ui.Button>
          </Show>
          <Show when={rows().length > 0}>
            <ctx.ui.Tooltip value={ctx.t("panel.compact")} placement="bottom">
              <ctx.ui.IconButton
                icon="collapse"
                label={ctx.t("panel.compact")}
                variant="ghost-muted"
                size="small"
                pressed={compact()}
                onClick={() =>
                  ctx.stores.prefs.update((draft) => {
                    draft.compact = !draft.compact
                  })
                }
              />
            </ctx.ui.Tooltip>
          </Show>
          <ctx.ui.Tooltip value={ctx.t("panel.refresh")} placement="bottom">
            <ctx.ui.IconButton
              icon="outline-rotate-clockwise"
              label={ctx.t("panel.refresh")}
              variant="ghost-muted"
              size="small"
              busy={loading()}
              onClick={() => void refresh()}
            />
          </ctx.ui.Tooltip>
        </div>
        <Show when={rows().length > 0}>
          <div
            style={{
              display: "flex",
              "align-items": "center",
              "flex-wrap": "wrap",
              "column-gap": "6px",
              "row-gap": "2px",
              color: palette().muted,
            }}
          >
            <For each={summary()}>
              {(part, index) => (
                <>
                  <Show when={index() > 0}>
                    <span aria-hidden="true" style={{ color: palette().faint }}>
                      ·
                    </span>
                  </Show>
                  <Show
                    when={part.tone === "new"}
                    fallback={
                      <span
                        style={{
                          color: part.tone === "alert" ? palette().alertText : palette().muted,
                          "font-weight": part.tone === "alert" ? 650 : 400,
                          "white-space": "nowrap",
                        }}
                      >
                        {part.text}
                      </span>
                    }
                  >
                    <ctx.ui.Tooltip value={ctx.t("panel.newNote")} placement="bottom">
                      <span
                        title={ctx.t("panel.newNote")}
                        style={{ display: "inline-flex", "align-items": "center", gap: "5px", "white-space": "nowrap" }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: "6px",
                            height: "6px",
                            "border-radius": "999px",
                            background: palette().text,
                          }}
                        />
                        {part.text}
                      </span>
                    </ctx.ui.Tooltip>
                  </Show>
                </>
              )}
            </For>
            <span
              title={ctx.t("panel.tokensNote")}
              style={{
                "margin-left": "auto",
                "font-family": monoFont,
                "font-size": "11px",
                "font-variant-numeric": "tabular-nums",
                color: palette().faint,
                "white-space": "nowrap",
              }}
            >
              {ctx.t("panel.tokens", { count: formatTokens(counts().tokens) })}
            </span>
          </div>
        </Show>
      </div>

      <Show when={error()}>
        {(message) => (
          <div
            role="alert"
            style={{
              margin: "0 12px 12px",
              border: `1px solid ${palette().danger}`,
              background: palette().surface,
              "border-radius": "4px",
              padding: "10px 12px",
              display: "flex",
              "flex-direction": "column",
              gap: "6px",
            }}
          >
            <span style={{ "font-weight": 650 }}>{ctx.t("panel.errorTitle")}</span>
            <span style={{ color: palette().muted }}>{ctx.t("panel.errorBody")}</span>
            <div style={{ display: "flex", gap: "4px", "margin-top": "2px" }}>
              <ctx.ui.Button variant="neutral" size="small" onClick={() => void refresh()}>
                {ctx.t("panel.retry")}
              </ctx.ui.Button>
              <ctx.ui.Button variant="ghost-muted" size="small" onClick={() => setErrorDetails((open) => !open)}>
                {errorDetails() ? ctx.t("panel.hideDetails") : ctx.t("panel.showDetails")}
              </ctx.ui.Button>
            </div>
            <Show when={errorDetails()}>
              <div
                style={{
                  "font-family": monoFont,
                  "font-size": "11px",
                  color: palette().muted,
                  "white-space": "pre-wrap",
                  "overflow-wrap": "anywhere",
                }}
              >
                {message()}
              </div>
            </Show>
          </div>
        )}
      </Show>

      <Show
        when={rows().length > 0}
        fallback={
          <Show
            when={!loading()}
            fallback={<div style={{ color: palette().muted, padding: "4px 12px" }}>{ctx.t("panel.loading")}</div>}
          >
            <Show when={!error()}>
              <EmptyState palette={palette()} />
            </Show>
          </Show>
        }
      >
        <div
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
          onFocusIn={() => setFocusWithin(true)}
          onFocusOut={(event) => {
            const next = event.relatedTarget as Node | null
            if (!next || !event.currentTarget.contains(next)) setFocusWithin(false)
          }}
          style={{
            background: palette().surface,
            "border-top": `1px solid ${palette().border}`,
            "border-bottom": `1px solid ${palette().border}`,
          }}
        >
          <ColumnHeader palette={palette()} compact={compact()} />
          <Show when={boardIDs().length === 0}>
            <div
              style={{
                padding: `10px ${rowPad}px`,
                color: palette().muted,
                "border-bottom": `1px solid ${palette().border}`,
              }}
            >
              {ctx.t("panel.allFinished")}
            </div>
          </Show>
          <div role="list" aria-label={ctx.t("panel.title")}>
            <For each={boardIDs()}>{renderRow}</For>
          </div>
          <Show when={finishedIDs().length > 0}>
            <div
              style={{
                padding: `4px ${rowPad - 6}px`,
                "border-bottom": showFinished() ? `1px solid ${palette().border}` : "none",
                background: palette().surface,
              }}
            >
              <ctx.ui.Tooltip
                value={showFinished() ? ctx.t("panel.finishedHide") : ctx.t("panel.finishedShow")}
                placement="top"
              >
                <ctx.ui.Button
                  variant="ghost-muted"
                  size="small"
                  icon={showFinished() ? "chevron-down" : "chevron-right"}
                  onClick={() =>
                    ctx.stores.prefs.update((draft) => {
                      draft.showCompleted = !draft.showCompleted
                    })
                  }
                >
                  {ctx.t("panel.finished", { count: finishedIDs().length })}
                </ctx.ui.Button>
              </ctx.ui.Tooltip>
            </div>
            <Show when={showFinished()}>
              <div role="list" aria-label={ctx.t("panel.finished", { count: finishedIDs().length })}>
                <For each={finishedIDs()}>{renderRow}</For>
              </div>
            </Show>
          </Show>
        </div>
      </Show>
    </div>
  )
}

function ColumnHeader(props: { palette: Palette; compact: boolean }) {
  const ctx = usePlugin<typeof definition>()
  const cell: JSX.CSSProperties = {
    "font-family": monoFont,
    "font-size": "11px",
    "line-height": "14px",
    "letter-spacing": "0.06em",
    "text-transform": "uppercase",
    color: props.palette.faint,
    "white-space": "nowrap",
  }
  return (
    <div
      aria-hidden="true"
      style={{
        display: "grid",
        "grid-template-columns": boardColumns,
        "column-gap": `${columns.gap}px`,
        padding: `6px ${rowPad}px`,
        "border-bottom": `1px solid ${props.palette.border}`,
      }}
    >
      <span style={cell}>{ctx.t("panel.column.crew")}</span>
      <span style={{ ...cell, "text-align": "center" }}>{ctx.t("panel.column.status")}</span>
      <span style={{ ...cell, "text-align": "right" }}>{ctx.t("panel.column.time")}</span>
      <span />
    </div>
  )
}

function EmptyState(props: { palette: Palette }) {
  const ctx = usePlugin<typeof definition>()
  return (
    <div
      style={{
        margin: "4px 12px",
        padding: "14px 12px",
        display: "flex",
        gap: "12px",
        "align-items": "flex-start",
        background: props.palette.surface,
        border: `1px solid ${props.palette.border}`,
        "border-radius": "4px",
      }}
    >
      <RaccoonTile id="" mood="sleepy" size={tileSize.full} palette={props.palette} surface={props.palette.surface} />
      <div style={{ display: "flex", "flex-direction": "column", gap: "4px", "min-width": 0, "padding-top": "4px" }}>
        <span style={{ "font-weight": 650 }}>{ctx.t("panel.emptyTitle")}</span>
        <span style={{ color: props.palette.muted, "line-height": "18px" }}>{ctx.t("panel.emptyBody")}</span>
      </div>
    </div>
  )
}

function StatusCell(props: { row: SubagentView; palette: Palette; surface: string }) {
  const ctx = usePlugin<typeof definition>()
  const look = () => statusCellStyle(props.row.lifecycle, props.palette, props.surface)
  const text = () =>
    props.row.lifecycle === "retrying" && props.row.run.retryAttempt
      ? statusLabel("retrying", props.row.run)
      : ctx.t(`status.${props.row.lifecycle}`)
  return (
    <span
      title={`${statusLabel(props.row.lifecycle, props.row.run)}: ${lifecycleDescriptions[props.row.lifecycle]}`}
      style={{
        "box-sizing": "border-box",
        display: "block",
        width: `${columns.status}px`,
        height: "20px",
        "line-height": "18px",
        "text-align": "center",
        "font-family": monoFont,
        "font-size": "11px",
        "font-weight": 600,
        "letter-spacing": "0.04em",
        "text-transform": "uppercase",
        "white-space": "nowrap",
        overflow: "hidden",
        "border-radius": "2px",
        color: look().color,
        background: look().background,
        border: `1px solid ${look().border}`,
      }}
    >
      {text()}
    </span>
  )
}

function SubagentRow(props: {
  row: SubagentView
  name: string
  palette: Palette
  now: number
  compact: boolean
  expanded: boolean
  unseen: boolean
  tabbable: boolean
  prompt?: string
  plan?: PlanSnapshot
  error?: string
  register: (element: HTMLDivElement) => void
  registerDisclosure: (element: HTMLElement) => void
  onToggle: () => void
  onOpen: () => void
  onNavigate: (key: string) => void
  onCollapse: () => void
  onFocus: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const detailsID = `subagent-${createUniqueId()}`
  const [hovered, setHovered] = createSignal(false)
  const [focusRing, setFocusRing] = createSignal(false)
  const surface = () => (props.expanded ? props.palette.surfaceAlt : hovered() ? props.palette.hover : props.palette.surface)
  const finished = () => finishedLifecycles.has(props.row.lifecycle)
  const started = () => props.row.startedAt ?? props.row.session.time.created
  const duration = () => runTime(started(), props.row.endedAt ?? props.now)
  const timeCell = () =>
    finished() && props.row.endedAt !== undefined ? formatAgo(props.row.endedAt, props.now) : duration()
  const agent = () => displayAgent(props.row.agent)
  const tile = () => (props.compact ? tileSize.compact : tileSize.full)
  const needsYou = () => props.row.lifecycle === "needsInput"
  // Expanded rows say everything in their details, so the one-line activity summary steps aside (no duplicate plan).
  const showActivity = () =>
    !props.expanded && (!props.compact || needsYou() || props.row.lifecycle === "failed")
  const label = () =>
    [
      `${props.name} · ${agent()}`,
      props.row.goal,
      statusLabel(props.row.lifecycle, props.row.run),
      props.unseen ? ctx.t("panel.new") : undefined,
    ]
      .filter(Boolean)
      .join(", ")

  return (
    <div
      role="listitem"
      ref={props.register}
      data-row-id={props.row.id}
      data-lifecycle={props.row.lifecycle}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onClick={(event) => {
        const target = event.target as Element
        if (target.closest("button, a, input, [data-row-details]")) return
        props.onToggle()
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !props.expanded) return
        event.preventDefault()
        props.onCollapse()
      }}
      style={{
        position: "relative",
        background: surface(),
        "border-bottom": `1px solid ${props.palette.border}`,
        outline: focusRing() ? `2px solid ${props.palette.focus}` : "none",
        "outline-offset": "-2px",
        cursor: "pointer",
        transition: reduceMotion() ? "none" : `background-color 120ms ${settle}`,
      }}
    >
      <div
        style={{
          display: "grid",
          "grid-template-columns": `${tile()}px minmax(0, 1fr)`,
          "column-gap": props.compact ? "8px" : "10px",
          "align-items": "start",
          padding: props.compact ? `4px ${rowPad}px` : `10px ${rowPad}px`,
        }}
      >
        <div style={{ "grid-row": props.compact ? "1" : "1 / span 2", "align-self": props.compact ? "center" : "start" }}>
          <RaccoonTile
            id={props.row.avatar}
            mood={moodFor(props.row.lifecycle)}
            size={tile()}
            palette={props.palette}
            surface={surface()}
            rested={props.row.lifecycle === "succeeded" || props.row.lifecycle === "interrupted"}
            unseen={props.unseen}
          />
        </div>

        <div
          ref={props.registerDisclosure}
          role="button"
          tabIndex={props.tabbable ? 0 : -1}
          aria-expanded={props.expanded}
          aria-controls={detailsID}
          aria-label={label()}
          data-row-disclosure=""
          onFocus={(event) => {
            props.onFocus()
            setFocusRing(isFocusVisible(event.currentTarget))
          }}
          onBlur={() => setFocusRing(false)}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              props.onOpen()
              return
            }
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault()
              props.onToggle()
              return
            }
            if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Home" || event.key === "End") {
              event.preventDefault()
              props.onNavigate(event.key)
            }
          }}
          style={{ "min-width": 0, outline: "none" }}
        >
          <div
            style={{
              display: "grid",
              "grid-template-columns": boardColumns,
              "column-gap": `${columns.gap}px`,
              "align-items": "center",
              "min-height": "20px",
            }}
          >
            <span style={{ display: "flex", "align-items": "baseline", gap: "4px", "min-width": 0 }}>
              <span style={{ "font-weight": 650, "white-space": "nowrap", "flex-shrink": 0 }}>{props.name}</span>
              <span style={{ ...ellipsis, color: props.palette.muted }} title={props.row.agent}>
                · {agent()}
              </span>
            </span>
            <StatusCell row={props.row} palette={props.palette} surface={surface()} />
            <span
              style={{
                "font-family": monoFont,
                "font-size": "11px",
                "font-variant-numeric": "tabular-nums",
                "text-align": "right",
                "white-space": "nowrap",
                color: finished() ? props.palette.faint : props.palette.muted,
              }}
            >
              {timeCell()}
            </span>
            <span
              aria-hidden="true"
              style={{
                display: "grid",
                "place-items": "center",
                width: `${columns.caret}px`,
                height: `${columns.caret}px`,
                color: props.expanded || hovered() ? props.palette.text : props.palette.faint,
              }}
            >
              <ctx.ui.Icon name={props.expanded ? "chevron-down" : "chevron-right"} size="small" />
            </span>
          </div>
          <div
            style={
              props.expanded
                ? { "margin-top": "4px", "white-space": "pre-wrap", "overflow-wrap": "anywhere", "line-height": "18px" }
                : { ...ellipsis, "margin-top": props.compact ? "0" : "2px" }
            }
            title={props.expanded ? undefined : props.row.goal}
          >
            {props.row.goal}
          </div>
        </div>

        <Show when={showActivity()}>
          <div
            style={{
              "grid-column": "2",
              display: "flex",
              "align-items": "center",
              gap: "8px",
              "min-height": "24px",
              "margin-top": props.compact ? "2px" : "4px",
              "min-width": 0,
            }}
          >
            <div
              style={{
                flex: 1,
                "min-width": 0,
                display: "flex",
                "align-items": "center",
                "font-size": "11px",
                color: props.palette.muted,
              }}
            >
              <ActivityLine row={props.row} palette={props.palette} now={props.now} />
            </div>
            <Show
              when={needsYou()}
              fallback={
                <ctx.ui.Tooltip value={ctx.t("panel.open")} placement="left">
                  <ctx.ui.IconButton
                    icon="arrow-up-right"
                    label={ctx.t("panel.openRow", { name: props.name })}
                    variant="ghost-muted"
                    size="small"
                    onClick={props.onOpen}
                  />
                </ctx.ui.Tooltip>
              }
            >
              <ctx.ui.Button variant="neutral" size="small" icon="arrow-up-right" onClick={props.onOpen}>
                {ctx.t("panel.openShort")}
              </ctx.ui.Button>
            </Show>
          </div>
        </Show>
      </div>

      <Show when={props.expanded}>
        <RowDetails
          id={detailsID}
          row={props.row}
          palette={props.palette}
          now={props.now}
          indent={rowPad + tile() + (props.compact ? 8 : 10)}
          prompt={props.prompt}
          plan={props.plan}
          error={props.error}
          onOpen={props.onOpen}
        />
      </Show>
    </div>
  )
}

/** The single activity line of a collapsed row: the one thing worth knowing about it right now. */
function ActivityLine(props: { row: SubagentView; palette: Palette; now: number }) {
  const ctx = usePlugin<typeof definition>()
  const strong = (text: string) => (
    <span style={{ color: props.palette.text, "font-weight": 600, "white-space": "nowrap", "flex-shrink": 0 }}>{text}</span>
  )
  const plain = (text: string, title?: string) => (
    <span style={ellipsis} title={title ?? text}>
      {text}
    </span>
  )
  const duration = () => runTime(props.row.startedAt ?? props.row.session.time.created, props.row.endedAt ?? props.now)
  const tool = () => toolActivity(props.row.run.currentTool)
  return (
    <>
      {(() => {
        const row = props.row
        switch (row.lifecycle) {
          case "needsInput":
            return strong(row.run.needsInput === "form" ? ctx.t("panel.waitingAnswer") : ctx.t("panel.waitingPermission"))
          case "failed": {
            const reason = failureReason(row.run)
            return reason ? (
              <span style={{ display: "flex", gap: "4px", "min-width": 0 }}>
                {strong(`${ctx.t("status.failed")}:`)}
                {plain(reason)}
              </span>
            ) : (
              plain(ctx.t("panel.failedNoReason"))
            )
          }
          case "retrying": {
            const reason = retryReason(row.run)
            return reason
              ? plain(ctx.t("panel.retryReason", { attempt: row.run.retryAttempt ?? 1, reason }))
              : plain(ctx.t("panel.retryNoReason"))
          }
          case "succeeded":
            return plain(
              row.progress
                ? `${ctx.t("panel.took", { time: duration() })} · ${ctx.t("panel.plan").toLowerCase()} ${planCount(row.progress)}`
                : ctx.t("panel.took", { time: duration() }),
            )
          case "interrupted":
            return plain(ctx.t("panel.cancelledAfter", { time: duration() }))
          case "idle":
            return plain(ctx.t("panel.idle"))
          default:
            if (row.progress) return <PlanInline progress={row.progress} palette={props.palette} label={ctx.t("panel.plan")} />
            if (tool()) return plain(tool()!)
            if (row.lifecycle === "starting") return plain(ctx.t("panel.starting"))
            return plain(row.run.modelActive ? ctx.t("panel.thinking") : ctx.t("panel.working"))
        }
      })()}
    </>
  )
}

const promptClampLines = 6
const promptLineHeight = 18

function RowDetails(props: {
  id: string
  row: SubagentView
  palette: Palette
  now: number
  indent: number
  prompt?: string
  plan?: PlanSnapshot
  error?: string
  onOpen: () => void
}) {
  const ctx = usePlugin<typeof definition>()
  const [promptOpen, setPromptOpen] = createSignal(false)
  const progress = createMemo(() => planProgress(props.plan))
  const finished = () => finishedLifecycles.has(props.row.lifecycle)
  const started = () => props.row.startedAt ?? props.row.session.time.created
  const tokens = () =>
    tokenBreakdown(props.row.tokens)
      .filter((item) => item.value > 0)
      .map((item) => `${item.label} ${formatTokens(item.value)}`.replace(/ /g, "\u00a0"))
      .join(" · ") || "0"
  const timing = () => {
    const took = runTime(started(), props.row.endedAt ?? props.now)
    if (finished() && props.row.endedAt !== undefined) {
      return `${ctx.t("panel.took", { time: took })} · ${ctx.t("panel.ended", { ago: formatAgo(props.row.endedAt, props.now) })}`
    }
    return ctx.t("panel.runningFor", { time: took })
  }
  const longPrompt = () => {
    const text = props.prompt ?? ""
    return text.split("\n").length > promptClampLines || text.length > 300
  }
  const activity = () => {
    const parts: string[] = []
    if (props.row.run.steps > 0) parts.push(ctx.plural("panel.steps", props.row.run.steps))
    if (props.row.run.tools > 0) parts.push(ctx.plural("panel.tools", props.row.run.tools))
    const tool = active(props.row.lifecycle) ? toolActivity(props.row.run.currentTool) : undefined
    if (tool) parts.push(tool)
    return parts.join(" · ")
  }
  const retry = () => (props.row.lifecycle === "retrying" ? retryReason(props.row.run, 600) : undefined)
  const segment = (title: JSX.Element, body: JSX.Element) => (
    <div style={{ display: "flex", "flex-direction": "column", gap: "6px", "min-width": 0 }}>
      {title}
      {body}
    </div>
  )

  return (
    <div
      id={props.id}
      role="region"
      aria-label={ctx.t("panel.details")}
      data-row-details=""
      style={{
        cursor: "auto",
        margin: `0 ${rowPad}px 0 ${props.indent}px`,
        padding: "12px 0 14px",
        "border-top": `1px solid ${props.palette.border}`,
        display: "flex",
        "flex-direction": "column",
        gap: "14px",
      }}
    >
      <div style={{ display: "flex", "align-items": "center", gap: "10px", "flex-wrap": "wrap" }}>
        <ctx.ui.Button variant="neutral" size="small" icon="arrow-up-right" onClick={props.onOpen}>
          {ctx.t("panel.open")}
        </ctx.ui.Button>
        <Show when={props.row.lifecycle === "needsInput"}>
          <span style={{ "font-size": "11px", "font-weight": 600 }}>
            {props.row.run.needsInput === "form" ? ctx.t("panel.waitingAnswer") : ctx.t("panel.waitingPermission")}
          </span>
        </Show>
      </div>

      <Show when={props.row.lifecycle === "failed"}>
        {segment(
          <span style={labelStyle(props.palette)}>{ctx.t("panel.error")}</span>,
          <div style={{ "white-space": "pre-wrap", "overflow-wrap": "anywhere", "line-height": "18px" }}>
            {firstLine(props.error, 600) ?? ctx.t("panel.failedNoReason")}
          </div>,
        )}
      </Show>
      <Show when={retry()}>
        {(reason) =>
          segment(
            <span style={labelStyle(props.palette)}>
              {statusLabel("retrying", props.row.run)}
            </span>,
            <div style={{ "overflow-wrap": "anywhere", "line-height": "18px", color: props.palette.muted }}>{reason()}</div>,
          )
        }
      </Show>

      {segment(
        <div style={{ display: "flex", "align-items": "baseline", gap: "6px" }} title={ctx.t("panel.planNote")}>
          <span style={labelStyle(props.palette)}>{ctx.t("panel.plan")}</span>
          <Show when={props.plan}>
            <span style={{ "font-size": "11px", color: props.palette.faint }}>{ctx.t("panel.planReported")}</span>
          </Show>
          <Show when={progress()}>
            {(value) => (
              <span
                style={{
                  "margin-left": "auto",
                  "font-family": monoFont,
                  "font-size": "11px",
                  "font-variant-numeric": "tabular-nums",
                  color: props.palette.muted,
                  "white-space": "nowrap",
                }}
              >
                {planCount(value(), true)}
              </span>
            )}
          </Show>
        </div>,
        <Show
          when={props.plan}
          fallback={
            <div style={{ display: "flex", "flex-direction": "column", gap: "4px" }}>
              <span style={{ color: props.palette.muted }}>{ctx.t("panel.noPlan")}</span>
              <span style={{ "font-size": "11px", color: props.palette.faint, "line-height": "16px" }}>
                {ctx.t("panel.noPlanHint")}
              </span>
            </div>
          }
        >
          {(plan) => (
            <div style={{ display: "flex", "flex-direction": "column", gap: "8px" }}>
              <Show when={progress()}>
                {(value) => <PlanTrack progress={value()} palette={props.palette} label={ctx.t("panel.plan")} />}
              </Show>
              <PlanItems items={plan().items} palette={props.palette} />
            </div>
          )}
        </Show>,
      )}

      <Show when={activity()}>
        {(text) =>
          segment(
            <span style={labelStyle(props.palette)}>{ctx.t("panel.activity")}</span>,
            <span style={{ color: props.palette.muted }}>{text()}</span>,
          )
        }
      </Show>

      <Show when={props.prompt}>
        {(prompt) =>
          segment(
            <span style={labelStyle(props.palette)}>{ctx.t("panel.fullPrompt")}</span>,
            <div style={{ display: "flex", "flex-direction": "column", gap: "4px", "align-items": "flex-start" }}>
              <div
                style={{
                  "white-space": "pre-wrap",
                  "overflow-wrap": "anywhere",
                  "line-height": `${promptLineHeight}px`,
                  color: props.palette.muted,
                  "max-height": longPrompt() && !promptOpen() ? `${promptClampLines * promptLineHeight}px` : "none",
                  overflow: "hidden",
                }}
              >
                {prompt()}
              </div>
              <Show when={longPrompt()}>
                {/* Pull the ghost button's own padding back so its label lines up with the text above. */}
                <div style={{ "margin-left": "-8px" }}>
                  <ctx.ui.Button variant="ghost-muted" size="small" onClick={() => setPromptOpen((open) => !open)}>
                    {promptOpen() ? ctx.t("panel.hidePrompt") : ctx.t("panel.showPrompt")}
                  </ctx.ui.Button>
                </div>
              </Show>
            </div>,
          )
        }
      </Show>

      <div
        style={{
          display: "grid",
          "grid-template-columns": "auto minmax(0, 1fr)",
          gap: "6px 12px",
          "align-items": "baseline",
        }}
      >
        <span style={labelStyle(props.palette)}>{ctx.t("panel.model")}</span>
        <span style={{ color: props.palette.muted, "overflow-wrap": "anywhere" }}>{modelName(props.row.session.model)}</span>
        <span style={labelStyle(props.palette)}>{ctx.t("panel.time")}</span>
        <span style={{ color: props.palette.muted, "font-variant-numeric": "tabular-nums" }}>{timing()}</span>
        <span style={labelStyle(props.palette)}>{ctx.t("panel.tokensLabel")}</span>
        <span
          style={{
            color: props.palette.muted,
            "font-family": monoFont,
            "font-size": "11px",
            "font-variant-numeric": "tabular-nums",
            "overflow-wrap": "anywhere",
          }}
        >
          {tokens()}
        </span>
        <span style={labelStyle(props.palette)}>{ctx.t("panel.session")}</span>
        <span
          style={{
            color: props.palette.muted,
            "font-family": monoFont,
            "font-size": "11px",
            "overflow-wrap": "anywhere",
          }}
        >
          {props.row.id}
        </span>
      </div>
    </div>
  )
}

export default SubagentsPanel
