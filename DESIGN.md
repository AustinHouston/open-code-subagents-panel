---
name: OpenCode Subagents Panel
description: A clean Gate Board for delegated work in OpenCode Desktop, crewed by warm pixel woodland raccoons.
colors:
  concourse-night: "#101214"
  board-panel: "#16191c"
  board-panel-hover: "#1d2125"
  board-panel-active: "#23282d"
  board-line: "#2a2e33"
  board-line-strong: "#3a4148"
  chalk-ink: "#f5f3ec"
  concourse-muted: "#a4abb2"
  concourse-faint: "#8b9299"
  signal-amber-fill: "#d8a23a"
  signal-amber-ink: "#101214"
  signal-amber-text: "#d8a23a"
  night-success: "#79b78e"
  night-danger: "#e8867d"
  night-info: "#82b4d8"
  tile-base-night: "#d9cfbf"
  day-board: "#f2f3f4"
  day-panel: "#ffffff"
  day-panel-hover: "#f6f7f8"
  day-panel-active: "#ebeef1"
  day-line: "#d8dde2"
  day-line-strong: "#b7c0c8"
  day-ink: "#17191c"
  day-muted: "#4b545d"
  day-faint: "#5f6871"
  signal-amber-fill-day: "#d8a23a"
  signal-amber-ink-day: "#17191c"
  signal-amber-text-day: "#8a5a00"
  day-success: "#126b40"
  day-danger: "#b42332"
  day-info: "#1f5f99"
  tile-base-day: "#ffffff"
typography:
  title:
    fontFamily: "inherit"
    fontSize: "14px"
    fontWeight: 650
    lineHeight: "20px"
  body:
    fontFamily: "inherit"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "16px"
  body-strong:
    fontFamily: "inherit"
    fontSize: "12px"
    fontWeight: 650
    lineHeight: "16px"
  label:
    fontFamily: "inherit"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "16px"
  field-label:
    fontFamily: "inherit"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.05em"
  column-head:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: "14px"
    letterSpacing: "0.06em"
  status-cell:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: "18px"
    letterSpacing: "0.04em"
  data:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
rounded:
  xs: "2px"
  sm: "4px"
  full: "999px"
spacing:
  hair: "2px"
  fine: "4px"
  cell: "6px"
  cluster: "8px"
  row-y: "10px"
  row-x: "12px"
  section: "14px"
components:
  panel-header:
    backgroundColor: "{colors.concourse-night}"
    textColor: "{colors.chalk-ink}"
    typography: "{typography.title}"
    padding: "12px 12px 10px"
  column-header:
    backgroundColor: "{colors.board-panel}"
    textColor: "{colors.concourse-faint}"
    typography: "{typography.column-head}"
    padding: "6px 12px"
  subagent-row:
    backgroundColor: "{colors.board-panel}"
    textColor: "{colors.chalk-ink}"
    typography: "{typography.body}"
    padding: "10px 12px"
  subagent-row-hover:
    backgroundColor: "{colors.board-panel-hover}"
  subagent-row-expanded:
    backgroundColor: "{colors.board-panel-active}"
  subagent-row-compact:
    backgroundColor: "{colors.board-panel}"
    padding: "4px 12px"
  status-cell-needs-you:
    backgroundColor: "{colors.signal-amber-fill}"
    textColor: "{colors.signal-amber-ink}"
    typography: "{typography.status-cell}"
    rounded: "{rounded.xs}"
    width: "80px"
    height: "20px"
  status-cell-running:
    backgroundColor: "#252f36"
    textColor: "{colors.night-info}"
    typography: "{typography.status-cell}"
    rounded: "{rounded.xs}"
    width: "80px"
    height: "20px"
  status-cell-failed:
    backgroundColor: "#33282a"
    textColor: "{colors.night-danger}"
    typography: "{typography.status-cell}"
    rounded: "{rounded.xs}"
    width: "80px"
    height: "20px"
  status-cell-done:
    backgroundColor: "#242f2c"
    textColor: "{colors.night-success}"
    typography: "{typography.status-cell}"
    rounded: "{rounded.xs}"
    width: "80px"
    height: "20px"
  status-cell-cancelled:
    backgroundColor: "transparent"
    textColor: "{colors.concourse-faint}"
    typography: "{typography.status-cell}"
    rounded: "{rounded.xs}"
    width: "80px"
    height: "20px"
  raccoon-tile:
    backgroundColor: "{colors.tile-base-night}"
    rounded: "{rounded.sm}"
    size: "48px"
  raccoon-tile-compact:
    backgroundColor: "{colors.tile-base-night}"
    rounded: "{rounded.xs}"
    size: "24px"
  unseen-dot:
    backgroundColor: "{colors.chalk-ink}"
    rounded: "{rounded.full}"
    size: "8px"
  plan-track:
    backgroundColor: "{colors.board-line-strong}"
    rounded: "{rounded.xs}"
    height: "4px"
    width: "36px"
  error-banner:
    backgroundColor: "{colors.board-panel}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  empty-state:
    backgroundColor: "{colors.board-panel}"
    textColor: "{colors.chalk-ink}"
    rounded: "{rounded.sm}"
    padding: "14px 12px"
