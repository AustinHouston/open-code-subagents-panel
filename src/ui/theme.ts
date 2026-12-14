import type { Lifecycle } from "../core/types"

export interface Palette {
  mode: "light" | "dark"
  /** Panel chrome around the board. */
  bg: string
  /** The board: column header and resting rows. */
  surface: string
  /** A resting row under the pointer: half a step toward `surfaceAlt`. */
  hover: string
  /** The expanded row, one tonal step up. */
  surfaceAlt: string
  /** Rules between rows and around the board. */
  border: string
  /** Progress tracks, the cancelled status cell and other stronger edges. */
  borderStrong: string
  text: string
  muted: string
  faint: string
  /** Signal Amber as a fill: the NEEDS YOU status cell. Amber means "needs you" and nothing else. */
  alertFill: string
  /** Text on the Signal Amber fill. */
  alertInk: string
  /** Signal Amber as text on the panel: the "1 needs you" summary. */
  alertText: string
  success: string
  danger: string
  info: string
  /** Keyboard focus ring. */
  focus: string
}

// The Gate Board: restrained neutral board panels with one amber alert.
// Dark is the night concourse; light is the enamel board in a day-lit terminal.
const dark: Palette = {
  mode: "dark",
  bg: "#101214",
  surface: "#16191c",
  hover: "#1d2125",
  surfaceAlt: "#23282d",
  border: "#2a2e33",
  borderStrong: "#3a4148",
  text: "#f5f3ec",
  muted: "#a4abb2",
  faint: "#8b9299",
  alertFill: "#d8a23a",
  alertInk: "#101214",
  alertText: "#d8a23a",
  success: "#79b78e",
  danger: "#e8867d",
  info: "#82b4d8",
  focus: "#f5f3ec",
}

const light: Palette = {
  mode: "light",
  bg: "#f2f3f4",
  surface: "#ffffff",
  hover: "#f6f7f8",
  surfaceAlt: "#ebeef1",
  border: "#d8dde2",
  borderStrong: "#b7c0c8",
  text: "#17191c",
  muted: "#4b545d",
  faint: "#5f6871",
  alertFill: "#d8a23a",
  alertInk: "#17191c",
  alertText: "#8a5a00",
  success: "#126b40",
  danger: "#b42332",
  info: "#1f5f99",
  focus: "#17191c",
}

export function paletteFor(mode: "light" | "dark"): Palette {
  return mode === "dark" ? dark : light
}

export const monoFont = "ui-monospace, SFMono-Regular, Menlo, monospace"

const parseHex = (value: string): [number, number, number] | undefined => {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
  if (!match) return undefined
  const digits = match[1]!.length === 3 ? [...match[1]!].map((digit) => digit + digit).join("") : match[1]!
  return [0, 2, 4].map((index) => parseInt(digits.slice(index, index + 2), 16)) as [number, number, number]
}

/**
 * `color` mixed into `base` at `percent`, in sRGB like `color-mix(in srgb, …)`. Hex inputs resolve to a hex value
 * so the result is exact and inspectable; anything else falls back to CSS `color-mix`.
 */
export function tint(color: string, percent: number, base: string): string {
  const a = parseHex(color)
  const b = parseHex(base)
  if (!a || !b) return `color-mix(in srgb, ${color} ${percent}%, ${base})`
  const weight = Math.max(0, Math.min(100, percent)) / 100
  return `#${a
    .map((channel, index) => Math.round(channel * weight + b[index]! * (1 - weight)).toString(16).padStart(2, "0"))
    .join("")}`
}

/** The semantic hue of a lifecycle; only status cells use it. */
export function lifecycleColor(lifecycle: Lifecycle, palette: Palette): string {
  switch (lifecycle) {
    case "running":
    case "starting":
    case "retrying":
      return palette.info
    case "needsInput":
      return palette.alertText
    case "succeeded":
      return palette.success
    case "failed":
      return palette.danger
    case "idle":
      return palette.muted
    default:
      return palette.faint
  }
}

export interface StatusCellStyle {
  color: string
  background: string
  border: string
}

/**
 * The status cell of a row. Needs-input is the only filled Signal Amber cell; lifecycle hues are tinted cells;
 * Waiting is a neutral fill and Cancelled an outlined empty cell, so the two read apart without colour.
 */
export function statusCellStyle(lifecycle: Lifecycle, palette: Palette, surface: string): StatusCellStyle {
  const hue = lifecycleColor(lifecycle, palette)
  switch (lifecycle) {
    case "needsInput":
      return { color: palette.alertInk, background: palette.alertFill, border: palette.alertFill }
    case "running":
    case "starting":
    case "retrying":
    case "failed":
    case "succeeded": {
      const fill = tint(hue, palette.mode === "dark" ? 14 : 12, surface)
      return { color: hue, background: fill, border: fill }
    }
    case "idle": {
      const fill = tint(palette.muted, palette.mode === "dark" ? 14 : 12, surface)
      return { color: palette.muted, background: fill, border: fill }
    }
    case "interrupted":
      return { color: palette.faint, background: "transparent", border: palette.borderStrong }
    default:
      return { color: palette.faint, background: "transparent", border: "transparent" }
  }
}

export const activeLifecycles = new Set<Lifecycle>(["starting", "running", "retrying", "needsInput"])
export const finishedLifecycles = new Set<Lifecycle>(["succeeded", "failed", "interrupted"])

export function modelName(model: { providerID: string; id: string; variant?: string } | undefined): string {
  if (!model) return "—"
  return `${model.providerID}/${model.id}${model.variant ? ` · ${model.variant}` : ""}`
}
