# OpenCode Subagents Panel

A right-side panel for **OpenCode Desktop 2.5.1** that keeps delegated work visible: one row per subagent, live status and activity, agent-reported plans, token readouts, and a stable pixel raccoon for each child session.

## Preview

```text
┌─ Subagents ────────────────────────────────┐
│ 3 subagents                           12.4k │
│                                              │
│ (raccoon) api-refactor          Running  2m  │
│           ██████░░░░  3/5 completed          │
│           Now: Update the client middleware  │
│           8.1k tokens                        │
│                                              │
│ (raccoon) docs                  Running  48s │
│           ███░░░░░░░  1/4 completed          │
│           Now: Write installation notes      │
│           2.3k tokens                        │
│                                              │
│ (raccoon) tests                    Done  31s │
│           ██████████  4/4 completed          │
│           2.0k tokens                        │
└──────────────────────────────────────────────┘
```

## The crew

![The twenty pixel raccoons](docs/raccoons.png)

## Features

- **One row per subagent**, including descendants, with lifecycle status, elapsed time, current activity, and plan progress.
- **Agent-reported plans** from `subagent_plan`, plus existing `todowrite` plan data. The latest snapshot supplies the completed count and current item.
- **Twenty bundled pixel-raccoon avatars**, assigned consistently while avoiding duplicates until the roster is exhausted.
- **Token readouts**, with lifetime usage details and totals.
- Quick access to the child session, its delegated prompt, model, and session information.

## Install

This package targets **OpenCode Desktop 2.5.1**. Install it with:

```sh
opencode plugin add opencode-subagents-panel
```

For a local checkout, build it first, then add its path to your global OpenCode config:

```sh
npm install --legacy-peer-deps
npm run build
npm run install-local
```

The install script preserves existing settings and writes a timestamped backup. The equivalent manual config is:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["/absolute/path/to/opencode-subagents-panel"]
}
```

## Plugin options

`reportPlans` defaults to **`true`**. To opt out of the server-side plan integration:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "opencode-subagents-panel",
      "options": { "reportPlans": false }
    }
  ]
}
```

When enabled, the server part:

- Adds the **`subagent_plan`** tool. It accepts a full list of 1–12 titled items with `pending`, `in_progress`, `completed`, or `cancelled` status; each update replaces the previous snapshot.
- Allows that tool for subagent-capable agents, including restricted agents such as Explore.
- Appends a short plan-maintenance instruction to prompts delegated through the **`subagent` tool**. Top-level prompts are not modified.

Setting `reportPlans` to `false` disables the tool, its agent permission rule, and the prompt instruction.

Set `autoOpen` to `true` to open the panel automatically when a session is available:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "opencode-subagents-panel",
      "options": { "autoOpen": true }
    }
  ]
}
```

## Privacy

The plugin adds **no telemetry, analytics, cloud service, or third-party network calls**. It reads session data through the OpenCode server you configure and stores panel preferences and raccoon assignments in OpenCode's local plugin stores.

## Limitations

- The Desktop GUI plugin API is **experimental** and version-specific; this release targets Desktop **2.5.1**.
- Plan progress is **agent-reported, not independently verified**. It can be incomplete, stale, or wrong if the agent reports it that way.
- When Desktop connects to a **remote OpenCode server**, that server must also load this plugin's server part for `subagent_plan` reporting. The GUI alone cannot add tools or instructions to remote sessions.
- There is **no runtime image generation**. The raccoon artwork is bundled with the plugin.

## Development

```sh
npm install --legacy-peer-deps
npm run dev     # rebuild the plugin in watch mode
npm test        # run the test suite once
npm run build   # create the production/Desktop bundle
```

`npm run check` runs type checking, tests, and a production build.

## License

MIT. See [LICENSE](LICENSE).