---

# Design System: OpenCode Subagents Panel

## Overview

**Creative North Star: "The Gate Board"**

The panel is a clean departures board for delegated work, mounted in OpenCode Desktop's 380px side panel. A mono column header, ruled full-bleed rows and fixed status and time columns lead the way; the raccoons are its heart. Each subagent gets a warm pixel woodland raccoon with a job (a dev-crew trade such as Scout or Reviewer, or a woodland trade such as Beekeeper or Potter) and a mood that follows its row. The host's appearance mode chooses the whole palette: dark is the night concourse, light the enamel board in a day-lit terminal.

Its voice is operational, calm and exact. The board says one thing in amber, "needs you", and keeps everything else neutral or semantic. Change since you last looked is a quiet neutral dot, not an alarm. Rows hold a stable schedule order and stand still while the pointer or focus is on the board. The raccoon tiles are the warmest, brightest marks on the board, and the only place the crew's earthy accents appear. The system rejects dashboard sprawl, neon gaming HUD theatrics, the old periwinkle monitoring-card world and decoration that is cute for its own sake.

**Key Characteristics:**
- A mono column header (Crew / goal, Status, Time) over ruled, full-bleed rows on one board surface.
- Fixed 80px status cells and 50px time cells: one filled amber cell for "needs you", tinted cells for lifecycle, an outlined cell for Cancelled.
- A stable schedule order by lifecycle group, frozen under hover and focus, with succeeded rows tucked into a "Done (n)" group.
- Warm woodland raccoons on a 24×24 pixel grid, drawn at exactly 2× in 48px tiles (1× in 24px compact tiles), on a fixed warm base.
- Host-inherited UI type with an 11px floor; monospace only for the column header, status cells and data.
- Paired dark and light palettes driven by OpenCode's appearance mode.

## Colors

The board is neutral and high-contrast, with one amber that means "needs you", three semantic lifecycle hues and the raccoons' earthy accents confined to their tiles.

