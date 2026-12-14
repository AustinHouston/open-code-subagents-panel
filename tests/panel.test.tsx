import { beforeEach, describe, expect, it, vi } from "vitest"
import { createRoot, createSignal } from "solid-js"
import { render } from "solid-js/web"
import type { MountedSession } from "@opencode/plugin/gui"
import { raccoons, spriteSize } from "../src/assets/raccoons"

vi.mock("@opencode/plugin/gui", () => ({
  Plugin: { define: (value: unknown) => value },
  Store: { global: (schema: unknown, initial: unknown) => ({ scope: "global", schema, initial }) },
  createKeyed: (source: () => unknown, run: (value: any) => void) => {
    run(source())
    return () => undefined
  },
  usePanel: () => ({ visible: () => true, reserve: () => false }),
  usePlugin: () => ctx,
}))

import { definition } from "../src/definition"
import { SubagentsPanel } from "../src/ui/panel"

type Child = {
  id: string
  parentID: string
  agent: string
  model: { providerID: string; id: string }
  cost: number
  tokens: { input: number; output: number; reasoning: number; cache: { read: number; write: number } }
  outcome?: "succeeded" | "failed" | "interrupted"
  time: { created: number; updated: number; busy?: number; idle?: number }
  title: string
}

const makeChild = (id: string, overrides: Partial<Child> = {}): Child => ({
  id,
  parentID: "root",
  agent: "explore",
  model: { providerID: "test", id: "model" },
  cost: 0.01,
  tokens: { input: 100, output: 20, reasoning: 5, cache: { read: 200, write: 0 } },
  outcome: undefined,
  time: { created: 1, updated: 2, busy: 3 },
  title: "Map the plugin API",
  ...overrides,
})

const makeJob = (child: string, status: string, description: string, started = 3) => ({
  kind: "subagent",
  id: `job-${child}`,
  sessionID: "root",
  status,
  time: { started },
  childSessionID: child,
  agent: "Explore",
  description,
})

const planMessage = {
  type: "assistant",
  content: [
    {
      type: "tool",
      name: "subagent_plan",
      state: {
        status: "completed",
        input: {},
        content: [],
        metadata: {
          subagentPlan: {
            items: [
              { title: "Read the docs", status: "completed" },
              { title: "Write the panel", status: "in_progress" },
            ],
            updatedAt: 1,
          },
        },
      },
    },
  ],
}

// Mutable fixture world, reset before each test.
let children: Child[] = []
let jobs: any[] = []
let statuses: Record<string, string> = {}
let messages: Record<string, any[]> = {}
let permissions: Record<string, Array<{ id: string; sessionID: string }>> = {}
let listener: ((event: { details: any }) => void) | undefined

const data = {
  session: {
    root: () => "root",
    sync: vi.fn(async () => undefined),
    get: (id: string) => children.find((child) => child.id === id),
    status: (id: string) => statuses[id] ?? "idle",
    remember: vi.fn(),
    message: {
      sync: vi.fn(async () => undefined),
      list: (id: string) => messages[id] ?? [],
    },
    permission: {
      sync: vi.fn(async () => undefined),
      list: (id: string) => permissions[id] ?? [],
    },
    form: {
      sync: vi.fn(async () => undefined),
      list: () => [],
    },
  },
  job: {
    sync: vi.fn(async () => undefined),
    list: () => jobs,
  },
  listen: (callback: (event: { details: any }) => void) => {
    listener = callback
    return () => {
      listener = undefined
    }
  },
}

const client = {
  session: {
    list: vi.fn(async ({ parentID }: { parentID: string }) => ({
      data: parentID === "root" ? children : [],
      cursor: { next: null },
    })),
  },
  experimental: { job: { list: vi.fn(async () => jobs) } },
}

const strings = (definition as unknown as { i18n: { en: Record<string, string> } }).i18n.en
const translate = (key: string, params?: Record<string, unknown>) =>
  (strings[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params?.[name] ?? ""))

function reactiveStore<T>(initial: T) {
  return createRoot(() => {
    const [value, setValue] = createSignal<T>(initial)
    return {
      get value() {
        return value()
      },
      set: vi.fn((next: T) => setValue(() => next)),
      update: (mutate: (draft: T) => void) => {
        const draft = structuredClone(value())
        mutate(draft)
        setValue(() => draft)
      },
      reset: () => setValue(() => structuredClone(initial)),
    }
  })
}

