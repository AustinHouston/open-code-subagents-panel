import { Command, MenuItem, Panel, Plugin, type PanelTab } from "@opencode/plugin/gui"
import { definition } from "./definition"
import { SubagentsPanel } from "./ui/panel"

export default Plugin.define({
  ...definition,
  setup(ctx) {
    const tab: PanelTab = {
      id: "main",
      get title() {
        return ctx.t("panel.title")
      },
      closable: "compact",
      fallback: true,
    }
    ctx.add(Panel, {
      id: "main",
      region: "side",
      width: 380,
      mobile: {
        get title() {
          return ctx.t("panel.title")
        },
        order: 45,
        kind: "tab",
        icon: "status",
      },
      list: (input) => (input.open.includes("main") ? [tab] : []),
      render: (props) => <SubagentsPanel session={props.session} />,
    })
    ctx.add(
      Command,
      (): Command => ({
        id: "toggle",
        title: ctx.t("command.toggle"),
        group: ctx.t("command.group"),
        section: "session",
        enabled: !!ctx.sessions.current(),
        run: () => {
          const session = ctx.sessions.current()
          if (session) ctx.layout.toggle(`${ctx.id}:main`, session)
        },
      }),
    )
    ctx.add(
      MenuItem,
      (): MenuItem => {
        const session = ctx.sessions.current()
        return {
          menu: "session.panel",
          id: "main",
          title: ctx.t("menu.open"),
          icon: "status",
          keybind: `${ctx.id}.toggle`,
          opened: session ? ctx.layout.state(`${ctx.id}:main`, session) !== "closed" : false,
          run: () => {
            const current = ctx.sessions.current()
            if (current) ctx.layout.open(`${ctx.id}:main`, current)
          },
        }
      },
    )

    if (ctx.options.autoOpen !== true) return
    const timer = setInterval(() => {
      const session = ctx.sessions.current()
      if (!session) return
      ctx.layout.open(`${ctx.id}:main`, session, { background: true })
      clearInterval(timer)
    }, 250)
    return () => clearInterval(timer)
  },
})