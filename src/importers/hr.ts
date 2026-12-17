/** One heart-rate reading: milliseconds since epoch and beats per minute. */
export interface HrSample {
  t: number
  hr: number
}

/** Gaps longer than this are pauses (auto-pause, lights, a café stop) and are not counted. */
const MAX_GAP_SEC = 30

/**
 * Turns a heart-rate stream into seconds per 5-bpm band. Each reading counts
 * for the time until the next one, capped so pauses don't inflate it.
 */
export function hrHistogram(samples: HrSample[]): Record<string, number> | undefined {
  const pts = samples.filter((s) => Number.isFinite(s.t) && s.hr > 30 && s.hr < 250).sort((a, b) => a.t - b.t)
  if (pts.length < 2) return undefined
  const out: Record<string, number> = {}
  for (let i = 0; i < pts.length - 1; i++) {
    const dt = Math.min((pts[i + 1].t - pts[i].t) / 1000, MAX_GAP_SEC)
    if (dt <= 0) continue
    const band = String(Math.floor(pts[i].hr / 5) * 5)
    out[band] = (out[band] ?? 0) + dt
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k])
  return Object.keys(out).length ? out : undefined
}