const stores = {
  avatars: reactiveStore<{ entries: Array<{ key: string; avatar: string }> }>({ entries: [] }),
  prefs: reactiveStore({ showCompleted: true, compact: false }),
  seen: reactiveStore<{ entries: Array<{ key: string; signature: string; unseen: boolean; at: number }> }>({ entries: [] }),
}

const ctx = {
  appearance: { mode: () => "dark" as const },
  t: translate,
  plural: (key: string, count: number) => translate(`${key}.${count === 1 ? "one" : "other"}`, { count }),
  stores,
  tabs: { open: vi.fn() },
  ui: {
    Tooltip: (props: { children?: any }) => props.children,
    Icon: (props: { name: string }) => <svg data-icon={props.name} />,
    IconButton: (props: { label: string; onClick?: () => void }) => (
      <button aria-label={props.label} onClick={props.onClick}>
        {props.label}
      </button>
    ),
    Button: (props: { children?: any; onClick?: () => void }) => <button onClick={props.onClick}>{props.children}</button>,
  },
}

const session = {
  key: "server\nroot",
  id: "root",
  server: { id: "server", data, client },
} as unknown as MountedSession

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

async function mount() {
  const host = document.createElement("div")
  document.body.append(host)
  const dispose = render(() => <SubagentsPanel session={session} />, host)
  await tick()
  await tick()
  await tick()
  return {
    host,
    cleanup: () => {
      dispose()
      host.remove()
    },
  }
}

const rowOf = (host: HTMLElement, id: string) => host.querySelector(`[data-row-id="${id}"]`) as HTMLElement
const disclosureOf = (host: HTMLElement, id: string) => rowOf(host, id).querySelector("[data-row-disclosure]") as HTMLElement
const buttonNamed = (root: HTMLElement, text: string) =>
  Array.from(root.querySelectorAll("button")).find((button) => button.textContent === text)
const rowOrder = (host: HTMLElement) => Array.from(host.querySelectorAll("[data-row-id]")).map((row) => row.getAttribute("data-row-id"))
const emit = (details: any) => listener?.({ details })

