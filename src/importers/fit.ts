import FitParser from 'fit-file-parser'
import { normalizeSport } from '../domain/sports'
import type { Workout } from '../domain/types'
import { hrHistogram } from './hr'

/** FIT: the native format of Garmin, Wahoo, Coros, Suunto and Zwift. */
export async function parseFit(buffer: ArrayBuffer, fileName: string): Promise<Omit<Workout, 'id'>[]> {
  const parser = new FitParser({ force: true, speedUnit: 'm/s', lengthUnit: 'm', mode: 'list' })
  let data
  try {
    data = await parser.parseAsync(buffer)
  } catch (e) {
    throw new Error(`Could not read this FIT file (${e instanceof Error ? e.message : String(e)}).`)
  }
  const sessions = data.sessions ?? []
  const records = (data.records ?? [])
    .filter((r) => r.heart_rate && r.timestamp)
    .map((r) => ({ t: new Date(r.timestamp as Date | string).getTime(), hr: Number(r.heart_rate) }))
  if (sessions.length === 0) throw new Error('This FIT file has no workout in it (it may be a course or settings file).')

  // Multisport files (triathlons, bricks) hold one session per leg; transitions are skipped.
  return sessions
    .filter((s) => s.sport !== 'transition')
    .map((s) => {
      const sourceSport = [s.sport, s.sub_sport].filter((x) => x !== undefined && x !== 'generic').join(' / ') || undefined
      const sport = normalizeSport(
        typeof s.sub_sport === 'string' ? s.sub_sport : undefined,
        typeof s.sport === 'string' ? s.sport : undefined,
        fileName,
      )
      const start = s.start_time ?? s.timestamp
      const startMs = new Date(start ?? 0).getTime()
      const endMs = startMs + (s.total_elapsed_time ?? s.total_timer_time ?? 0) * 1000
      // Multisport files share one record stream, so take only this leg's readings.
      const legHr = records.filter((r) => r.t >= startMs && r.t <= endMs)
      return {
        sport,
        name: `${sport === 'other' ? 'Workout' : sport[0].toUpperCase() + sport.slice(1)} (${fileName.replace(/\.[^.]+$/, '')})`,
        start: (start instanceof Date ? start : new Date(start ?? Date.now())).toISOString(),
        durationSec: Math.round(s.total_timer_time ?? s.total_elapsed_time ?? 0),
        distanceM: s.total_distance ? Math.round(s.total_distance) : undefined,
        avgHr: s.avg_heart_rate || undefined,
        maxHr: s.max_heart_rate || undefined,
        elevationGainM: s.total_ascent ?? undefined,
        avgPowerW: s.avg_power || undefined,
        hrSeconds: hrHistogram(legHr),
        source: 'fit' as const,
        sourceSport,
      }
    })
}
