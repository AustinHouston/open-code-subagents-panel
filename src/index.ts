import { Plugin } from "@opencode/plugin"

const planInstruction = [
  "This task is tracked by the subagents panel. You MUST call the subagent_plan tool before any other tool.",
  "Create 1-7 concrete plan items, then send the full updated list whenever an item changes state.",
  "Keep exactly one item in_progress when possible. Mark items completed only when their work is actually done.",
  "Use cancelled for work that is no longer needed. Do not report a percentage.",
].join(" ")

const planInput = {
  type: "object",
  properties: {
    items: {
      type: "array",
      minItems: 1,
      maxItems: 12,
      items: {
        type: "object",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 160 },
          status: { type: "string", enum: ["pending", "in_progress", "completed", "cancelled"] },
        },
        required: ["title", "status"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
} as const

type PlanItem = { title: string; status: "pending" | "in_progress" | "completed" | "cancelled" }

const cleanPlan = (value: unknown): PlanItem[] => {
  if (!value || typeof value !== "object") return []
  const items = (value as { items?: unknown }).items
  if (!Array.isArray(items)) return []
  return items.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const title = (item as { title?: unknown }).title
    const status = (item as { status?: unknown }).status
    if (typeof title !== "string" || !title.trim()) return []
    if (status !== "pending" && status !== "in_progress" && status !== "completed" && status !== "cancelled") return []
    return [{ title: title.trim().slice(0, 160), status }]
  })
}

const summary = (items: PlanItem[]) => {
  const active = items.filter((item) => item.status !== "cancelled")
  const done = active.filter((item) => item.status === "completed").length
  const current = active.find((item) => item.status === "in_progress")?.title
  return [`Plan: ${done}/${active.length} completed`, current ? `Now: ${current}` : undefined].filter(Boolean).join(". ")
}

export default Plugin.define({
  id: "subagents-panel",
  async setup(ctx) {
    if (ctx.options.reportPlans === false) return

    await ctx.tool.transform((editor) => {
      editor.add({
        name: "subagent_plan",
        description: "Report the current subagent plan. Send the full list each time; the latest snapshot replaces earlier ones.",
        input: planInput,
        options: { codemode: false },
        async execute(input, context) {
          const items = cleanPlan(input)
          if (items.length === 0) return { content: "No valid plan items supplied." }
          const plan = { items, updatedAt: Date.now() }
          await context.progress({ subagentPlan: plan })
          return {
            content: summary(items),
            metadata: { subagentPlan: plan },
          }
        },
      })
    })

    await ctx.agent.transform((editor) => {
      for (const agent of editor.list()) {
        if (agent.mode === "primary") continue
        editor.update(agent.id, (draft) => {
          draft.permissions.push({ action: "subagent_plan", resource: "*", effect: "allow" })
        })
      }
    })

    await ctx.tool.hook("execute.before", (event) => {
      if (event.tool !== "subagent") return
      const input = event.input
      if (!input || typeof input !== "object") return
      const prompt = (input as { prompt?: unknown }).prompt
      if (typeof prompt !== "string" || prompt.includes(planInstruction)) return
      ;(input as { prompt: string }).prompt = `${prompt}\n\n${planInstruction}`
    })
  },
})