describe("SubagentsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    children = [makeChild("child-1")]
    jobs = [makeJob("child-1", "running", "Map the plugin API")]
    statuses = { "child-1": "running" }
    messages = { "child-1": [planMessage] }
    permissions = {}
    stores.avatars.reset()
    stores.prefs.reset()
    stores.seen.reset()
  })

  it("renders a board row: raccoon job as the name, agent type, goal, status cell, plan and an exact 2x sprite", async () => {
    const { host, cleanup } = await mount()

    expect(host.textContent).toContain("Crew / goal")
    expect(host.textContent).toContain("Map the plugin API")
    expect(host.textContent).toContain("· Explore")
    expect(host.textContent).toContain("Running")
    expect(host.textContent).toContain("1/2")
    expect(host.textContent).toContain("Write the panel")
    expect(host.textContent).toContain("1 running")
    expect(host.textContent).toContain("125 tokens")
    expect(host.textContent).not.toContain("No plan reported")
    expect(stores.avatars.value.entries).toHaveLength(1)

    expect(stores.avatars.value.entries[0]!.avatar).toBe("scout")
    const job = raccoons.find((raccoon) => raccoon.id === stores.avatars.value.entries[0]!.avatar)!.job
    const disclosure = disclosureOf(host, "child-1")
    expect(disclosure.textContent).toContain(job)
    expect(disclosure.getAttribute("aria-label")).toContain(`${job} · Explore`)

    const sprite = rowOf(host, "child-1").querySelector('svg[shape-rendering="crispEdges"]')!
    expect(sprite.getAttribute("width")).toBe(String(spriteSize * 2))
    expect(sprite.getAttribute("aria-hidden")).toBe("true")
    expect(rowOf(host, "child-1").querySelector('[data-mood="happy"]')).toBeTruthy()
    expect(host.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toBe("Plan")
    cleanup()
  })

  it("keeps actions outside the disclosure, opens from the top of the details, and collapses on Escape", async () => {
    const { host, cleanup } = await mount()
    const disclosure = disclosureOf(host, "child-1")
    expect(disclosure.getAttribute("aria-expanded")).toBe("false")
    disclosure.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))
    await tick()

    expect(disclosure.getAttribute("aria-expanded")).toBe("true")
    const details = host.querySelector('[role="region"]') as HTMLElement
    expect(details).toBeTruthy()
    expect(disclosure.contains(details)).toBe(false)
    expect(details.querySelector("button")?.textContent).toBe("Open session")
    expect(details.textContent).toContain("reported by the agent")

    const open = buttonNamed(details, "Open session")!
    open.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    expect(ctx.tabs.open).toHaveBeenCalledWith({ server: "server", id: "child-1" }, { focus: true })
    expect(disclosure.getAttribute("aria-expanded")).toBe("true")

    details.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }))
    await tick()
    expect(disclosure.getAttribute("aria-expanded")).toBe("false")
    cleanup()
  })

  it("opens a collapsed row directly, by button and by Cmd/Ctrl+Enter", async () => {
    const { host, cleanup } = await mount()
    const row = rowOf(host, "child-1")
    const quick = row.querySelector('button[aria-label^="Open"]') as HTMLButtonElement
    quick.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    expect(ctx.tabs.open).toHaveBeenCalledTimes(1)
    expect(disclosureOf(host, "child-1").getAttribute("aria-expanded")).toBe("false")

    disclosureOf(host, "child-1").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, bubbles: true }))
    expect(ctx.tabs.open).toHaveBeenCalledTimes(2)
    expect(disclosureOf(host, "child-1").getAttribute("aria-expanded")).toBe("false")
    cleanup()
  })

  it("explains a load failure in plain words with a retry and a details toggle", async () => {
    client.session.list.mockRejectedValueOnce(new Error("boom"))
    const { host, cleanup } = await mount()

    expect(host.textContent).toContain("Couldn't load subagents")
    expect(host.textContent).not.toContain("boom")
    expect(host.textContent).not.toContain("No subagents yet")
    buttonNamed(host, "Show details")!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await tick()
    expect(host.textContent).toContain("boom")

    buttonNamed(host, "Try again")!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await tick()
    await tick()
    await tick()
    expect(host.textContent).not.toContain("Couldn't load subagents")
    expect(host.textContent).toContain("Map the plugin API")
    cleanup()
  })

  it("shows a resting raccoon and how subagents appear when there are none", async () => {
    children = []
    jobs = []
    const { host, cleanup } = await mount()
    expect(host.textContent).toContain("No subagents yet")
    expect(host.textContent).toContain("hands work to a subagent")
    expect(host.querySelector('[data-mood="sleepy"]')).toBeTruthy()
    cleanup()
  })

  it("restores a pending permission on refresh and ranks it first with a needs-you header", async () => {
    children = [makeChild("child-1", { time: { created: 1, updated: 9, busy: 1 } }), makeChild("child-2", { title: "Ask to edit" })]
    jobs = [makeJob("child-1", "running", "Map the plugin API", 1), makeJob("child-2", "running", "Edit the config", 5)]
    statuses = { "child-1": "running", "child-2": "running" }
    permissions = { "child-2": [{ id: "perm-1", sessionID: "child-2" }] }
    const { host, cleanup } = await mount()

    expect(rowOrder(host)).toEqual(["child-2", "child-1"])
    const row = rowOf(host, "child-2")
    expect(row.getAttribute("data-lifecycle")).toBe("needsInput")
    expect(row.textContent).toContain("Needs you")
    expect(row.textContent).toContain("Waiting on permission")
    expect(buttonNamed(row, "Open")).toBeTruthy()
    expect(row.querySelector('[data-mood="alert"]')).toBeTruthy()
    expect(host.textContent).toContain("1 needs you")
    expect(host.textContent).toContain("1 running")
    cleanup()
  })

  it("says why a row failed and keeps failures visible when finished rows are hidden", async () => {
    children = [makeChild("child-1"), makeChild("child-2", { title: "Done work" })]
    jobs = [makeJob("child-1", "error", "Map the plugin API"), makeJob("child-2", "completed", "Done work")]
    statuses = {}
    messages = {
      "child-1": [{ type: "assistant", content: [], error: { message: "Provider rate limit exceeded\nstack…" } }],
    }
    stores.prefs.update((draft) => {
      draft.showCompleted = false
    })
    const { host, cleanup } = await mount()

    const failed = rowOf(host, "child-1")
    expect(failed.textContent).toContain("Failed:")
    expect(failed.textContent).toContain("Provider rate limit exceeded")
    expect(failed.textContent).not.toContain("stack…")
    expect(failed.querySelector('[data-mood="worried"]')).toBeTruthy()
    expect(rowOf(host, "child-2")).toBeNull()
    expect(buttonNamed(host, "Done (1)")).toBeTruthy()

    buttonNamed(host, "Done (1)")!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await tick()
    expect(rowOf(host, "child-2")).toBeTruthy()
    expect(rowOf(host, "child-2").querySelector('[data-mood="sleepy"]')).toBeTruthy()
    cleanup()
  })

  it("tells filtered finished rows apart from a session with no subagents", async () => {
    jobs = [makeJob("child-1", "completed", "Map the plugin API")]
    statuses = {}
    stores.prefs.update((draft) => {
      draft.showCompleted = false
    })
    const { host, cleanup } = await mount()
    expect(host.textContent).toContain("Nothing running")
    expect(host.textContent).toContain("Done (1)")
    expect(host.textContent).not.toContain("No subagents yet")
    cleanup()
  })

  it("renders compact one-line rows with 1x raccoons", async () => {
    stores.prefs.update((draft) => {
      draft.compact = true
    })
    const { host, cleanup } = await mount()
    const sprite = rowOf(host, "child-1").querySelector('svg[shape-rendering="crispEdges"]')!
    expect(sprite.getAttribute("width")).toBe(String(spriteSize))
    expect(rowOf(host, "child-1").textContent).not.toContain("1/2")
    expect(rowOf(host, "child-1").textContent).toContain("Map the plugin API")
    expect(rowOf(host, "child-1").textContent).toContain("· Explore")
    cleanup()
  })

  it("keeps the failure reason on compact rows", async () => {
    jobs = [makeJob("child-1", "error", "Map the plugin API")]
    statuses = {}
    messages = { "child-1": [{ type: "assistant", content: [], error: { message: "Out of budget" } }] }
    stores.prefs.update((draft) => {
      draft.compact = true
    })
    const { host, cleanup } = await mount()
    expect(rowOf(host, "child-1").textContent).toContain("Failed:")
    expect(rowOf(host, "child-1").textContent).toContain("Out of budget")
    cleanup()
  })

  it("marks a meaningful change as new, persists it, and clears it on open or mark all seen", async () => {
    const { host, cleanup } = await mount()
    expect(host.querySelector("[data-unseen-mark]")).toBeNull()

    // Tool churn is not a change and is not announced.
    emit({ type: "session.tool.called", created: 5, data: { sessionID: "child-1", id: "t1" } })
    await tick()
    expect(host.querySelector("[data-unseen-mark]")).toBeNull()
    expect(host.querySelector('[role="status"]')!.textContent).toBe("")

    statuses = {}
    emit({ type: "session.execution.failed", created: 10, data: { sessionID: "child-1", error: { message: "Out of budget" } } })
    await tick()
    expect(rowOf(host, "child-1").getAttribute("data-lifecycle")).toBe("failed")
    expect(host.querySelector("[data-unseen-mark]")).toBeTruthy()
    expect(host.textContent).toContain("1 new")
    expect(stores.seen.value.entries.find((entry) => entry.key === "server\nchild-1")?.unseen).toBe(true)
    expect(host.querySelector('[role="status"]')!.textContent).toContain("failed: Out of budget")

    buttonNamed(host, "Mark all seen")!.dispatchEvent(new MouseEvent("click", { bubbles: true }))
    await tick()
    expect(host.querySelector("[data-unseen-mark]")).toBeNull()
    expect(stores.seen.value.entries.every((entry) => !entry.unseen)).toBe(true)
    cleanup()
  })

  it("moves focus between rows with the arrow keys", async () => {
    children = [makeChild("child-1"), makeChild("child-2", { title: "Second" })]
    jobs = [makeJob("child-1", "running", "First", 1), makeJob("child-2", "running", "Second", 2)]
    statuses = { "child-1": "running", "child-2": "running" }
    const { host, cleanup } = await mount()

    const first = disclosureOf(host, "child-1")
    const second = disclosureOf(host, "child-2")
    expect(first.tabIndex).toBe(0)
    expect(second.tabIndex).toBe(-1)
    first.focus()
    first.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }))
    await tick()
    expect(document.activeElement).toBe(second)
    expect(second.tabIndex).toBe(0)
    expect(first.tabIndex).toBe(-1)
    cleanup()
  })

  it("reassigns a persisted raccoon that is no longer in the roster", async () => {
    stores.avatars.set({ entries: [{ key: "server\nchild-1", avatar: "scientist" }] })
    const { host, cleanup } = await mount()
    const avatar = stores.avatars.value.entries.find((entry) => entry.key === "server\nchild-1")!.avatar
    expect(raccoons.map((raccoon) => raccoon.id)).toContain(avatar)
    expect(rowOf(host, "child-1").querySelector(`[data-raccoon="${avatar}"]`)).toBeTruthy()
    cleanup()
  })
})
