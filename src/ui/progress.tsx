import { For, Show } from "solid-js"
import type { PlanItem, PlanProgress } from "../core/types"
import { monoFont, type Palette } from "./theme"

const reduceMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * A slim plan track. The fill stays muted while work remains (plan progress is agent-reported, not verified) and
 * turns success-green only when every remaining item is complete.
 */
export function PlanTrack(props: { progress: PlanProgress; palette: Palette; width?: number; label: string }) {
  const percent = () => Math.round(Math.max(0, Math.min(1, props.progress.fraction)) * 100)
  const complete = () => props.progress.total > 0 && props.progress.completed === props.progress.total
  return (
    <div
      role="progressbar"
      aria-label={props.label}
      aria-valuemin={0}
      aria-valuemax={props.progress.total}
      aria-valuenow={props.progress.completed}
      aria-valuetext={`${props.progress.completed} of ${props.progress.total} completed`}
      style={{
        height: "4px",
        width: props.width ? `${props.width}px` : "100%",
        flex: props.width ? `0 0 ${props.width}px` : "1 1 auto",
        "min-width": 0,
        overflow: "hidden",
        "border-radius": "2px",
        background: props.palette.borderStrong,
      }}
    >
      <div
        style={{
          width: `${percent()}%`,
          height: "100%",
          "border-radius": "2px",
          background: complete() ? props.palette.success : props.palette.muted,
          transition: reduceMotion() ? "none" : "width 180ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </div>
  )
}

/** "2/6", or "2/6 · 1 cancelled" when `withCancelled` and items were cancelled. */
export function planCount(progress: PlanProgress, withCancelled = false): string {
  const base = `${progress.completed}/${progress.total}`
  return withCancelled && progress.cancelled > 0 ? `${base} · ${progress.cancelled} cancelled` : base
}

const statusMark = (status: PlanItem["status"]) => {
  if (status === "completed") {
    return <path d="M2.5 6.5 5 9 9.5 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
  }
  if (status === "in_progress") return <circle cx="6" cy="6" r="3" fill="currentColor" />
  if (status === "cancelled") {
    return <path d="M3 3l6 6M9 3 3 9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
  }
  return <circle cx="6" cy="6" r="3" fill="none" stroke="currentColor" stroke-width="1.25" />
}

export function PlanItems(props: { items: readonly PlanItem[]; palette: Palette }) {
  return (
    <div role="list" style={{ display: "flex", "flex-direction": "column", gap: "5px" }}>
      <For each={props.items}>
        {(item) => (
          <div
            role="listitem"
            style={{
              display: "flex",
              "align-items": "flex-start",
              gap: "8px",
              color: item.status === "completed" || item.status === "cancelled" ? props.palette.faint : props.palette.text,
              "font-size": "12px",
              "line-height": "16px",
            }}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              aria-hidden="true"
              style={{
                width: "12px",
                height: "12px",
                "margin-top": "2px",
                "flex-shrink": 0,
                display: "block",
                color:
                  item.status === "completed"
                    ? props.palette.success
                    : item.status === "in_progress"
                      ? props.palette.text
                      : props.palette.faint,
              }}
            >
              {statusMark(item.status)}
            </svg>
            <span
              style={{
                "text-decoration": item.status === "cancelled" ? "line-through" : "none",
                "overflow-wrap": "anywhere",
                "font-weight": item.status === "in_progress" ? 600 : 400,
              }}
            >
              {item.title}
            </span>
          </div>
        )}
      </For>
    </div>
  )
}

/** The collapsed row's plan readout: a short track, the count and the current item, on one line. */
export function PlanInline(props: { progress: PlanProgress; palette: Palette; label: string }) {
  return (
    <span style={{ display: "flex", "align-items": "center", gap: "6px", "min-width": 0 }}>
      <PlanTrack progress={props.progress} palette={props.palette} width={36} label={props.label} />
      <span
        style={{
          "font-family": monoFont,
          "font-size": "11px",
          "font-variant-numeric": "tabular-nums",
          color: props.palette.muted,
          "flex-shrink": 0,
        }}
      >
        {planCount(props.progress)}
      </span>
      <Show when={props.progress.current}>
        {(current) => (
          <span
            style={{
              color: props.palette.text,
              overflow: "hidden",
              "text-overflow": "ellipsis",
              "white-space": "nowrap",
              "min-width": 0,
            }}
            title={current()}
          >
            {current()}
          </span>
        )}
      </Show>
    </span>
  )
}
