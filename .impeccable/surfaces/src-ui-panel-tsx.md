---
version: 1
slug: "src-ui-panel-tsx"
primary_target: "src/ui/panel.tsx"
related_targets: ["src/ui/theme.ts","src/ui/progress.tsx","src/ui/raccoon.tsx"]
---

# Surface brief: Subagents panel

- **Scope:** Replace the panel's visual world across `src/ui/panel.tsx`, `theme.ts`, `progress.tsx`, and `raccoon.tsx`. Preserve product behavior and the durable-row list with inline expansion.
- **Mode:** Operate.
- **Audience:** OpenCode Desktop users delegating heavily, glancing away from the main session to several child sessions at once.
- **Job:** See which delegated rows are active, which changed while unattended, and what each agent reports; open a row to inspect and reach its session.
- **Proof:** Real lifecycle, plan, activity, and token data only. Plan progress remains agent-reported, not verified.
- **Constraints:** 380px host side panel; OpenCode native controls and inherited UI type; stable twenty-raccoon cast with crisp 20×20 sprites and job tooltips; paired light/dark palettes; no telemetry or third-party calls; no plugin breakpoints.
- **Open decisions:** Exact token values and change-signature fields resolve during the build and are recorded in DESIGN.md at finish.

## Direction contract

- **THESIS:** A live departures board for delegated work: ranked rows whose changes stay visible until acknowledged, refusing the category's dark violet monitoring-card stack.
- **OWN-WORLD:** High-contrast neutral board panels, one amber alert reserved for changed and needs-input state, semantic lifecycle hues, host UI type with a monospaced telemetry/ID strip, fixed status and elapsed columns, squared row panels, and crisp raccoon tiles.
- **STORY:** A developer sees what is active, what changed while they were away, and what each agent reports; opening a row acknowledges the change and reveals prompt, plan, model, session, and the open action.
- **FIRST VIEWPORT:** The 380px panel: title, active count, token line, refresh; a compact ranked list with 48px raccoon tiles, fixed status/elapsed columns, slim plan bars, and mono telemetry. Changed rows carry an amber edge and a brief flash; one row expands into labeled segments.
- **FORM:** Challenger alternate, not a grounded-list position; catalog `vernacular-ephemera-boarding-pass-and-gate-board`; seed:d39276672e141fb6. Code-led (Operate).
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
