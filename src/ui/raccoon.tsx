import { createMemo, For, Show } from "solid-js"
import { usePlugin } from "@opencode/plugin/gui"
import * as art from "../assets/raccoons"
import type { Lifecycle } from "../core/types"
import { definition } from "../definition"
import { tint, type Palette } from "./theme"

export type Mood = "happy" | "sleepy" | "alert" | "worried"

interface Spec {
  id: string
  job: string
  accent: string
  accentDark: string
  group?: "crew" | "woodland"
}

interface Path {
  d: string
  fill: string
}

const roster = art.raccoons as readonly Spec[]
const paint = art.spritePaths as unknown as (id: string, mood?: Mood) => readonly Path[]

/** The sprite grid in pixels (24 for the current cast), read from the art so a new grid needs no UI change. */
export const spriteGrid: number = (() => {
  const declared = (art as Record<string, unknown>).spriteSize
  if (typeof declared === "number" && declared > 0) return declared
  const fromViewBox = Number(String(art.spriteViewBox).trim().split(/\s+/)[2])
  return Number.isFinite(fromViewBox) && fromViewBox > 0 ? fromViewBox : 24
})()

/** The integer scale for a tile: sprites only ever render at an exact multiple of their grid. */
export function spriteScale(tile: number): number {
  return Math.max(1, Math.floor(tile / spriteGrid))
}

/** The roster entry for an id; an unknown id (for example from an older roster) falls back to the first. */
export function raccoonSpec(id: string): Spec {
  return roster.find((raccoon) => raccoon.id === id) ?? roster[0]!
}

/**
 * The tile wash: the raccoon's accent over a fixed warm base, so the tile never shifts with row hover or expansion.
 * At night the base is a warm parchment (#d9cfbf), which keeps the sprite outline at 7:1 or better and makes the
 * raccoons the warmest, brightest marks on the board; by day it is white.
 */
export const tileBase = { dark: "#d9cfbf", light: "#ffffff" } as const
export function tileBackground(accent: string, mode: "light" | "dark"): string {
  return mode === "dark" ? tint(accent, 18, tileBase.dark) : tint(accent, 20, tileBase.light)
}

/** The raccoon's mood follows the row: alert when it needs you, worried on failure, sleepy once it has stopped. */
export function moodFor(lifecycle: Lifecycle): Mood {
  switch (lifecycle) {
    case "needsInput":
      return "alert"
    case "failed":
      return "worried"
    case "succeeded":
    case "interrupted":
      return "sleepy"
    default:
      return "happy"
  }
}

function spritePaths(id: string, mood: Mood): readonly Path[] {
  try {
    return paint(id, mood)
  } catch {
    return []
  }
}

/**
 * A raccoon portrait tile: a neutral 1px keyline frame, the raccoon's accent as a soft background tint and the
 * sprite at an exact integer scale (2× in a 48px tile, 1× in a 24px tile), centred and crisp.
 */
export function RaccoonTile(props: {
  id: string
  mood?: Mood
  size: number
  palette: Palette
  /** The surface the tile sits on; the tint mixes into it. */
  surface: string
  /** Finished rows: desaturate the sprite slightly. */
  rested?: boolean
  /** The "new since you last looked" mark. */
  unseen?: boolean
}) {
  const ctx = usePlugin<typeof definition>()
  const spec = createMemo(() => raccoonSpec(props.id))
  const paths = createMemo(() => spritePaths(spec().id, props.mood ?? "happy"))
  const pixels = () => spriteGrid * spriteScale(props.size)
  // The lighter accent reads as a soft wash in both modes; the frame itself stays neutral.
  const accent = () => spec().accent
  const badge = () => (props.size >= 40 ? 8 : 6)
  return (
    <ctx.ui.Tooltip value={ctx.t("avatar.tooltip", { job: spec().job })} placement="right">
      <div
        data-raccoon={spec().id}
        data-mood={props.mood ?? "happy"}
        style={{
          position: "relative",
          width: `${props.size}px`,
          height: `${props.size}px`,
          "flex-shrink": 0,
        }}
      >
        <div
          style={{
            "box-sizing": "border-box",
            width: `${props.size}px`,
            height: `${props.size}px`,
            display: "grid",
            "place-items": "center",
            overflow: "hidden",
            "border-radius": props.size >= 40 ? "4px" : "2px",
            background: tileBackground(accent(), props.palette.mode),
            "box-shadow": `inset 0 0 0 1px ${props.palette.border}`,
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={pixels()}
            height={pixels()}
            viewBox={String(art.spriteViewBox)}
            shape-rendering="crispEdges"
            aria-hidden="true"
            style={{
              display: "block",
              width: `${pixels()}px`,
              height: `${pixels()}px`,
              filter: props.rested ? "saturate(0.6)" : "none",
            }}
          >
            <For each={paths()}>{(path) => <path d={path.d} fill={path.fill} />}</For>
          </svg>
        </div>
        <Show when={props.unseen}>
          <span
            data-unseen-mark=""
            style={{
              position: "absolute",
              top: "-3px",
              right: "-3px",
              width: `${badge()}px`,
              height: `${badge()}px`,
              "border-radius": "999px",
              background: props.palette.text,
              "box-shadow": `0 0 0 2px ${props.surface}`,
            }}
          />
        </Show>
      </div>
    </ctx.ui.Tooltip>
  )
}

export default RaccoonTile
