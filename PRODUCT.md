# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

OpenCode Desktop users who delegate heavily and run several child sessions at once. They use the panel beside the main session to keep parallel work visible without repeatedly opening each child session.

## Product Purpose

Make delegated work in OpenCode Desktop visible, legible, and memorable: one durable row per subagent, live lifecycle and activity, agent-reported plan progress, token readouts, and a stable pixel-raccoon identity for each child session. Success is that people enjoy the crew while understanding what their delegated agents are doing.

## Positioning

An OpenCode Desktop sidebar companion rather than a separate monitoring dashboard. It combines descendant-aware subagent tracking, plan snapshots from `subagent_plan` and existing `todowrite` data, token usage, quick session access, and a consistent bundled raccoon cast in the place where delegation happens.

## Operating Context

- Runs as an OpenCode plugin in **OpenCode Desktop 2.5.1**, with an experimental, version-specific GUI API.
- Reads session data through the OpenCode server configured by the user; panel preferences and raccoon assignments stay in OpenCode's local plugin stores.
- When Desktop connects to a remote OpenCode server, that server must also load the plugin's server part for `subagent_plan` reporting.
- Installed through `opencode plugin add opencode-subagents-panel`, or built and linked from a local checkout. The plugin must remain usable by other people with their own OpenCode installations, not only the author's setup.

## Capabilities and Constraints

- Shows one row per subagent, including descendants, with status, elapsed time, current activity, plan progress, token readouts, and access to the child session, delegated prompt, model, and session details.
- Bundles twenty pixel-raccoon avatars and assigns them consistently while avoiding duplicates until the roster is exhausted. There is no runtime image generation.
- `reportPlans` defaults to `true`: the server part adds `subagent_plan`, permits it for subagent-capable agents, and appends plan-maintenance instructions to prompts delegated through the `subagent` tool. `reportPlans: false` disables all three behaviors. `autoOpen: true` opens the panel when a session is available.
- Plan progress is **agent-reported, not independently verified**; it may be incomplete, stale, or wrong.
- No telemetry, analytics, cloud service, or third-party network calls.
- Compatibility beyond OpenCode Desktop 2.5.1 is not established.

## Brand Commitments

- Name: **OpenCode Subagents Panel**.
- The twenty-raccoon pixel cast in `docs/raccoons.png` is a durable part of the product's identity, not disposable decoration.
- MIT-licensed and intended to be shareable with other OpenCode users.

## Evidence on Hand

- `README.md` contains the product description, a text panel preview, installation and configuration instructions, privacy statement, and limitations.
- `docs/raccoons.png` is the real bundled twenty-raccoon roster.
- No testimonials, usage benchmarks, or independent verification of agent-reported plans are on hand; do not invent them.

## Product Principles

1. Keep delegated work visible where delegation happens.
2. Give every child session a stable, recognizable identity so parallel work is easy to scan.
3. Make the panel delightful without hiding operational truth or overstating what agent reports prove.
4. Preserve a local-first, telemetry-free implementation.
5. Keep installation and runtime assumptions portable to other OpenCode users' configurations.