### Primary
- **Signal Amber** (fill #d8a23a in both modes; ink #101214 dark / #17191c light; text #d8a23a dark / #8a5a00 light): "Needs you", and nothing else. `alertFill` with `alertInk` is the filled NEEDS YOU status cell; `alertText` is the "n needs you" summary in the header at weight 650.

### Neutral
- **Concourse Night / Day Board** (#101214 / #f2f3f4): Panel chrome around the board: header, summary line, empty and error margins.
- **Board Panel / Day Panel** (#16191c / #ffffff): The board itself: column header, resting rows, the Done group toggle.
- **Board Panel Hover / Day Panel Hover** (#1d2125 / #f6f7f8): A resting row under the pointer, half a step toward the active surface.
- **Board Panel Active / Day Panel Active** (#23282d / #ebeef1): The expanded row, one tonal step up.
- **Board Line / Day Line** (#2a2e33 / #d8dde2): Rules between rows, around the board, under the column header, above expanded details, and the raccoon tile keyline.
- **Board Line Strong / Day Line Strong** (#3a4148 / #b7c0c8): Plan-track grooves and the Cancelled cell outline.
- **Chalk Ink / Day Ink** (#f5f3ec / #17191c): Primary text, raccoon job names, the unseen dot, the in-progress plan mark and the keyboard focus ring.
- **Concourse Muted / Day Muted** (#a4abb2 / #4b545d): Agent names, the activity line, running time, detail values, the plan fill while work remains, and the Waiting cell.
- **Concourse Faint / Day Faint** (#8b9299 / #5f6871): Column headings, field labels, finished-row times, the token total, separators and pending or completed plan items.

### Semantic Status
- **Night/Day Info** (#82b4d8 / #1f5f99): Starting, Running and Retrying cells.
- **Night/Day Success** (#79b78e / #126b40): Done cells, completed plan marks and a fully completed plan fill.
- **Night/Day Danger** (#e8867d / #b42332): Failed cells and the error banner's border.
- Status hues tint their cells at 14% over the row surface in dark mode and 12% in light mode (Running #252f36 / #e4ecf3, Failed #33282a / #f6e5e6, Done #242f2c / #e3ede8, Waiting #2a2d31 / #e9eaec). Cancelled is an outlined, empty cell in the faint neutral; Unknown is faint text with no cell.

### Raccoon Accents & Tile Base

The twenty raccoons live in `src/assets/raccoons.ts`: ten dev-crew jobs (Scout, Builder, Tester, Scribe, Cartographer, Reviewer, Debugger, Planner, Archivist, Messenger) and ten woodland trades (Forager, Woodcutter, Beekeeper, Baker, Fisher, Gardener, Potter, Knitter, Lamplighter, Tea brewer). Each has a muted earth-tone `accent` (moss, rust, plum, slate, honey, clay) and a deeper `accentDark` that shades its props inside the art. Shared warm woodland inks draw the body: Outline #3b2a22, Fur #a08f80, Fur Dark #76655a, Fur Light #d4c4ad, Cream #f3e7d0, Mask #5e4b40, Eye #231811, Shine #fffaf0.

A tile's wash is the raccoon's `accent` over a fixed warm base, never over the row surface: 18% over **Hearth Parchment** (#d9cfbf) in dark mode, 20% over white in light mode (the Builder tile is #cfbea8 at night and #ece2d9 by day). The parchment keeps the sprite outline at 7:1 or better at night.

### Named Rules

**The One Alert Rule.** Signal Amber means "needs you" and nothing else: the filled NEEDS YOU cell and the "n needs you" summary. Change since you last looked is a neutral Chalk Ink dot on the tile corner; lifecycle hues keep their semantic jobs; plan fills stay muted until complete.

**The Paired Palette Rule.** Every UI color ships as a matched dark and light value, including the tile base and the three amber roles. Never introduce an unpaired surface, text, rule, alert or status color.

**The Fixed Hearth Rule.** Raccoon tiles sit on a fixed warm base that does not follow row hover or expansion. Crew accents appear only as that wash and inside the art, never on panel chrome, text or tile borders.

## Typography

**Display / Body / Label-Mono Fonts:** OpenCode Desktop's inherited UI family for everything readable, with `ui-monospace, SFMono-Regular, Menlo, monospace` for the column header, status cells and data (times, token counts, plan counts, the session ID, error details). No webfont or display face is loaded.

The ramp is three sizes: 14px for the panel title, 12px for working content, 11px for everything supporting. Emphasis comes from weight: 650 for the title, raccoon job names and the amber summary; 600 for status cells, field labels, the in-progress plan item and the lead of an activity line ("Failed:", "Waiting on permission").

### Hierarchy
- **Title** (650, 14px, 20px line): The panel title only.
- **Body Strong** (650, 12px, 16px line): The raccoon's job name at the start of a row.
- **Body** (400, 12px, 16px line; 18px for wrapped prose): Agent names, goals, plan items, empty and error copy, detail values and the delegated prompt.
- **Label** (400, 11px): The activity line, "reported by the agent", the no-plan hint and the expanded needs-you note.
- **Field Label** (600, 11px, 0.05em, uppercase, faint): Detail headings in an expanded row: Plan, Activity, Delegated prompt, Model, Time, Tokens, Session.
- **Column Head** (400, 11px mono, 14px line, 0.06em, uppercase, faint): The board's column header.
- **Status Cell** (600, 11px mono, 18px line, 0.04em, uppercase): The text inside every status cell.
- **Data** (400, 11px mono, tabular numerals): The time column, token total, plan counts, token breakdown, session ID and error details.
- Collapsed goals, agent names and activity lines stay on one line with ellipsis and a full-text tooltip; expanded goals, prompts, errors and IDs wrap anywhere.

### Named Rules

**The Host Type Rule.** Inherit OpenCode Desktop's UI typography. Monospace belongs to the board's grid (column header, status cells) and its data; never set prose in it.

**The 11px Floor Rule.** No text renders below 11px. Supporting text drops to 11px and to faint or muted ink, never smaller.

## Layout

The host places the plugin in a **380px side panel** and owns responsive behavior; the plugin has no breakpoints or media queries. The panel is a full-height vertical scroller.

- **Header:** 12px top and sides (40px on the right when the host reserves room for its own controls), 10px bottom, 4px stack gap. The title row is at least 24px tall and ends with host `ghost-muted` small controls: Mark all seen (only while something is unseen), Compact rows (a pressed toggle) and Refresh. The summary line beneath runs "n needs you · n running · n failed · n waiting · ● n new" with faint dot separators (6px column gap, 2px row gap) and the mono token total pushed right.
- **The board:** One full-bleed Board Panel band with 1px rules top and bottom and between rows. No side borders, no radius, no gaps between rows.
- **Board grid:** `minmax(0, 1fr) 80px 50px 14px` with 6px column gaps, shared by the column header and every row so cells line up: crew/goal, status cell (centered), time (right-aligned), disclosure caret.
- **Row:** A tile column plus content, 10px apart (8px compact), with 10px × 12px padding (4px × 12px compact). In full rows the 48px tile spans the name line and goal; the name line is at least 20px tall, the goal sits 2px below, and the activity line (at least 24px, 4px below, 8px gap) ends with the open action. Compact rows use a 24px tile and keep the activity line only for Needs you and Failed. An expanded row drops its activity line, since the details say it all.
- **Expanded details:** Indented to the content column (12px + tile + gap), 12px above and 14px below a 1px rule, sections 14px apart, each a field label over its body with a 6px gap. Model, Time, Tokens and Session form a two-column grid with 6px × 12px gaps. Long prompts clamp to six 18px lines behind "Show full prompt".
- **Order:** Rows sort by lifecycle group (needs you, failed with unseen failures first, starting/running/retrying, waiting, done, cancelled), then by earliest start, then creation and ID. Activity never reorders the board.
- **Done group:** Succeeded rows collect under a host ghost-muted "Done (n)" toggle with a chevron, padded 4px × 6px, below the active rows; failed and cancelled rows always stay on the board. When nothing is active a muted line says so.

### Named Rules

**The Still Board Rule.** While the pointer or keyboard focus is on the board, rows hold their order and new rows join at the end. The board re-sorts only when released, and moves rows in place over 220ms.

## Elevation & Depth

The panel is flat and ruled. Separation comes from the chrome/board tonal split, 1px rules and the hover and active surface steps. No row, card or tile casts a shadow.

### Shadow Vocabulary
- **Tile keyline** (`inset 0 0 0 1px <board-line>`): A neutral inner edge on every raccoon tile.
- **Unseen dot ring** (`0 0 0 2px <row surface>`): Cuts the unseen dot out of the tile corner it overlaps.

There is no ambient or drop shadow, backdrop blur, gradient or floating overlay inside the panel. Tooltips and buttons are the host's.

### Named Rules

**The Shallow Layer Rule.** Separate with tonal surfaces and 1px rules only. An expanded row is one tonal step up with a rule above its details; nothing on the board floats.

## Shapes

The board's grid is square-edged and ruled; radius is reserved for small objects. Status cells, plan tracks and the 24px compact tile use 2px; the 48px tile, error banner and empty-state card use 4px; the unseen dot and the summary's new dot are fully round. All borders and rules are 1px.

The raccoon signature is a **24×24 crisp-edge sprite drawn at an exact integer scale**: 2× (48 device-independent pixels) in a full tile, 1× in a compact tile, centered and clipped. It is never smoothed, fractionally scaled or redrawn as a vector illustration. Done and Cancelled raccoons rest at 60% saturation.

Plan tracks are 4px tall: 36px inline in a collapsed row, full-width in the details. Plan marks are authored 12×12 SVG (check, dot, cross, ring), never Unicode glyphs.

### Named Rules

**The Integer Pixel Rule.** A sprite renders only at a whole multiple of its 24px grid. Size a tile to the multiple; never scale the art to fit the tile.

## Components

### Panel Header

A quiet native title bar, not a dashboard header. The 14px/650 title sits left; host small `ghost-muted` buttons sit right. The summary line names counts in muted text, with "needs you" alone in Signal Amber at 650, and a "● n new" legend whose 6px dot is Chalk Ink and whose tooltip explains what counts as new. A visually hidden polite live region announces lifecycle transitions (needs input, failed, done, cancelled) and stays silent on first sight.

### Column Header

The board's masthead: Crew / goal, Status and Time in 11px mono uppercase faint, 6px × 12px padding, ruled beneath, on the board surface. It is decorative to assistive tech; rows carry full labels.

### Subagent Row

The durable unit of scanning and disclosure. Resting on Board Panel, it steps to Board Panel Hover under the pointer (120ms) and to Board Panel Active when expanded, with a caret that brightens on hover. The name line reads **Job** · Agent, then the status cell, the time (running duration in muted, or "3m ago" in faint once finished), and the caret; the goal follows on one line. The activity line says the one thing worth knowing: the waiting reason, the failure reason, the retry reason, an inline plan track with count and current item, the current tool as a verb ("Searching the code"), or "Took 5m 42s · plan 4/4".

The content column is the disclosure (`role="button"`, `aria-expanded`, `aria-controls`) with a roving tab stop: Arrow keys, Home and End move between rows, Enter or Space toggles, Cmd/Ctrl+Enter opens the session and Escape collapses. Keyboard focus draws a 2px Chalk Ink outline inset 2px around the whole row. The open action is a host `ghost-muted` icon button, promoted to a `neutral` "Open" button on a needs-you row.

### Status Cell

The board's signal: an 80×20px cell with a 1px border, 2px radius, 11px/600 mono uppercase text and the lifecycle description as a tooltip. NEEDS YOU is the only filled cell (Signal Amber fill, amber ink). Running, Starting, Retrying ("RETRY 2"), Failed, Done and Waiting are tinted cells, their hue at 14% (dark) or 12% (light) over the row surface for fill and border, with the hue as text. CANCELLED is an outlined, empty cell in faint text with a Board Line Strong border, so it reads apart from Waiting without color.

### Raccoon Tile

A framed portrait with a stable job and a live mood. The 48px tile (24px compact) has a 4px (2px) radius, the accent-over-hearth wash and a neutral 1px inset keyline; the sprite sits centered at an exact integer scale. Its mood follows the row: alert for needs you, worried for failed, sleepy for done and cancelled, happy otherwise. A tooltip names the job ("Scout raccoon"). An unseen row carries an 8px Chalk Ink dot (6px compact) on the tile's top-right corner, ringed in the row surface. The empty state shows a sleepy raccoon.

Raccoons are assigned once per child session and persisted. A new row takes the first free raccoon whose job fits its agent name and goal (explore and search → Scout or Cartographer; review → Reviewer; test → Tester; debug, fix, lint → Debugger; plan, design → Planner; docs, notes → Scribe; archive, migrate → Archivist; message, notify → Messenger; build, implement, general → Builder), specific roles before generic verbs. With no fit, it takes a free woodland trade, which makes no claim about the work, then any free raccoon. Assignments are never reshuffled.

### Unseen Marking

A row becomes new when its lifecycle moves into needs-you, failed, done or cancelled, its goal changes, or its completed plan count changes; tool, token and step churn never count. Opening the row, opening its session or Mark all seen clears the dot. The marking is neutral, persisted across reloads, and pulls an unseen failure to the top of the failed group.

### Plan Track & Items

Visibly agent-reported. The track is a 4px groove in Board Line Strong with a muted fill that turns success-green only when every item is complete; width changes over 180ms. Expanded items are 12px with 12×12 SVG marks: success check for completed, Chalk Ink dot and 600 weight for in progress, faint cross with line-through for cancelled, faint ring for pending; completed and cancelled copy recedes to faint. The plan heading reads "PLAN reported by the agent" with a "2/4 · 1 cancelled" count.

### Row Details & Actions

Expanded evidence, quiet and indented: a host `neutral` "Open session" button first, then the error or retry reason, the plan, the activity tally ("3 steps · 3 tool calls · Searching the code"), the delegated prompt and the Model / Time / Tokens / Session grid, with field labels in faint uppercase and values in muted text or mono data.

### Empty, Loading & Error States

Loading is a single muted line. The empty state is a 4px-radius bordered card on the board surface (14px × 12px padding, 12px gap) with a sleepy raccoon, a 650 title and muted body copy. The error banner is a 4px-radius card with a 1px danger border on the board surface, a 650 title, muted explanation, a `neutral` Try again button, a `ghost-muted` details toggle and an 11px mono message.

## Do's and Don'ts

### Do:
- **Do** keep the board grammar: a mono column header, ruled full-bleed rows, an 80px status column and a 50px time column on a shared `minmax(0, 1fr) 80px 50px 14px` grid.
- **Do** keep Signal Amber for "needs you" only: the filled NEEDS YOU cell (`alertFill` with `alertInk`) and the `alertText` summary.
- **Do** mark change with the neutral corner dot, the "● n new" legend and Mark all seen, and clear it when the row or its session is opened.
- **Do** hold the schedule order while the pointer or focus is on the board, and move rows in place over 220ms with `cubic-bezier(0.22, 1, 0.36, 1)` when it is released.
- **Do** draw raccoons on the 24×24 grid at an exact 2× in 48px tiles (1× in 24px compact tiles), on the fixed warm base: accent at 18% over #d9cfbf in dark mode, 20% over #fff in light mode.
- **Do** assign raccoons by job affinity, fall back to woodland trades, and never reshuffle an assignment.
- **Do** switch the complete palette with OpenCode's appearance mode, and disable row, track and rerank motion under `prefers-reduced-motion`.

### Don't:
- **Don't** use amber for routine change, new rows, running work, progress or decoration.
- **Don't** give raccoons neon or saturated accents; the cast stays warm woodland, earthy and muted.
- **Don't** put colored borders on raccoon tiles or let crew accents leak into chrome, text or status cells.
- **Don't** fill any status cell except NEEDS YOU, or tell Cancelled from Waiting by color alone.
- **Don't** set text below 11px, or use monospace for prose.
- **Don't** add drop or ambient shadows, backdrop blur, gradients or a flash animation to rows.
- **Don't** smooth pixel art, scale sprites by fractions, or substitute generic agent icons.
- **Don't** reorder rows on activity, or move a row while the user is pointing at or focused on the board.
- **Don't** let collapsed goals or activity lines wrap; keep one-line ellipsis with the full-text tooltip.
- **Don't** add plugin breakpoints or fixed content heights that defeat the host panel's scrolling.
